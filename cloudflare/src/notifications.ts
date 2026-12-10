import { signedIn, type Authentication } from "./auth"
import { threadAccess, threadPeer } from "./dm-access"
import { nextPage, readPage, uuid } from "./feed-fields"
import { empty, json, limit, notFound, type Env } from "./http"

const scope = `n.recipient_id = ?1 AND ${threadAccess("?1")} AND (
  (n.kind = 'message_request' AND t.state = 'pending') OR (
    n.kind = 'message' AND t.state = 'active' AND EXISTS (
      SELECT 1 FROM dm_messages m WHERE m.id = n.message_id AND m.seq > own.cleared_through
    )
  )
)`
const source = `inbox_notifications n JOIN dm_threads t ON t.id = n.thread_id
  JOIN dm_viewers own ON own.thread_id = t.id AND own.member_id = ?1`

export async function notificationsRoute(request: Request, env: Env, auth: Authentication, id?: string) {
  const { user } = await signedIn(auth)
  if (request.method === "GET" && !id) {
    const { size, ms, id: cursor } = readPage(request)
    const [page, count] = await env.DB.batch([
      env.DB.prepare(`
        SELECT n.id, n.kind, n.thread_id AS conversationId, n.message_id AS messageId, n.created_at AS createdAt,
          n.read_at AS readAt, peer.public_id AS peerPublicId
        FROM ${source} JOIN members peer ON peer.auth_id = ${threadPeer("?1")}
        WHERE ${scope} AND (?2 IS NULL OR (n.created_at, n.id) < (?2, ?3))
        ORDER BY n.created_at DESC, n.id DESC LIMIT ?4
      `).bind(user.id, ms, cursor, size + 1),
      env.DB.prepare(`SELECT count(*) AS unread FROM ${source} WHERE ${scope} AND n.read_at IS NULL`).bind(user.id),
    ])
    const rows = page.results as { id: string; createdAt: number }[]
    const [{ unread }] = count.results as { unread: number }[]
    return json({ notifications: rows.slice(0, size), unread, next: nextPage(rows, size) })
  }
  if (request.method === "PATCH") {
    if (id && !uuid.safeParse(id).success) notFound()
    await limit(env.WRITE_RATE, user.id)
    await env.DB.prepare(`
      UPDATE inbox_notifications SET read_at = ?3 WHERE read_at IS NULL AND id IN (
        SELECT n.id FROM ${source} WHERE ${scope} AND (?2 IS NULL OR n.id = ?2)
      )
    `).bind(user.id, id ?? null, Date.now()).run()
    return empty()
  }
  return notFound()
}
