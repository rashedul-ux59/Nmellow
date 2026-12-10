import { z } from "zod"
import { signedIn, type Authentication } from "./auth"
import { activePost, canInteract, canSeePost, commentSource, postSource, publicPost, visibleComment, visibleThread } from "./feed-access"
import { isPostTopic, nextPage, postInput, postTypes, reactions, readPage, requiredText, storedPost, uuid } from "./feed-fields"
import { apiRoot, clientIp, empty, HttpError, json, limit, notFound, readJson, unavailable, type Env } from "./http"
import { pendingImage, retireImage, serveImage, stageImage } from "./media"
import { unblocked } from "./social-access"

const createInput = z.strictObject({ profileId: uuid, content: postInput })
const replaceInput = z.strictObject({ revision: z.int().positive(), content: postInput })
const addComment = z.strictObject({ profileId: uuid, body: requiredText(2000), parentId: uuid.optional() })
const editComment = z.strictObject({ body: requiredText(2000) })
const react = z.strictObject({ reaction: reactions })
const rateEvent = z.strictObject({ status: z.enum(["interested", "going"]) })
const vote = z.strictObject({ choices: z.array(z.int().min(0).max(5)).min(1).max(6)
  .refine(values => new Set(values).size === values.length) })
const repost = z.strictObject({ profileId: uuid })
const slotFormat = /^(?:cover|gallery-[1-8]|option-[1-6])$/
const pathFor = (id: string) => `${apiRoot}/posts/${id}`

interface PostRow {
  id: string; type: string; audience: string; title: string; body: string; topics: string; details: string
  revision: number; createdAt: number; updatedAt: number; endsAt: number | null; state: string
  moderated: number; owned: number; interactable: number; publicShare: number
  profileId: string; publicId: string; username: string; displayName: string; kind: string; hasPhoto: number
  reactionCount: number; commentCount: number; repostCount: number; imageSlots: string
  myReaction: string | null; bookmarked: number; hidden: number; reposted: number; myRsvp: string | null
  myVote: string | null; tallies: string
}

// Bind ?1 (viewer) and ?2 (time) first on every post projection.
const postColumns = `
  c.id, c.type, c.audience, c.title, c.body, c.topics, c.details, c.revision, c.state,
  c.created_at AS createdAt, c.updated_at AS updatedAt, c.ends_at AS endsAt,
  c.moderated_at IS NOT NULL AS moderated, coalesce(p.owner_id = ?1, 0) AS owned,
  (${activePost("?2")}) AS interactable, (${publicPost("?2")}) AS publicShare,
  p.id AS profileId, m.public_id AS publicId, p.username, p.display_name AS displayName, p.kind,
  EXISTS (SELECT 1 FROM profile_images i WHERE i.profile_id = p.id AND i.slot = 'photo') AS hasPhoto,
  (SELECT count(*) FROM feed_reactions r WHERE r.post_id = c.id AND ${unblocked("?1", "r.member_id")}) AS reactionCount,
  (SELECT count(*) FROM ${commentSource} WHERE cm.post_id = c.id AND ${visibleThread("?1")}) AS commentCount,
  CASE WHEN ${publicPost("?2")} THEN (
    SELECT count(*) FROM feed_reposts r JOIN profiles rp ON rp.id = r.profile_id
    WHERE r.post_id = c.id AND rp.visibility = 'public' AND ${unblocked("?1", "r.member_id")}
      AND ${unblocked("p.owner_id", "r.member_id")}
  ) ELSE 0 END AS repostCount,
  (SELECT reaction FROM feed_reactions WHERE post_id = c.id AND member_id = ?1) AS myReaction,
  EXISTS (SELECT 1 FROM feed_marks WHERE post_id = c.id AND member_id = ?1 AND kind = 'bookmark') AS bookmarked,
  EXISTS (SELECT 1 FROM feed_marks WHERE post_id = c.id AND member_id = ?1 AND kind = 'hidden') AS hidden,
  EXISTS (SELECT 1 FROM feed_reposts WHERE post_id = c.id AND member_id = ?1) AS reposted,
  (SELECT status FROM feed_rsvps WHERE post_id = c.id AND member_id = ?1) AS myRsvp,
  (SELECT json_group_array(slot) FROM (SELECT slot FROM feed_images WHERE post_id = c.id ORDER BY slot)) AS imageSlots,
  (SELECT choices FROM feed_ballots WHERE post_id = c.id AND member_id = ?1) AS myVote,
  CASE WHEN c.type = 'Poll' THEN (SELECT json_group_object(choice, total) FROM (
    SELECT opts.value AS choice, count(*) AS total FROM feed_ballots ballot JOIN json_each(ballot.choices) opts
    WHERE ballot.post_id = c.id AND ${unblocked("?1", "ballot.member_id")} GROUP BY opts.value
  )) ELSE '{}' END AS tallies
`
const representedPosts = `${postSource} JOIN members m ON m.auth_id = p.owner_id`

function post(row: PostRow) {
  const details = JSON.parse(row.details)
  const tallies = JSON.parse(row.tallies) as Record<string, number>
  const base = pathFor(row.id)
  return {
    id: row.id, type: row.type, audience: row.audience, title: row.title, body: row.body,
    topics: JSON.parse(row.topics), details, createdAt: row.createdAt, updatedAt: row.updatedAt,
    endsAt: row.endsAt, revision: row.revision, state: row.state, moderated: Boolean(row.moderated),
    owned: Boolean(row.owned), interactable: Boolean(row.interactable), shareable: Boolean(row.publicShare),
    author: { id: row.profileId, publicId: row.publicId, username: row.username, displayName: row.displayName, kind: row.kind,
      photoUrl: row.hasPhoto ? `${apiRoot}/profiles/${row.profileId}/images/photo` : null },
    images: (JSON.parse(row.imageSlots) as string[]).map(slot => ({ slot, url: `${base}/images/${slot}` })),
    stats: { reactions: row.reactionCount, discussions: row.commentCount, reposts: row.repostCount },
    viewer: { reaction: row.myReaction, bookmarked: Boolean(row.bookmarked), hidden: Boolean(row.hidden),
      reposted: Boolean(row.reposted && row.publicShare), rsvp: row.myRsvp },
    poll: row.type === "Poll" ? {
      choices: row.myVote ? JSON.parse(row.myVote) : [],
      tally: (details.options as string[]).map((_, index) => tallies[index] ?? 0),
    } : null,
    fundraiser: row.type === "Fundraiser" ? { currency: "USD", verificationStatus: "not_verified", paymentEligible: false } : null,
  }
}

async function detail(env: Env, viewer: string | null, id: string, now: number) {
  const row = await env.DB.prepare(`
    SELECT ${postColumns} FROM ${representedPosts} WHERE c.id = ?3 AND ${canSeePost("?1", "?2")}
  `).bind(viewer, now, id).first<PostRow>()
  if (!row) notFound()
  return post(row)
}

async function list(request: Request, env: Env, viewer: string | null, now: number) {
  const { query, size, ms, id } = readPage(request)
  const topic = query.get("topic")
  const type = query.get("type")
  const author = query.get("author")
  const source = query.get("scope") ?? "home"
  const following = query.get("as")
  const q = query.get("q")?.trim() ?? ""
  const terms = q.match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  if ((topic !== null && !isPostTopic(topic)) || (type !== null && !postTypes.safeParse(type).success) ||
      (author !== null && !uuid.safeParse(author).success) || !["home", "following", "bookmarks", "mine"].includes(source) ||
      (source === "following" ? !uuid.safeParse(following).success : following !== null) ||
      q.length > 80 || (q && !terms.length) || terms.length > 8)
    throw new HttpError(400, "INVALID_QUERY", "Check the feed filter or search terms.")
  if (!viewer && source !== "home") throw new HttpError(401, "SIGN_IN_REQUIRED", "Sign in to continue.")
  if (following && !await env.DB.prepare("SELECT id FROM profiles WHERE id = ? AND owner_id = ?").bind(following, viewer).first())
    notFound()

  const values: (string | number | null)[] = [viewer, now, ms, id, size + 1]
  const bind = (value: string) => `?${values.push(value)}`
  const conditions = [canSeePost("?1", "?2"), "(?3 IS NULL OR (c.created_at, c.id) < (?3, ?4))"]
  if (source === "mine") conditions.push("p.owner_id = ?1")
  else if (source === "bookmarks") conditions.push("EXISTS (SELECT 1 FROM feed_marks WHERE member_id = ?1 AND kind = 'bookmark' AND post_id = c.id)")
  else {
    conditions.push(activePost("?2"), "NOT EXISTS (SELECT 1 FROM feed_marks WHERE member_id = ?1 AND kind = 'hidden' AND post_id = c.id)")
  }
  if (following) {
    const as = bind(following)
    conditions.push(`EXISTS (SELECT 1 FROM profiles own WHERE own.id = ${as} AND own.owner_id = ?1)`)
    conditions.push(`(
      EXISTS (SELECT 1 FROM profile_follows WHERE actor_id = ${as} AND target_id = p.id)
      OR ((${publicPost("?2")}) AND EXISTS (
        SELECT 1 FROM feed_reposts rp JOIN profiles r ON r.id = rp.profile_id
        JOIN profile_follows f ON f.target_id = r.id AND f.actor_id = ${as}
        WHERE rp.post_id = c.id AND r.visibility = 'public' AND ${unblocked("?1", "r.owner_id")}
          AND ${unblocked("p.owner_id", "r.owner_id")}
      ))
    )`)
  }
  if (topic !== null) conditions.push(`EXISTS (SELECT 1 FROM feed_topics WHERE post_id = c.id AND topic_id = ${bind(topic)})`)
  if (type !== null) conditions.push(`c.type = ${bind(type)}`)
  if (author !== null) conditions.push(`p.id = ${bind(author)}`)
  if (terms.length) {
    const expression = terms.map(term => `"${term}"*`).join(" AND ")
    conditions.push(`c.rowid IN (SELECT rowid FROM feed_search WHERE feed_search MATCH ${bind(expression)})`)
  }
  const { results } = await env.DB.prepare(`
    SELECT ${postColumns} FROM ${representedPosts} WHERE ${conditions.map(sql => `(${sql})`).join(" AND ")}
    ORDER BY c.created_at DESC, c.id DESC LIMIT ?5
  `).bind(...values).all<PostRow>()
  return json({ posts: results.slice(0, size).map(post), next: nextPage(results, size) })
}

async function create(request: Request, env: Env, viewer: string, now: number) {
  const { profileId, content } = await readJson(request, createInput)
  const value = storedPost(content, now)
  const id = crypto.randomUUID()
  const created = await env.DB.prepare(`
    INSERT INTO feed_posts (id, profile_id, type, audience, title, body, topics, details, state, ends_at, created_at, updated_at)
    SELECT ?3, p.id, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12
    FROM profiles p WHERE p.id = ?2 AND p.owner_id = ?1 RETURNING id
  `).bind(viewer, profileId, id, value.type, value.audience, value.title, value.body, value.topics,
    value.details, value.state, value.endsAt, now).first()
  if (!created) notFound()
  return json({ post: await detail(env, viewer, id, now) }, 201)
}

async function replace(request: Request, env: Env, viewer: string, id: string, now: number) {
  const { content, revision } = await readJson(request, replaceInput)
  const previous = await env.DB.prepare(`
    SELECT c.type, c.created_at AS createdAt, c.moderated_at AS moderation FROM ${postSource}
    WHERE c.id = ?1 AND p.owner_id = ?2
  `).bind(id, viewer).first<{ type: string; createdAt: number; moderation: number | null }>()
  if (!previous) notFound()
  if (previous.type !== content.type || previous.moderation !== null)
    throw new HttpError(409, "POST_LOCKED", "The content format or moderation status does not allow this edit.")
  const value = storedPost(content, now, previous.createdAt)
  const changed = await env.DB.prepare(`
    UPDATE feed_posts SET audience = ?4, title = ?5, body = ?6, topics = ?7, details = ?8, ends_at = ?9,
      updated_at = ?10, revision = revision + 1
    WHERE id = ?1 AND revision = ?3 AND moderated_at IS NULL
      AND EXISTS (SELECT 1 FROM profiles WHERE id = profile_id AND owner_id = ?2)
      AND (type <> 'Poll' OR (title = ?5 AND details = ?8))
    RETURNING id
  `).bind(id, viewer, revision, value.audience, value.title, value.body, value.topics, value.details, value.endsAt, now).first()
  if (!changed) throw new HttpError(409, "EDIT_CONFLICT", "Refresh the post before editing. The question and answers on a published poll cannot change.")
  return json({ post: await detail(env, viewer, id, now) })
}

async function commentRoute(request: Request, env: Env, viewer: string | null, id: string, now: number, commentId: string | undefined) {
  if (!commentId && request.method === "GET") {
    const { query, size, ms, id: anchor } = readPage(request)
    const parent = query.get("parent")
    if (parent !== null && !uuid.safeParse(parent).success)
      throw new HttpError(400, "INVALID_QUERY", "Check the discussion thread.")
    const [access, page] = await env.DB.batch([
      env.DB.prepare(`
        SELECT c.id FROM ${postSource} WHERE c.id = ?3 AND ${canSeePost("?1", "?2")}
          AND (?4 IS NULL OR EXISTS (SELECT 1 FROM ${commentSource}
            WHERE cm.post_id = c.id AND cm.id = ?4 AND cm.parent_id IS NULL AND ${visibleComment("?1", "cm", "cp")}))
      `).bind(viewer, now, id, parent),
      env.DB.prepare(`
        SELECT cm.id, cm.body, cm.parent_id AS parentId, cm.created_at AS createdAt, cm.updated_at AS updatedAt,
          coalesce(cp.owner_id = ?1, 0) AS owned, cp.id AS profileId, cp.username, cp.display_name AS displayName,
          (SELECT count(*) FROM feed_comments reply JOIN profiles rp ON rp.id = reply.profile_id
            WHERE reply.post_id = cm.post_id AND reply.parent_id = cm.id AND ${visibleComment("?1", "reply", "rp")}) AS replies
        FROM ${postSource} JOIN feed_comments cm ON cm.post_id = c.id JOIN profiles cp ON cp.id = cm.profile_id
        WHERE c.id = ?3 AND ${canSeePost("?1", "?2")} AND ${visibleThread("?1")} AND cm.parent_id IS ?4
          AND (?5 IS NULL OR (cm.created_at, cm.id) < (?5, ?6))
        ORDER BY cm.created_at DESC, cm.id DESC LIMIT ?7
      `).bind(viewer, now, id, parent, ms, anchor, size + 1),
    ])
    if (!access.results.length) notFound()
    const rows = page.results as { id: string; createdAt: number; owned: number; body: string; profileId: string }[]
    return json({ comments: rows.slice(0, size).map(row => ({ ...row, owned: Boolean(row.owned) })), next: nextPage(rows, size) })
  }
  if (!viewer) throw new HttpError(401, "SIGN_IN_REQUIRED", "Sign in to continue.")
  if (!commentId && request.method === "POST") {
    const input = await readJson(request, addComment)
    const created = await env.DB.prepare(`
      INSERT INTO feed_comments (id, post_id, profile_id, parent_id, body, created_at, updated_at)
      SELECT ?4, c.id, author.id, ?6, ?7, ?2, ?2 FROM ${postSource}
        JOIN profiles author ON author.id = ?5 AND author.owner_id = ?1 AND author.visibility = 'public'
      WHERE c.id = ?3 AND ${canInteract("?1", "?2")}
        AND (?6 IS NULL OR EXISTS (SELECT 1 FROM ${commentSource}
          WHERE cm.post_id = c.id AND cm.id = ?6 AND cm.parent_id IS NULL
            AND ${visibleComment("?1", "cm", "cp")}))
      RETURNING id
    `).bind(viewer, now, id, crypto.randomUUID(), input.profileId, input.parentId ?? null, input.body).first()
    if (!created) {
      if (await env.DB.prepare("SELECT id FROM profiles WHERE id = ? AND owner_id = ? AND visibility = 'private'")
        .bind(input.profileId, viewer).first())
        throw new HttpError(409, "PRIVATE_PROFILE", "Choose a public profile to join the discussion.")
      notFound()
    }
    return json({ comment: created }, 201)
  }
  if (commentId && request.method === "PATCH") {
    const body = await readJson(request, editComment)
    const edited = await env.DB.prepare(`
      UPDATE feed_comments SET body = ?5, updated_at = ?2
      WHERE id = ?4 AND post_id = ?3 AND moderated_at IS NULL
        AND EXISTS (SELECT 1 FROM profiles WHERE id = profile_id AND owner_id = ?1)
        AND EXISTS (SELECT 1 FROM ${postSource} WHERE c.id = ?3 AND ${canInteract("?1", "?2")})
      RETURNING id
    `).bind(viewer, now, id, commentId, body.body).first()
    if (!edited) notFound()
    return json({ comment: edited })
  }
  if (commentId && request.method === "DELETE") {
    const removed = await env.DB.prepare(`
      DELETE FROM feed_comments WHERE id = ?1 AND post_id = ?2 AND moderated_at IS NULL
        AND EXISTS (SELECT 1 FROM profiles WHERE id = profile_id AND owner_id = ?3) RETURNING id
    `).bind(commentId, id, viewer).first()
    if (!removed) notFound()
    return empty()
  }
  return notFound()
}

async function postImage(request: Request, env: Env, viewer: string | null, id: string, slot: string, now: number) {
  if (!slotFormat.test(slot)) notFound()
  if (request.method === "GET") {
    const key = await env.DB.prepare(`
      SELECT i.object_key FROM ${postSource} JOIN feed_images i ON i.post_id = c.id
      WHERE c.id = ?3 AND i.slot = ?4 AND ${canSeePost("?1", "?2")}
    `).bind(viewer, now, id, slot).first<string>("object_key")
    return serveImage(env, key)
  }
  if (!viewer) throw new HttpError(401, "SIGN_IN_REQUIRED", "Sign in to continue.")
  const editable = `c.id = ?3 AND p.owner_id = ?1 AND c.moderated_at IS NULL AND (
    (?4 = 'cover' AND c.type IN ('Poll', 'Event', 'Announcement')) OR
    (?4 GLOB 'gallery-[1-8]' AND c.type IN ('Post', 'Question', 'Showcase', 'Help / Support', 'Fundraiser')) OR
    (?4 GLOB 'option-[1-6]' AND c.type = 'Poll' AND CAST(substr(?4, 8) AS INTEGER) <= json_array_length(c.details, '$.options'))
  )`
  if (request.method === "DELETE") {
    const removed = await env.DB.prepare(`
      DELETE FROM feed_images WHERE post_id = ?3 AND slot = ?4 AND EXISTS (SELECT 1 FROM ${postSource} WHERE ${editable})
      RETURNING post_id
    `).bind(viewer, now, id, slot).first()
    if (!removed) notFound()
    return empty()
  }
  if (request.method !== "PUT") notFound()
  const selectable = env.DB.prepare(`SELECT c.id FROM ${postSource} WHERE ${editable}`)
  if (!await selectable.bind(viewer, now, id, slot).first()) notFound()
  const key = await stageImage(request, env, viewer, "feed-images", slot.startsWith("option-") ? "photo" : "cover")
  const promoted = await env.DB.prepare(`
    INSERT INTO feed_images(post_id, slot, object_key)
    SELECT c.id, ?4, ?5 FROM ${postSource} WHERE ${editable} AND ${pendingImage("?5")}
    ON CONFLICT(post_id, slot) DO UPDATE SET object_key = excluded.object_key RETURNING post_id
  `).bind(viewer, now, id, slot, key).first()
  if (!promoted) {
    await retireImage(env, key)
    if (!await selectable.bind(viewer, now, id, slot).first()) notFound()
    return unavailable()
  }
  return json({ url: `${pathFor(id)}/images/${slot}` }, 201)
}

async function interaction(request: Request, env: Env, viewer: string, id: string, action: string, now: number) {
  if (request.method === "DELETE") {
    const table = action === "reaction" ? "feed_reactions" : action === "repost" ? "feed_reposts"
      : action === "rsvp" ? "feed_rsvps" : null
    if (table) {
      await env.DB.prepare(`DELETE FROM ${table} WHERE member_id = ? AND post_id = ?`).bind(viewer, id).run()
      return empty()
    }
    if (action === "bookmark" || action === "hidden") {
      await env.DB.prepare("DELETE FROM feed_marks WHERE member_id = ? AND post_id = ? AND kind = ?")
        .bind(viewer, id, action).run()
      return empty()
    }
    return notFound()
  }
  if (request.method !== "PUT") notFound()
  const where = `c.id = ?3 AND ${canInteract("?1", "?2")}`
  let statement: D1PreparedStatement
  switch (action) {
    case "reaction": {
      const { reaction } = await readJson(request, react)
      statement = env.DB.prepare(`
        INSERT INTO feed_reactions(post_id, member_id, reaction)
        SELECT c.id, ?1, ?4 FROM ${postSource} WHERE ${where}
        ON CONFLICT(post_id, member_id) DO UPDATE SET reaction = excluded.reaction RETURNING post_id
      `).bind(viewer, now, id, reaction)
      break
    }
    case "bookmark":
    case "hidden":
      statement = env.DB.prepare(`
        INSERT INTO feed_marks(post_id, member_id, kind)
        SELECT c.id, ?1, ?4 FROM ${postSource} WHERE ${where}
        ON CONFLICT(member_id, kind, post_id) DO UPDATE SET kind = feed_marks.kind RETURNING post_id
      `).bind(viewer, now, id, action)
      break
    case "repost": {
      const { profileId } = await readJson(request, repost)
      statement = env.DB.prepare(`
        INSERT INTO feed_reposts(post_id, member_id, profile_id)
        SELECT c.id, ?1, rp.id FROM ${postSource} JOIN profiles rp ON rp.id = ?4 AND rp.owner_id = ?1
        WHERE ${where} AND ${publicPost("?2")} AND rp.visibility = 'public'
        ON CONFLICT(post_id, member_id) DO UPDATE SET profile_id = excluded.profile_id RETURNING post_id
      `).bind(viewer, now, id, profileId)
      break
    }
    case "rsvp": {
      const { status } = await readJson(request, rateEvent)
      statement = env.DB.prepare(`
        INSERT INTO feed_rsvps(post_id, member_id, status)
        SELECT c.id, ?1, ?4 FROM ${postSource} WHERE ${where} AND c.type = 'Event' AND c.ends_at > ?2
        ON CONFLICT(post_id, member_id) DO UPDATE SET status = excluded.status RETURNING post_id
      `).bind(viewer, now, id, status)
      break
    }
    case "vote": {
      const { choices } = await readJson(request, vote)
      choices.sort((a, b) => a - b)
      statement = env.DB.prepare(`
        INSERT INTO feed_ballots(post_id, member_id, choices)
        SELECT c.id, ?1, ?4 FROM ${postSource}
        WHERE ${where} AND c.type = 'Poll' AND c.ends_at > ?2
          AND (json_extract(c.details, '$.multiple') = 1 OR ?5 = 1)
          AND ?6 < json_array_length(c.details, '$.options')
        ON CONFLICT(post_id, member_id) DO UPDATE SET choices = feed_ballots.choices WHERE feed_ballots.choices = excluded.choices
        RETURNING post_id
      `).bind(viewer, now, id, JSON.stringify(choices), choices.length, choices.at(-1))
      break
    }
    default: return notFound()
  }
  if (await statement.first()) return empty()
  if (action === "vote" || action === "rsvp" || action === "repost") {
    const current = await detail(env, viewer, id, now)
    if (action === "vote" && current.type === "Poll" && current.interactable) {
      if (current.endsAt !== null && current.endsAt <= now) throw new HttpError(409, "POLL_CLOSED", "Voting has ended.")
      if (current.poll?.choices.length) throw new HttpError(409, "ALREADY_VOTED", "You already voted in this poll.")
      throw new HttpError(400, "INVALID_CHOICES", "Choose valid answers for this poll.")
    }
    if (action === "rsvp" && current.type === "Event" && current.endsAt !== null && current.endsAt <= now)
      throw new HttpError(409, "EVENT_STARTED", "This event has already started.")
    if (action === "repost" && !current.shareable) throw new HttpError(409, "REPOST_RESTRICTED", "Only public posts can be reposted.")
  }
  return notFound()
}

export async function feedRoute(request: Request, env: Env, auth: Authentication, route: string) {
  const [, , id, section, item] = route.split("/")
  if ((id && !uuid.safeParse(id).success) || (item && section !== "comments" && section !== "images") ||
      (item && section === "comments" && !uuid.safeParse(item).success)) notFound()
  const now = Date.now()
  if (request.method === "GET") {
    const viewer = (await auth.session())?.user.id ?? null
    if (!id) return list(request, env, viewer, now)
    if (!section) return json({ post: await detail(env, viewer, id, now) })
    if (section === "comments") return commentRoute(request, env, viewer, id, now, item)
    if (section === "images" && item) return postImage(request, env, viewer, id, item, now)
    if (section === "share") {
      const current = await detail(env, viewer, id, now)
      if (!current.shareable) throw new HttpError(409, "SHARE_RESTRICTED", "Only public posts have a public share link.")
      return json({ postId: id, resourceUrl: `${env.APP_ORIGIN}${pathFor(id)}` })
    }
    return notFound()
  }
  const { user } = await signedIn(auth)
  await limit(env.WRITE_RATE, user.id)
  await limit(env.WRITE_RATE, `feed:${clientIp(request)}`)
  if (!id && request.method === "POST") return create(request, env, user.id, now)
  if (!id) notFound()
  if (!section && request.method === "PUT") return replace(request, env, user.id, id, now)
  if (!section && request.method === "DELETE") {
    const removed = await env.DB.prepare(`
      DELETE FROM feed_posts WHERE id = ?1 AND moderated_at IS NULL
        AND EXISTS (SELECT 1 FROM profiles WHERE id = profile_id AND owner_id = ?2) RETURNING id
    `).bind(id, user.id).first()
    if (!removed) notFound()
    return empty()
  }
  if (section === "comments") return commentRoute(request, env, user.id, id, now, item)
  if (section === "images" && item) return postImage(request, env, user.id, id, item, now)
  if (section) return interaction(request, env, user.id, id, section, now)
  return notFound()
}
