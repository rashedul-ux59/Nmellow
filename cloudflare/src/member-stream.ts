import { DurableObject } from "cloudflare:workers"
import { signedIn, type Authentication } from "./auth"
import { threadAccess } from "./dm-access"
import { clientIp, HttpError, limit, notFound, unavailable, type Env } from "./http"

interface LiveSocket { owner: string; sessionId: string; seenAt: number }
const heartbeatMs = 65_000
const socketData = (socket: WebSocket) => socket.deserializeAttachment() as LiveSocket | null

export class MemberStream extends DurableObject<Env> {
  private async activeSessions(owner: string, ids: string[]) {
    const { results } = await this.env.DB.prepare(`
      SELECT s.id FROM "session" s JOIN "user" u ON u.id = s.userId
      WHERE s.userId = ?1 AND u.emailVerified = 1 AND julianday(s.expiresAt) > julianday('now')
        AND s.id IN (SELECT value FROM json_each(?2))
    `).bind(owner, JSON.stringify(ids)).all<{ id: string }>()
    return new Set(results.map(row => row.id))
  }

  async fetch(request: Request) {
    const owner = request.headers.get("x-nm-member")
    const sessionId = request.headers.get("x-nm-session")
    if (!owner || !sessionId || request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response(null, { status: 404 })
    if (!(await this.activeSessions(owner, [sessionId])).has(sessionId))
      return new Response(null, { status: 401 })
    const existing = this.ctx.getWebSockets()
    const now = Date.now()
    let live = 0
    for (const ws of existing) {
      const data = socketData(ws)
      if (!data || data.seenAt + heartbeatMs <= now) ws.close(4001, "Reconnect to nmellow")
      else live += 1
    }
    if (live >= 8) return new Response(null, { status: 429 })
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ owner, sessionId, seenAt: now } satisfies LiveSocket)
    return new Response(null, { status: 101, webSocket: client, headers: { "Cache-Control": "private, no-store" } })
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    const data = socketData(socket)
    const now = Date.now()
    if (message !== "ping" || !data || now - data.seenAt < 1000) {
      socket.close(1008, "Invalid heartbeat")
      return
    }
    if (data.seenAt + heartbeatMs <= now) {
      socket.close(4001, "Reconnect to nmellow")
      return
    }
    // Reserve the heartbeat before D1 I/O so concurrent frames can't all pass the interval check.
    socket.serializeAttachment({ ...data, seenAt: now } satisfies LiveSocket)
    try {
      if (!(await this.activeSessions(data.owner, [data.sessionId])).has(data.sessionId)) {
        socket.close(4001, "Reconnect to nmellow")
      } else if (socket.readyState === WebSocket.OPEN) {
        socket.send("pong")
      }
    } catch {
      socket.close(1011, "Reconnect to nmellow")
    }
  }

  private async liveSockets(owner: string) {
    const sockets = this.ctx.getWebSockets()
    const seen = sockets.map(socket => ({ socket, data: socketData(socket) }))
    const cutoff = Date.now() - heartbeatMs
    const eligible = seen.flatMap(({ data }) => data?.owner === owner && data.seenAt > cutoff ? [data.sessionId] : [])
    const active = eligible.length ? await this.activeSessions(owner, [...new Set(eligible)]) : new Set<string>()
    return seen.flatMap(({ socket, data }) => {
      if (data?.owner === owner && data.seenAt > cutoff && active.has(data.sessionId))
        return socket.readyState === WebSocket.OPEN ? [socket] : []
      socket.close(4001, "Reconnect to nmellow")
      return []
    })
  }

  async signal(owner: string, threadId: string) {
    if (!this.ctx.getWebSockets().length) return
    if (!await this.env.DB.prepare(`SELECT id FROM dm_threads t WHERE t.id = ?2 AND ${threadAccess("?1")}`)
      .bind(owner, threadId).first()) return
    for (const socket of await this.liveSockets(owner)) {
      try { socket.send('{"type":"sync"}') } catch { /* A socket may close during fanout. */ }
    }
  }

  async online(owner: string, viewer: string, threadId: string) {
    const eligible = await this.env.DB.prepare(`
      SELECT t.id FROM dm_threads t
      JOIN messaging_preferences target ON target.member_id = ?1 AND target.active_status = 1
      JOIN messaging_preferences reader ON reader.member_id = ?2 AND reader.active_status = 1
      WHERE t.id = ?3 AND ?2 IN (t.low_id, t.high_id) AND ?2 <> ?1
        AND ${threadAccess("?1")} AND t.state = 'active'
    `).bind(owner, viewer, threadId).first()
    return eligible ? (await this.liveSockets(owner)).length > 0 : null
  }
}

export async function connectStream(request: Request, env: Env, auth: Authentication) {
  if (request.method !== "GET") notFound()
  if (request.headers.get("Origin") !== env.APP_ORIGIN)
    throw new HttpError(403, "INVALID_ORIGIN", "This request must come from nmellow.")
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
    throw new HttpError(426, "UPGRADE_REQUIRED", "Connect with a WebSocket.")
  const { user, session } = await signedIn(auth)
  await limit(env.LIVE_RATE, user.id)
  await limit(env.LIVE_RATE, `ip:${clientIp(request)}`)
  const result = await env.MEMBER_STREAM.getByName(user.id).fetch(new Request(`${env.APP_ORIGIN}/connect`, { headers: {
    Upgrade: "websocket", "x-nm-member": user.id, "x-nm-session": session.id,
  } }))
  if (result.status === 429) throw new HttpError(429, "STREAM_LIMIT", "Close another nmellow tab before reconnecting.")
  if (result.status === 401) throw new HttpError(401, "SIGN_IN_REQUIRED", "Sign in to continue.")
  if (result.status !== 101) unavailable()
  return result
}

export function signalThread(context: ExecutionContext, env: Env, threadId: string, one: string, two: string) {
  context.waitUntil(Promise.all([one, two].map(async owner => env.MEMBER_STREAM.getByName(owner).signal(owner, threadId)))
    .catch(() => console.error("nmellow realtime sync signal failed")))
}
