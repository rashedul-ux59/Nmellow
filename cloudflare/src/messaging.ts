import { z } from "zod"
import { signedIn, type Authentication } from "./auth"
import { canReadMessages, threadAccess, threadPeer } from "./dm-access"
import { nextPage, readPage, requiredText, uuid } from "./feed-fields"
import { apiRoot, clientIp, empty, HttpError, json, limit, notFound, readJson, unavailable, type Env } from "./http"
import { pendingImage, retireImage, serveImage, stageImage } from "./media"
import { signalThread } from "./member-stream"
import { connected, publicIdFormat, unblocked } from "./social-access"

const startInput = z.strictObject({ publicId: z.string().regex(publicIdFormat) })
const responseInput = z.strictObject({ action: z.enum(["accept", "decline", "cancel"]) })
const messageInput = z.strictObject({ requestId: uuid, body: requiredText(4000) })
const muteInput = z.strictObject({ muted: z.boolean() })
const readInput = z.strictObject({ messageId: uuid })
const preferencesInput = z.strictObject({
  whoCanMessage: z.enum(["Everyone", "Connections", "No one"]),
  whoCanRequest: z.enum(["Everyone", "People you follow", "No one"]),
  activeStatus: z.boolean(),
  readReceipts: z.boolean(),
  notifyMessages: z.boolean(),
  notifyRequests: z.boolean(),
})
const imageSlot = /^image-[1-3]$/
const endpoint = (id: string) => `${apiRoot}/conversations/${id}`

export async function messagingPreferences(request: Request, env: Env, auth: Authentication) {
  const { user } = await signedIn(auth)
  if (request.method === "GET") {
    const stored = await env.DB.prepare(`
      SELECT who_can_message AS whoCanMessage, who_can_request AS whoCanRequest, active_status AS activeStatus,
        read_receipts AS readReceipts, notify_messages AS notifyMessages, notify_requests AS notifyRequests
      FROM messaging_preferences WHERE member_id = ?
    `).bind(user.id).first<{ whoCanMessage: string; whoCanRequest: string; activeStatus: number; readReceipts: number; notifyMessages: number; notifyRequests: number }>()
    return json({ preferences: stored ? { ...stored, activeStatus: Boolean(stored.activeStatus),
      readReceipts: Boolean(stored.readReceipts), notifyMessages: Boolean(stored.notifyMessages), notifyRequests: Boolean(stored.notifyRequests),
    } : {
      whoCanMessage: "Connections", whoCanRequest: "Everyone", activeStatus: false, readReceipts: true,
      notifyMessages: true, notifyRequests: true,
    } })
  }
  if (request.method !== "PUT") notFound()
  await limit(env.WRITE_RATE, user.id)
  const data = await readJson(request, preferencesInput)
  await env.DB.prepare(`
    INSERT INTO messaging_preferences
      (member_id, who_can_message, who_can_request, active_status, read_receipts, notify_messages, notify_requests)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(member_id) DO UPDATE SET who_can_message = excluded.who_can_message,
      who_can_request = excluded.who_can_request, active_status = excluded.active_status,
      read_receipts = excluded.read_receipts, notify_messages = excluded.notify_messages, notify_requests = excluded.notify_requests
  `).bind(user.id, data.whoCanMessage, data.whoCanRequest, Number(data.activeStatus), Number(data.readReceipts),
    Number(data.notifyMessages), Number(data.notifyRequests)).run()
  return json({ preferences: data })
}

const participant = "dm_threads t JOIN dm_viewers own ON own.thread_id = t.id AND own.member_id = ?1"
const threadSource = `${participant} JOIN members peer ON peer.auth_id = ${threadPeer("?1")}`
const threadColumns = `
  t.id, t.state, t.initiated_by = ?1 AS outgoing, t.created_at AS startedAt, t.last_activity_at AS createdAt,
  own.muted, peer.public_id AS peerPublicId,
  (SELECT json_object('id', p.id, 'username', p.username, 'kind', p.kind, 'displayName', p.display_name)
    FROM profiles p WHERE p.owner_id = peer.auth_id AND p.visibility = 'public'
    ORDER BY (p.kind = 'Personal') DESC, p.username LIMIT 1) AS profile,
  (SELECT count(*) FROM dm_messages msg WHERE msg.thread_id = t.id AND msg.seq > max(own.read_through, own.cleared_through)
    AND msg.sender_id <> ?1) AS unread
`

interface ThreadRow {
  id: string; state: string; outgoing: number; startedAt: number; createdAt: number
  muted: number; peerPublicId: string; profile: string | null; unread: number
}

function thread({ createdAt, outgoing, muted, peerPublicId, profile, ...row }: ThreadRow) {
  return { ...row, lastActivityAt: createdAt, outgoing: Boolean(outgoing), muted: Boolean(muted),
    peer: { publicId: peerPublicId, profile: profile ? JSON.parse(profile) : null },
  }
}

async function threadDetail(env: Env, viewer: string, id: string) {
  const row = await env.DB.prepare(`
    SELECT ${threadColumns} FROM ${threadSource} WHERE t.id = ?2 AND ${threadAccess("?1")}
  `).bind(viewer, id).first<ThreadRow>()
  if (!row) notFound()
  return thread(row)
}

async function threads(request: Request, env: Env, viewer: string) {
  const { query, size, ms, id } = readPage(request)
  const scope = query.get("scope") ?? "inbox"
  if (!["inbox", "requests", "sent"].includes(scope))
    throw new HttpError(400, "INVALID_QUERY", "Check the conversation filter.")
  const { results } = await env.DB.prepare(`
    SELECT ${threadColumns} FROM ${threadSource} WHERE ${threadAccess("?1")}
      AND ((?2 = 'inbox' AND t.state = 'active') OR (t.state = 'pending' AND
        ((?2 = 'sent' AND t.initiated_by = ?1) OR (?2 = 'requests' AND t.initiated_by <> ?1))))
      AND (?3 IS NULL OR (t.last_activity_at, t.id) < (?3, ?4))
    ORDER BY t.last_activity_at DESC, t.id DESC LIMIT ?5
  `).bind(viewer, scope, ms, id, size + 1).all<ThreadRow>()
  return json({ conversations: results.slice(0, size).map(thread), next: nextPage(results, size) })
}

async function startThread(request: Request, env: Env, context: ExecutionContext, viewer: string) {
  const { publicId } = await readJson(request, startInput)
  const created = await env.DB.prepare(`
    WITH candidate AS (
      SELECT candidate.auth_id,
        coalesce(pref.who_can_message, 'Connections') = 'Everyone' OR (
          coalesce(pref.who_can_message, 'Connections') = 'Connections' AND ${connected("?1", "candidate.auth_id")}
        ) AS direct,
        coalesce(pref.who_can_request, 'Everyone') = 'Everyone' OR (
          pref.who_can_request = 'People you follow' AND EXISTS (
            SELECT 1 FROM profile_follows f JOIN profiles sender ON sender.id = f.actor_id
            JOIN profiles target ON target.id = f.target_id
            WHERE sender.owner_id = candidate.auth_id AND target.owner_id = ?1
          )
        ) AS request_allowed
      FROM members candidate LEFT JOIN messaging_preferences pref ON pref.member_id = candidate.auth_id
      WHERE candidate.public_id = ?2 AND candidate.auth_id <> ?1 AND ${unblocked("?1", "candidate.auth_id")}
        AND EXISTS (SELECT 1 FROM profiles WHERE owner_id = candidate.auth_id AND visibility = 'public')
        AND EXISTS (SELECT 1 FROM profiles WHERE owner_id = ?1 AND visibility = 'public')
    )
    INSERT INTO dm_threads(id, low_id, high_id, initiated_by, state, created_at, last_activity_at)
    SELECT ?3, min(?1, auth_id), max(?1, auth_id), ?1, CASE WHEN direct THEN 'active' ELSE 'pending' END, ?4, ?4
    FROM candidate WHERE direct OR request_allowed
    ON CONFLICT(low_id, high_id) DO NOTHING RETURNING id, low_id AS low, high_id AS high
  `).bind(viewer, publicId, crypto.randomUUID(), Date.now()).first<{ id: string } & ThreadLink>()
  if (created) {
    signalThread(context, env, created.id, created.low, created.high)
    return json({ conversation: await threadDetail(env, viewer, created.id) }, 201)
  }
  const existing = await env.DB.prepare(`
    SELECT t.id FROM dm_threads t JOIN members m ON m.auth_id = ${threadPeer("?1")}
    WHERE m.public_id = ?2 AND ${threadAccess("?1")}
  `).bind(viewer, publicId).first<string>("id")
  if (!existing) notFound()
  return json({ conversation: await threadDetail(env, viewer, existing) })
}

type ThreadLink = { low: string; high: string }
const pair = "t.low_id AS low, t.high_id AS high"
const findPair = (env: Env, viewer: string, id: string) => env.DB.prepare(`
  SELECT ${pair} FROM dm_threads t WHERE t.id = ?2 AND ${canReadMessages("?1")}
`).bind(viewer, id).first<ThreadLink>()

async function respond(request: Request, env: Env, context: ExecutionContext, viewer: string, id: string) {
  const { action } = await readJson(request, responseInput)
  const changed = await env.DB.prepare(`
    UPDATE dm_threads AS t SET state = CASE WHEN ?3 = 'accept' THEN 'active' ELSE 'declined' END,
      last_activity_at = max(?4, last_activity_at)
    WHERE t.id = ?2 AND ${threadAccess("?1")} AND t.state = 'pending'
      AND ((?3 = 'cancel' AND t.initiated_by = ?1) OR (?3 <> 'cancel' AND t.initiated_by <> ?1))
    RETURNING low_id AS low, high_id AS high
  `).bind(viewer, id, action, Date.now()).first<ThreadLink>()
  if (!changed) {
    await threadDetail(env, viewer, id)
    throw new HttpError(409, "REQUEST_NOT_ACTIONABLE", "Only the recipient can accept or decline a pending request.")
  }
  signalThread(context, env, id, changed.low, changed.high)
  return json({ conversation: await threadDetail(env, viewer, id) })
}

async function messagePage(request: Request, env: Env, viewer: string, id: string) {
  const { size, ms, id: cursor } = readPage(request, 25, 50)
  const [access, page] = await env.DB.batch([
    env.DB.prepare(`SELECT t.id FROM dm_threads t WHERE t.id = ?2 AND ${canReadMessages("?1")}`).bind(viewer, id),
    env.DB.prepare(`
      SELECT m.id, m.body, m.created_at AS createdAt, m.sender_id = ?1 AS own,
        (m.sender_id = ?1 AND coalesce(pref.read_receipts, 1) = 1
          AND coalesce(my_pref.read_receipts, 1) = 1 AND m.seq <= peer.read_through) AS peerRead,
        (SELECT json_group_array(slot) FROM (SELECT slot FROM dm_images WHERE message_id = m.id ORDER BY slot)) AS slots
      FROM ${participant} JOIN dm_messages m ON m.thread_id = t.id
      JOIN dm_viewers peer ON peer.thread_id = t.id AND peer.member_id = ${threadPeer("?1")}
      LEFT JOIN messaging_preferences pref ON pref.member_id = peer.member_id
      LEFT JOIN messaging_preferences my_pref ON my_pref.member_id = ?1
      WHERE t.id = ?2 AND ${canReadMessages("?1")} AND m.seq > own.cleared_through
        AND (?3 IS NULL OR (m.created_at, m.id) < (?3, ?4))
      ORDER BY m.created_at DESC, m.id DESC LIMIT ?5
    `).bind(viewer, id, ms, cursor, size + 1),
  ])
  if (!access.results.length) notFound()
  const rows = page.results as { id: string; body: string; createdAt: number; own: number; peerRead: number; slots: string }[]
  return json({ messages: rows.slice(0, size).map(({ slots, own, peerRead, ...row }) => ({
    ...row, own: Boolean(own), peerRead: Boolean(peerRead),
    images: (JSON.parse(slots) as string[]).map(slot => ({ slot, url: `${endpoint(id)}/messages/${row.id}/images/${slot}` })),
  })), next: nextPage(rows, size) })
}

async function sendMessage(request: Request, env: Env, context: ExecutionContext, viewer: string, id: string) {
  const data = await readJson(request, messageInput)
  const created = await env.DB.prepare(`
    INSERT INTO dm_messages(id, thread_id, sender_id, request_id, body, created_at)
    SELECT ?3, t.id, ?1, ?4, ?5, max(?6, t.last_activity_at + 1) FROM dm_threads t
    WHERE t.id = ?2 AND ${canReadMessages("?1")}
    ON CONFLICT(thread_id, sender_id, request_id) DO NOTHING RETURNING id, created_at AS createdAt
  `).bind(viewer, id, crypto.randomUUID(), data.requestId, data.body, Date.now()).first()
  if (created) {
    const members = await findPair(env, viewer, id)
    if (members) signalThread(context, env, id, members.low, members.high)
    return json({ message: created }, 201)
  }
  const existing = await env.DB.prepare(`
    SELECT m.id, m.created_at AS createdAt, m.body FROM dm_threads t JOIN dm_messages m ON m.thread_id = t.id
    WHERE t.id = ?2 AND ${canReadMessages("?1")} AND m.sender_id = ?1 AND m.request_id = ?3
  `).bind(viewer, id, data.requestId).first<{ id: string; createdAt: number; body: string }>()
  if (existing) {
    if (existing.body !== data.body) throw new HttpError(409, "REQUEST_CONFLICT", "Use a new request ID for a different message.")
    return json({ message: { id: existing.id, createdAt: existing.createdAt } })
  }
  const current = await threadDetail(env, viewer, id)
  if (current.state !== "active") throw new HttpError(409, "CONVERSATION_NOT_ACTIVE", "This conversation must be accepted before you can send messages.")
  return unavailable()
}

async function updateThread(request: Request, env: Env, context: ExecutionContext, viewer: string, id: string, section: string) {
  const writable = `thread_id = ?2 AND member_id = ?1 AND EXISTS (
    SELECT 1 FROM dm_threads t WHERE t.id = ?2 AND ${canReadMessages("?1")}
  )`
  let write: D1PreparedStatement
  if (section === "mute" && request.method === "PUT") {
    const { muted } = await readJson(request, muteInput)
    write = env.DB.prepare(`UPDATE dm_viewers SET muted = ?3 WHERE ${writable} RETURNING thread_id`)
      .bind(viewer, id, Number(muted))
  } else if (section === "read" && request.method === "PUT") {
    const { messageId } = await readJson(request, readInput)
    write = env.DB.prepare(`
      UPDATE dm_viewers SET read_through = max(read_through, (SELECT seq FROM dm_messages WHERE id = ?3 AND thread_id = ?2))
      WHERE ${writable} AND EXISTS (SELECT 1 FROM dm_messages WHERE id = ?3 AND thread_id = ?2 AND seq > cleared_through)
      RETURNING thread_id
    `).bind(viewer, id, messageId)
  } else if (section === "history" && request.method === "DELETE") {
    const last = "coalesce((SELECT max(seq) FROM dm_messages WHERE thread_id = ?2), 0)"
    write = env.DB.prepare(`
      UPDATE dm_viewers SET cleared_through = max(cleared_through, ${last})
      WHERE ${writable} RETURNING thread_id
    `).bind(viewer, id)
  } else return notFound()
  if (!await write.first()) notFound()
  if (section === "read") {
    const peer = await env.DB.prepare(`
      SELECT ${threadPeer("?1")} AS peer FROM dm_threads t
      LEFT JOIN messaging_preferences own ON own.member_id = ?1
      LEFT JOIN messaging_preferences target ON target.member_id = ${threadPeer("?1")}
      WHERE t.id = ?2 AND ${canReadMessages("?1")}
        AND coalesce(own.read_receipts, 1) = 1 AND coalesce(target.read_receipts, 1) = 1
    `).bind(viewer, id).first<string>("peer")
    if (peer) signalThread(context, env, id, viewer, peer)
  }
  return empty()
}

async function messageImage(
  request: Request, env: Env, context: ExecutionContext, viewer: string, id: string, messageId: string, slot: string,
) {
  const source = `${participant} JOIN dm_messages m ON m.thread_id = t.id`
  const readable = `t.id = ?2 AND m.id = ?3 AND ${canReadMessages("?1")} AND m.seq > own.cleared_through`
  const owned = `${readable} AND m.sender_id = ?1`
  if (request.method === "GET") {
    const key = await env.DB.prepare(`
      SELECT image.object_key FROM ${source} JOIN dm_images image ON image.message_id = m.id
      WHERE ${readable} AND image.slot = ?4
    `).bind(viewer, id, messageId, slot).first<string>("object_key")
    return serveImage(env, key)
  }
  if (request.method === "DELETE") {
    const removed = await env.DB.prepare(`
      DELETE FROM dm_images WHERE message_id = ?3 AND slot = ?4 AND EXISTS (SELECT 1 FROM ${source} WHERE ${owned})
      RETURNING message_id
    `).bind(viewer, id, messageId, slot).first()
    if (!removed) notFound()
  } else if (request.method === "PUT") {
    const selectable = env.DB.prepare(`SELECT m.id FROM ${source} WHERE ${owned}`)
    if (!await selectable.bind(viewer, id, messageId).first()) notFound()
    const key = await stageImage(request, env, viewer, "dm-images", "cover")
    const stored = await env.DB.prepare(`
      INSERT INTO dm_images (message_id, slot, object_key)
      SELECT m.id, ?4, ?5 FROM ${source} WHERE ${owned} AND ${pendingImage("?5")}
      ON CONFLICT(message_id, slot) DO UPDATE SET object_key = excluded.object_key RETURNING message_id
    `).bind(viewer, id, messageId, slot, key).first()
    if (!stored) {
      await retireImage(env, key)
      if (!await selectable.bind(viewer, id, messageId).first()) notFound()
      return unavailable()
    }
  } else return notFound()
  const members = await findPair(env, viewer, id)
  if (members) signalThread(context, env, id, members.low, members.high)
  return request.method === "PUT"
    ? json({ url: `${endpoint(id)}/messages/${messageId}/images/${slot}` }, 201)
    : empty()
}

export async function messagingRoute(request: Request, env: Env, auth: Authentication, context: ExecutionContext, route: string) {
  const [, , id, section, item, images, slot] = route.split("/")
  if ((id && !uuid.safeParse(id).success) ||
      (item && (section !== "messages" || !uuid.safeParse(item).success || images !== "images" || !slot || !imageSlot.test(slot))))
    notFound()
  const { user } = await signedIn(auth)
  const viewer = user.id
  if (request.method !== "GET") {
    await limit(env.WRITE_RATE, viewer)
    await limit(env.WRITE_RATE, `dm:${clientIp(request)}`)
  }
  if (!id) {
    if (request.method === "GET") return threads(request, env, viewer)
    if (request.method === "POST") return startThread(request, env, context, viewer)
  } else if (!section) {
    if (request.method === "GET") return json({ conversation: await threadDetail(env, viewer, id) })
    if (request.method === "PUT") return respond(request, env, context, viewer, id)
  } else if (section === "messages") {
    if (item && slot) return messageImage(request, env, context, viewer, id, item, slot)
    if (request.method === "GET") return messagePage(request, env, viewer, id)
    if (request.method === "POST") return sendMessage(request, env, context, viewer, id)
  } else if (section === "presence" && request.method === "GET") {
    const peer = await env.DB.prepare(`SELECT ${threadPeer("?1")} AS peer FROM dm_threads t
      WHERE t.id = ?2 AND ${canReadMessages("?1")}`).bind(viewer, id).first<string>("peer")
    if (!peer) notFound()
    return json({ online: await env.MEMBER_STREAM.getByName(peer).online(peer, viewer, id) })
  } else {
    return updateThread(request, env, context, viewer, id, section)
  }
  return notFound()
}
