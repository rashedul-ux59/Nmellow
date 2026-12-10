import { z } from "zod"
import { signedIn, type Authentication } from "./auth"
import { apiRoot, empty, HttpError, json, limit, notFound, readJson, type Env } from "./http"
import { publicIdFormat, unblocked } from "./social-access"

export const isProfileId = (value: string) => z.uuidv4().safeParse(value).success && value === value.toLowerCase()

const username = z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9._]{2,19}$/)
const editableUsername = username.refine(value => !["admin", "help", "nmellow", "support"].includes(value))
const link = z.strictObject({
  label: z.string().trim().min(1).max(80),
  url: z.url({ protocol: /^https?$/ }).max(2048).refine(value => {
    const url = new URL(value)
    return !(url.username || url.password)
  }),
})
const profileFields = z.strictObject({
  username: editableUsername,
  displayName: z.string().trim().min(1).max(80),
  bio: z.string().trim().max(2000).optional(),
  category: z.string().trim().max(100).optional(),
  links: z.array(link).max(5).optional(),
  visibility: z.enum(["public", "private"]).optional(),
  discoverable: z.boolean().optional(),
})
const createInput = profileFields.extend({ kind: z.enum(["Personal", "Creator", "Business"]) })
const updateInput = profileFields.partial().refine(value => Object.keys(value).length > 0)
const selectInput = z.strictObject({ profileId: z.string().refine(isProfileId) })
const appearanceInput = z.strictObject({
  theme: z.enum(["light", "dark", "system"]),
  reducedMotion: z.boolean(),
  highContrast: z.boolean(),
  readabilityMode: z.boolean(),
  textSize: z.enum(["Small", "Default", "Large"]),
})

// Every directory, profile, follow and media lookup uses the same visibility
// rule. Discoverability only controls listing; it does not grant access.
export const readableProfile = (viewer: string) => `
  (p.owner_id = ${viewer} OR p.visibility = 'public')
  AND ${unblocked(viewer, "p.owner_id")}
`

const profileColumns = `
  p.id, m.public_id AS publicId, p.kind, p.username, p.display_name AS displayName,
  p.bio, p.category, p.links, p.visibility, p.discoverable,
  EXISTS(SELECT 1 FROM profile_images i WHERE i.profile_id = p.id AND i.slot = 'photo') AS hasPhoto,
  EXISTS(SELECT 1 FROM profile_images i WHERE i.profile_id = p.id AND i.slot = 'cover') AS hasCover
`
const profileSource = "profiles p JOIN members m ON m.auth_id = p.owner_id"

interface ProfileRow {
  id: string
  publicId: string
  kind: string
  username: string
  displayName: string
  bio: string
  category: string
  links: string
  visibility: string
  discoverable: number
  hasPhoto: number
  hasCover: number
}

function profile({ links, discoverable, hasPhoto, hasCover, ...row }: ProfileRow) {
  const base = `${apiRoot}/profiles/${row.id}/images`
  return {
    ...row, links: JSON.parse(links) as z.infer<typeof link>[], discoverable: Boolean(discoverable),
    photoUrl: hasPhoto ? `${base}/photo` : null, coverUrl: hasCover ? `${base}/cover` : null,
  }
}

async function profileDetail(env: Env, viewer: string | null, value: string, byUsername = false) {
  const row = await env.DB.prepare(`
    SELECT ${profileColumns} FROM ${profileSource}
    WHERE ${byUsername ? "p.username" : "p.id"} = ?2 AND ${readableProfile("?1")}
  `).bind(viewer, value).first<ProfileRow>()
  if (!row) notFound()
  return profile(row)
}

export async function ownedProfile(env: Env, owner: string, id: string) {
  if (!await env.DB.prepare("SELECT id FROM profiles WHERE id = ? AND owner_id = ?").bind(id, owner).first()) notFound()
}

export async function profileMember(request: Request, env: Env, context: Authentication) {
  const { user } = await signedIn(context)
  // A stale browser tab can have the cookie of a different signed-in account.
  // This optional precondition never identifies or authorizes the caller.
  const expected = request.headers.get("X-Nmellow-Member")
  if (expected !== null && (!publicIdFormat.test(expected) || !await env.DB.prepare(
    "SELECT 1 FROM members WHERE auth_id = ? AND public_id = ?",
  ).bind(user.id, expected).first()))
    throw new HttpError(409, "SESSION_CHANGED", "Your signed-in account changed. Reload before continuing.")
  return user.id
}

function paging(request: Request, search = false) {
  const query = new URL(request.url).searchParams
  const after = query.get("after") ?? ""
  const q = query.get("q")?.trim().toLowerCase() ?? ""
  const rawLimit = query.get("limit") ?? "20"
  const size = Number(rawLimit)
  if ((after && !username.safeParse(after).success) || q.length > 80 || (!search && q) ||
      !/^\d{1,2}$/.test(rawLimit) || size < 1 || size > 50)
    throw new HttpError(400, "INVALID_QUERY", "Check the search or pagination parameters.")
  return { after, q, size }
}

function profilePage(results: ProfileRow[], size: number) {
  const rows = results.slice(0, size)
  return { profiles: rows.map(profile), next: results.length > size ? rows.at(-1)!.username : null }
}

async function page(statement: D1PreparedStatement, size: number) {
  const { results } = await statement.all<ProfileRow>()
  return json(profilePage(results, size))
}

async function ownerPage(request: Request, env: Env, member: string) {
  const { after, size } = paging(request)
  const [list, selection] = await env.DB.batch<ProfileRow & { hasPersonal: number; hasCreator: number }>([
    env.DB.prepare(`
      SELECT ${profileColumns} FROM ${profileSource}
      WHERE p.owner_id = ? AND p.username > ? ORDER BY p.username LIMIT ?
    `).bind(member, after, size + 1),
    env.DB.prepare(`
      SELECT ${profileColumns},
        EXISTS(SELECT 1 FROM profiles WHERE owner_id = ?1 AND kind = 'Personal') AS hasPersonal,
        EXISTS(SELECT 1 FROM profiles WHERE owner_id = ?1 AND kind = 'Creator') AS hasCreator
      FROM ${profileSource}
      WHERE p.owner_id = ?1 AND p.id = coalesce(
        (SELECT profile_id FROM active_profiles WHERE owner_id = ?1),
        (SELECT id FROM profiles WHERE owner_id = ?1
          ORDER BY CASE kind WHEN 'Personal' THEN 0 WHEN 'Creator' THEN 1 ELSE 2 END, created_at, id LIMIT 1)
      )
    `).bind(member),
  ])
  const selected = selection.results[0]
  const result = profilePage(list.results, size)
  if (!selected) return json({ ...result, activeProfile: null, canCreate: ["Personal", "Creator", "Business"] })
  const { hasPersonal, hasCreator, ...row } = selected
  return json({
    ...result, activeProfile: profile(row),
    canCreate: [...(hasPersonal ? [] : ["Personal"]), ...(hasCreator ? [] : ["Creator"]), "Business"],
  })
}

export async function profileRoute(request: Request, env: Env, context: Authentication, route: string) {
  if (request.method === "GET" && route === "/profiles") {
    const { after, q, size } = paging(request, true)
    const viewer = (await context.session())?.user.id ?? null
    return page(env.DB.prepare(`
      SELECT ${profileColumns} FROM ${profileSource}
      WHERE p.visibility = 'public' AND p.discoverable = 1 AND p.username > ?2
        AND (instr(p.username, ?3) > 0 OR instr(lower(p.display_name), ?3) > 0)
        AND ${readableProfile("?1")}
      ORDER BY p.username LIMIT ?4
    `).bind(viewer, after, q, size + 1), size)
  }

  const [, , id, section, target] = route.split("/")
  if (request.method === "GET" && id === "by-username" && section && !target) {
    const handle = username.safeParse(section)
    if (!handle.success) notFound()
    const viewer = (await context.session())?.user.id ?? null
    return json({ profile: await profileDetail(env, viewer, handle.data, true) })
  }
  if (request.method === "GET" && id && isProfileId(id) && !section) {
    const viewer = (await context.session())?.user.id ?? null
    return json({ profile: await profileDetail(env, viewer, id) })
  }

  const member = await profileMember(request, env, context)
  if (request.method !== "GET") await limit(env.WRITE_RATE, member)

  if (request.method === "GET" && route === "/people") {
    const { after, q, size } = paging(request, true)
    const actor = new URL(request.url).searchParams.get("as")
    if (actor !== null) {
      if (!isProfileId(actor)) notFound()
      await ownedProfile(env, member, actor)
    }
    const { results } = await env.DB.prepare(`
      SELECT ${profileColumns},
        EXISTS(SELECT 1 FROM profiles WHERE owner_id = ?1 AND visibility = 'public') AS canConnect,
        CASE WHEN cn.accepted_at IS NOT NULL THEN 'connected'
          WHEN cn.requested_by = ?1 THEN 'sent'
          WHEN cn.requested_by IS NOT NULL THEN 'received' END AS connection,
        EXISTS(SELECT 1 FROM profile_follows f JOIN profiles own ON own.id = f.actor_id
          WHERE own.owner_id = ?1 AND own.id = ?5 AND f.target_id = p.id) AS following
      FROM ${profileSource}
      LEFT JOIN member_connections cn ON cn.low_id = min(?1, p.owner_id) AND cn.high_id = max(?1, p.owner_id)
      WHERE p.owner_id <> ?1 AND p.visibility = 'public' AND p.discoverable = 1 AND p.username > ?2
        AND (instr(p.username, ?3) > 0 OR instr(lower(p.display_name), ?3) > 0)
        AND ${readableProfile("?1")}
      ORDER BY p.username LIMIT ?4
    `).bind(member, after, q, size + 1, actor).all<ProfileRow & {
      canConnect: number; connection: "connected" | "sent" | "received" | null; following: number
    }>()
    const rows = results.slice(0, size)
    return json({
      people: rows.map(({ canConnect, connection, following, ...row }) => ({
        profile: profile(row), canConnect: Boolean(canConnect) && connection === null, connection, following: Boolean(following),
      })),
      next: results.length > size ? rows.at(-1)!.username : null,
    })
  }

  if (request.method === "GET" && route === "/me/profiles") return ownerPage(request, env, member)
  if (request.method === "PUT" && route === "/me/active-profile") {
    const { profileId } = await readJson(request, selectInput)
    const selected = await env.DB.prepare(`
      INSERT INTO active_profiles (owner_id, profile_id)
      SELECT owner_id, id FROM profiles WHERE id = ?1 AND owner_id = ?2
      ON CONFLICT(owner_id) DO UPDATE SET profile_id = excluded.profile_id
      RETURNING profile_id
    `).bind(profileId, member).first()
    if (!selected) notFound()
    return empty()
  }

  if (request.method === "POST" && route === "/profiles") {
    const body = await readJson(request, createInput)
    const id = crypto.randomUUID()
    const now = Date.now()
    const created = await env.DB.prepare(`
      INSERT INTO profiles (id, owner_id, kind, username, display_name, bio, category, links, visibility,
        discoverable, created_at, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)
      ON CONFLICT DO NOTHING RETURNING id
    `).bind(id, member, body.kind, body.username, body.displayName, body.bio ?? "", body.category ?? "",
      JSON.stringify(body.links ?? []), body.visibility ?? "private", Number(body.discoverable ?? true), now).first()
    if (!created)
      throw new HttpError(409, "PROFILE_CONFLICT", "That username is taken or you already have a profile of this type.")
    return json({ profile: await profileDetail(env, member, id) }, 201)
  }
  if (!id || !isProfileId(id)) notFound()

  if (request.method === "PATCH" && !section) {
    await ownedProfile(env, member, id)
    const body = await readJson(request, updateInput)
    const updated = await env.DB.prepare(`
      UPDATE profiles SET username = coalesce(?3, username), display_name = coalesce(?4, display_name),
        bio = coalesce(?5, bio), category = coalesce(?6, category), links = coalesce(?7, links),
        visibility = coalesce(?8, visibility), discoverable = coalesce(?9, discoverable), updated_at = ?10
      WHERE id = ?1 AND owner_id = ?2
        AND NOT EXISTS(SELECT 1 FROM profiles other WHERE other.username = ?3 AND other.id <> ?1)
      RETURNING id
    `).bind(id, member, body.username ?? null, body.displayName ?? null, body.bio ?? null, body.category ?? null,
      body.links ? JSON.stringify(body.links) : null, body.visibility ?? null,
      body.discoverable === undefined ? null : Number(body.discoverable), Date.now()).first()
    if (!updated) {
      await ownedProfile(env, member, id)
      throw new HttpError(409, "USERNAME_TAKEN", "That username is taken.")
    }
    return json({ profile: await profileDetail(env, member, id) })
  }

  if (request.method === "DELETE" && !section) {
    const deleted = await env.DB.prepare("DELETE FROM profiles WHERE id = ? AND owner_id = ? AND kind <> 'Personal' RETURNING id")
      .bind(id, member).first()
    if (!deleted) {
      await ownedProfile(env, member, id)
      throw new HttpError(409, "PERSONAL_PROFILE_REQUIRED", "Your Personal profile can only be removed by deleting your account.")
    }
    return empty()
  }

  if (section === "following" && target && isProfileId(target)) {
    if (request.method === "PUT") {
      const followed = await env.DB.prepare(`
        INSERT INTO profile_follows (actor_id, target_id, created_at)
        SELECT actor.id, p.id, ?4 FROM profiles actor CROSS JOIN profiles p
        WHERE actor.id = ?1 AND actor.owner_id = ?2 AND p.id = ?3 AND p.owner_id <> ?2
          AND ${readableProfile("?2")}
        ON CONFLICT(actor_id, target_id) DO UPDATE SET created_at = profile_follows.created_at
        RETURNING actor_id
      `).bind(id, member, target, Date.now()).first()
      if (!followed) notFound()
      return empty()
    }
    if (request.method === "DELETE") {
      await ownedProfile(env, member, id)
      await env.DB.prepare(`
        DELETE FROM profile_follows WHERE actor_id = ?1 AND target_id = ?2
          AND EXISTS (SELECT 1 FROM profiles WHERE id = ?1 AND owner_id = ?3)
      `).bind(id, target, member).run()
      return empty()
    }
  }

  if (request.method === "GET" && (section === "following" || section === "followers") && !target) {
    await ownedProfile(env, member, id)
    const { after, size } = paging(request)
    const outgoing = section === "following"
    return page(env.DB.prepare(`
      SELECT ${profileColumns} FROM ${profileSource}
      JOIN profile_follows f ON p.id = ${outgoing ? "f.target_id" : "f.actor_id"}
      JOIN profiles own ON own.id = ${outgoing ? "f.actor_id" : "f.target_id"}
      WHERE own.id = ?2 AND own.owner_id = ?1 AND p.username > ?3 AND ${readableProfile("?1")}
      ORDER BY p.username LIMIT ?4
    `).bind(member, id, after, size + 1), size)
  }

  return notFound()
}

export async function blockRoute(request: Request, env: Env, context: Authentication, route: string) {
  const { user } = await signedIn(context)
  if (request.method === "GET" && route === "/blocks") {
    const query = new URL(request.url).searchParams
    const after = query.get("after") ?? ""
    if (after && !publicIdFormat.test(after))
      throw new HttpError(400, "INVALID_QUERY", "Check the pagination cursor.")
    const { results } = await env.DB.prepare(`
      SELECT m.public_id AS publicId FROM member_blocks b JOIN members m ON m.auth_id = b.target_id
      WHERE b.actor_id = ? AND m.public_id > ? ORDER BY m.public_id LIMIT 21
    `).bind(user.id, after).all<{ publicId: string }>()
    return json({ blocks: results.slice(0, 20), next: results[20] ? results[19].publicId : null })
  }
  await limit(env.WRITE_RATE, user.id)
  const target = route.slice("/blocks/".length)
  if (request.method === "PUT" && isProfileId(target)) {
    const blocked = await env.DB.prepare(`
      INSERT INTO member_blocks (actor_id, target_id)
      SELECT ?1, owner_id FROM profiles WHERE id = ?2 AND owner_id <> ?1
      ON CONFLICT(actor_id, target_id) DO UPDATE SET target_id = member_blocks.target_id
      RETURNING actor_id
    `).bind(user.id, target).first()
    if (!blocked) notFound()
    return empty()
  }
  if (request.method === "DELETE" && publicIdFormat.test(target)) {
    await env.DB.prepare(`
      DELETE FROM member_blocks WHERE actor_id = ? AND target_id = (SELECT auth_id FROM members WHERE public_id = ?)
    `).bind(user.id, target).run()
    return empty()
  }
  return notFound()
}

export async function appearanceRoute(request: Request, env: Env, context: Authentication) {
  const { user } = await signedIn(context)
  if (request.method === "GET") {
    const row = await env.DB.prepare(`
      SELECT theme, reduced_motion AS reducedMotion, high_contrast AS highContrast,
        readability_mode AS readabilityMode, text_size AS textSize FROM appearance_preferences WHERE owner_id = ?
    `).bind(user.id).first<{
      theme: string; reducedMotion: number; highContrast: number; readabilityMode: number; textSize: string
    }>()
    return json({ appearance: row ? {
      ...row, reducedMotion: Boolean(row.reducedMotion), highContrast: Boolean(row.highContrast),
      readabilityMode: Boolean(row.readabilityMode),
    } : { theme: "system", reducedMotion: false, highContrast: false, readabilityMode: false, textSize: "Default" } })
  }
  if (request.method === "PUT") {
    await limit(env.WRITE_RATE, user.id)
    const body = await readJson(request, appearanceInput)
    await env.DB.prepare(`
      INSERT INTO appearance_preferences (owner_id, theme, reduced_motion, high_contrast, readability_mode, text_size)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (owner_id) DO UPDATE SET
        theme = excluded.theme, reduced_motion = excluded.reduced_motion, high_contrast = excluded.high_contrast,
        readability_mode = excluded.readability_mode, text_size = excluded.text_size
    `).bind(user.id, body.theme, Number(body.reducedMotion), Number(body.highContrast),
      Number(body.readabilityMode), body.textSize).run()
    return json({ appearance: body })
  }
  return notFound()
}
