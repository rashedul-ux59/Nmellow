import type { Authentication } from "./auth"
import { empty, HttpError, json, limit, notFound, type Env } from "./http"
import { profileMember } from "./profiles"
import { publicIdFormat, unblocked } from "./social-access"

interface ConnectionRow {
  publicId: string
  direction: "connected" | "sent" | "received"
  createdAt: number
  acceptedAt: number | null
  profile: string | null
}

export async function connectionRoute(request: Request, env: Env, auth: Authentication, target?: string) {
  const member = await profileMember(request, env, auth)
  if (request.method === "GET" && !target) {
    const query = new URL(request.url).searchParams
    const after = query.get("after") ?? ""
    const filter = query.get("state") ?? ""
    if ((after && !publicIdFormat.test(after)) || !["", "connected", "sent", "received"].includes(filter))
      throw new HttpError(400, "INVALID_QUERY", "Check the connection filter or cursor.")
    const { results } = await env.DB.prepare(`
      WITH my_connections AS (
        SELECT cn.*, high_id AS other_id FROM member_connections cn WHERE low_id = ?1
        UNION ALL
        SELECT cn.*, low_id AS other_id FROM member_connections cn WHERE high_id = ?1
      )
      SELECT m.public_id AS publicId, cn.created_at AS createdAt, cn.accepted_at AS acceptedAt,
        CASE WHEN cn.accepted_at IS NOT NULL THEN 'connected'
             WHEN cn.requested_by = ?1 THEN 'sent' ELSE 'received' END AS direction,
        (SELECT json_object('id', p.id, 'username', p.username, 'displayName', p.display_name, 'kind', p.kind)
          FROM profiles p WHERE p.owner_id = m.auth_id AND p.visibility = 'public'
          ORDER BY (p.kind = 'Personal') DESC, p.username LIMIT 1) AS profile
      FROM my_connections cn JOIN members m ON m.auth_id = cn.other_id
      WHERE m.public_id > ?2 AND ${unblocked("?1", "m.auth_id")}
        AND (?3 = '' OR (?3 = 'connected' AND cn.accepted_at IS NOT NULL)
          OR (cn.accepted_at IS NULL AND ((?3 = 'sent' AND cn.requested_by = ?1)
                                         OR (?3 = 'received' AND cn.requested_by <> ?1))))
      ORDER BY m.public_id LIMIT 21
    `).bind(member, after, filter).all<ConnectionRow>()
    return json({ connections: results.slice(0, 20).map(row => ({
      ...row, profile: row.profile ? JSON.parse(row.profile) : null,
    })), next: results[20] ? results[19].publicId : null })
  }
  if (!target || !publicIdFormat.test(target)) notFound()
  await limit(env.WRITE_RATE, member)
  const now = Date.now()
  if (request.method === "POST") {
    const result = await env.DB.prepare(`
      INSERT INTO member_connections (low_id, high_id, requested_by, created_at)
      SELECT min(?1, m.auth_id), max(?1, m.auth_id), ?1, ?3
      FROM members m WHERE m.public_id = ?2 AND m.auth_id <> ?1
        AND EXISTS (SELECT 1 FROM profiles WHERE owner_id = m.auth_id AND visibility = 'public')
        AND EXISTS (SELECT 1 FROM profiles WHERE owner_id = ?1 AND visibility = 'public')
        AND ${unblocked("?1", "m.auth_id")}
      ON CONFLICT(low_id, high_id) DO UPDATE SET created_at = member_connections.created_at
      RETURNING CASE WHEN accepted_at IS NOT NULL THEN 'connected'
        WHEN requested_by = ?1 THEN 'sent' ELSE 'received' END AS state
    `).bind(member, target, now).first<{ state: string }>()
    if (!result) notFound()
    return json(result)
  }
  if (request.method === "PUT") {
    const result = await env.DB.prepare(`
      UPDATE member_connections SET accepted_at = coalesce(accepted_at, max(created_at, ?3))
      WHERE requested_by <> ?1 AND EXISTS (
        SELECT 1 FROM members m WHERE m.public_id = ?2
          AND low_id = min(?1, m.auth_id) AND high_id = max(?1, m.auth_id) AND ${unblocked("?1", "m.auth_id")}
      ) RETURNING accepted_at AS acceptedAt
    `).bind(member, target, now).first()
    if (!result) notFound()
    return json(result)
  }
  if (request.method === "DELETE") {
    const expected = new URL(request.url).searchParams.get("state") ?? ""
    if (!["", "connected", "sent", "received"].includes(expected))
      throw new HttpError(400, "INVALID_QUERY", "Check the expected connection state.")
    const removed = await env.DB.prepare(`
      DELETE FROM member_connections WHERE EXISTS (
        SELECT 1 FROM members m WHERE m.public_id = ?2
          AND low_id = min(?1, m.auth_id) AND high_id = max(?1, m.auth_id)
      ) AND (?3 = '' OR ?3 = CASE WHEN accepted_at IS NOT NULL THEN 'connected'
        WHEN requested_by = ?1 THEN 'sent' ELSE 'received' END)
      RETURNING low_id
    `).bind(member, target, expected).first()
    if (expected && !removed)
      throw new HttpError(409, "RELATIONSHIP_CHANGED", "This connection changed. Refresh the list before trying again.")
    return empty()
  }
  return notFound()
}
