import { z } from "zod"
import { signedIn, type Authentication } from "./auth"
import { canInteract, postSource } from "./feed-access"
import { httpUrl, isPostTopic, nextPage, readPage, requiredText, uuid } from "./feed-fields"
import { apiRoot, empty, HttpError, json, limit, notFound, readJson, unavailable, type Env } from "./http"
import { pendingImage, retireImage, serveImage, stageImage } from "./media"

const reasons = z.enum([
  "Topic Mismatch", "Spam", "Harassment or Bullying", "Hate or Discrimination",
  "Violence or Dangerous Content", "Scam or Fraud", "Inappropriate Content",
  "False or Misleading Information", "Copyright or Intellectual Property", "Other",
])
const subcategories: Partial<Record<z.output<typeof reasons>, string[]>> = {
  Spam: ["Repetitive Content", "Unwanted Promotion", "Fake Engagement", "Other"],
  "Harassment or Bullying": ["Insults or Humiliation", "Targeted Harassment", "Threats", "Other"],
  "Hate or Discrimination": ["Hateful Attacks", "Dehumanizing Language", "Discriminatory Content", "Other"],
  "Violence or Dangerous Content": ["Graphic Violence", "Threats of Harm", "Encouraging Dangerous Acts", "Other"],
  "Scam or Fraud": ["Fake Offer", "Phishing", "Impersonation", "Fraudulent Fundraiser", "Other"],
  "Inappropriate Content": ["Sexual Content", "Graphic Imagery", "Other Prohibited Content", "Other"],
  "False or Misleading Information": ["False Factual Claim", "Manipulated Content", "Misleading Context", "Other"],
  "Copyright or Intellectual Property": ["Photo or Image", "Video", "Text or Article", "Artwork or Design", "Other"],
}
const reportInput = z.strictObject({
  reason: reasons,
  explanation: requiredText(500).optional(),
  subcategory: requiredText(80).optional(),
  topics: z.array(z.string().refine(isPostTopic)).min(1).max(3)
    .refine(values => new Set(values).size === values.length).optional(),
  sourceUrl: httpUrl.optional(),
  originalWorkUrl: httpUrl.optional(),
}).refine(value => (value.reason === "Other" ? !!value.explanation : true) &&
  (value.reason === "Topic Mismatch" ? !!value.topics : !value.topics) &&
  (!value.subcategory || subcategories[value.reason]?.includes(value.subcategory)) &&
  (!value.sourceUrl || value.reason === "False or Misleading Information") &&
  (!value.originalWorkUrl || value.reason === "Copyright or Intellectual Property"))
const decisionInput = z.strictObject({
  action: z.enum(["dismiss", "remove", "restore"]),
  rationale: requiredText(500),
})
const evidenceSlot = /^evidence-[1-3]$/
const reportStates = z.enum(["pending", "dismissed", "actioned"])

const reportColumns = `
  r.id, r.post_id AS postId, r.reason, r.state, r.created_at AS createdAt, r.decided_at AS decidedAt
`
const evidenceColumns = `(
  SELECT json_group_array(slot) FROM (SELECT slot FROM report_images WHERE report_id = r.id ORDER BY slot)
) AS slots`
const reportAuthorizes = (staff: boolean) => staff
  ? `EXISTS (SELECT 1 FROM social_staff WHERE member_id = ?1)`
  : `r.reporter_id = ?1`

interface ReportDetails {
  id: string; postId: string; reason: string; state: string; createdAt: number; decidedAt: number | null
  slots: string; details: string; target?: string
}

export async function submitReport(request: Request, env: Env, auth: Authentication, postId: string) {
  if (request.method !== "POST" || !uuid.safeParse(postId).success) notFound()
  const { user } = await signedIn(auth)
  await limit(env.WRITE_RATE, user.id)
  const { reason, ...details } = await readJson(request, reportInput)
  const result = await env.DB.prepare(`
    INSERT INTO post_reports(id, post_id, reporter_id, reason, details, created_at)
    SELECT ?4, c.id, ?1, ?5, ?6, ?2 FROM ${postSource}
    WHERE c.id = ?3 AND ${canInteract("?1", "?2")} AND p.owner_id <> ?1
      AND NOT EXISTS (
        SELECT 1 FROM json_each(?7) topic
        WHERE NOT EXISTS (SELECT 1 FROM feed_topics WHERE post_id = c.id AND topic_id = topic.value)
      )
    ON CONFLICT(post_id, reporter_id) DO UPDATE SET created_at = post_reports.created_at
    RETURNING id, post_id AS postId, reason, state, created_at AS createdAt
  `).bind(user.id, Date.now(), postId, crypto.randomUUID(), reason, JSON.stringify(details), JSON.stringify(details.topics ?? [])).first()
  if (!result) notFound()
  return json({ report: result }, 201)
}

async function reportList(request: Request, env: Env, viewer: string, staff: boolean) {
  const { query, size, ms, id } = readPage(request)
  const state = query.get("state") ?? (staff ? "pending" : "")
  if (state && !reportStates.safeParse(state).success)
    throw new HttpError(400, "INVALID_QUERY", "Check the report status.")
  const { results } = await env.DB.prepare(`
    SELECT ${reportColumns} FROM post_reports r
    WHERE ${reportAuthorizes(staff)} AND (?2 = '' OR r.state = ?2)
      AND (?3 IS NULL OR (r.created_at, r.id) < (?3, ?4))
    ORDER BY r.created_at DESC, r.id DESC LIMIT ?5
  `).bind(viewer, state, ms, id, size + 1).all<Omit<ReportDetails, "slots" | "details" | "target">>()
  return json({ reports: results.slice(0, size), next: nextPage(results, size) })
}

async function reportDetail(env: Env, viewer: string, id: string, staff: boolean) {
  const row = await env.DB.prepare(`
    SELECT ${reportColumns}, r.details, ${evidenceColumns}${staff ? `,
      json_object('type', c.type, 'title', c.title, 'body', c.body, 'topics', json(c.topics),
        'profileId', c.profile_id, 'moderated', json(iif(c.moderated_at IS NULL, 'false', 'true')),
        'revision', c.revision, 'updatedAt', c.updated_at) AS target` : ""}
    FROM post_reports r ${staff ? "JOIN feed_posts c ON c.id = r.post_id" : ""}
    WHERE r.id = ?2 AND ${reportAuthorizes(staff)}
  `).bind(viewer, id).first<ReportDetails>()
  if (!row) notFound()
  const { slots, details, target, ...rest } = row
  const prefix = staff ? `${apiRoot}/moderation/reports` : `${apiRoot}/reports`
  return json({ report: { ...rest, details: JSON.parse(details),
    evidence: (JSON.parse(slots) as string[]).map(slot => ({ slot, url: `${prefix}/${id}/images/${slot}` })),
    ...(target ? { target: JSON.parse(target) } : {}),
  } })
}

async function reportImage(request: Request, env: Env, viewer: string, id: string, slot: string, staff: boolean) {
  if (!evidenceSlot.test(slot)) notFound()
  if (request.method === "GET") {
    const key = await env.DB.prepare(`
      SELECT i.object_key FROM report_images i JOIN post_reports r ON r.id = i.report_id
      WHERE r.id = ?2 AND i.slot = ?3 AND ${reportAuthorizes(staff)}
    `).bind(viewer, id, slot).first<string>("object_key")
    return serveImage(env, key)
  }
  if (staff) notFound()
  await limit(env.WRITE_RATE, viewer)
  const open = "r.reporter_id = ?1 AND r.id = ?2 AND r.state = 'pending'"
  if (request.method === "DELETE") {
    const removed = await env.DB.prepare(`
      DELETE FROM report_images WHERE report_id = ?2 AND slot = ?3 AND EXISTS (SELECT 1 FROM post_reports r WHERE ${open})
      RETURNING report_id
    `).bind(viewer, id, slot).first()
    if (!removed) notFound()
    return empty()
  }
  if (request.method !== "PUT") notFound()
  const editable = env.DB.prepare(`SELECT r.id FROM post_reports r WHERE ${open}`)
  if (!await editable.bind(viewer, id).first()) notFound()
  const key = await stageImage(request, env, viewer, "report-images", "cover")
  const uploaded = await env.DB.prepare(`
    INSERT INTO report_images(report_id, slot, object_key)
    SELECT r.id, ?3, ?4 FROM post_reports r WHERE ${open} AND ${pendingImage("?4")}
    ON CONFLICT(report_id, slot) DO UPDATE SET object_key = excluded.object_key RETURNING report_id
  `).bind(viewer, id, slot, key).first()
  if (!uploaded) {
    await retireImage(env, key)
    if (!await editable.bind(viewer, id).first()) notFound()
    return unavailable()
  }
  return json({ url: `${apiRoot}/reports/${id}/images/${slot}` }, 201)
}

export async function reportRoute(request: Request, env: Env, auth: Authentication, id?: string, slot?: string) {
  const { user } = await signedIn(auth)
  if (!id && request.method === "GET") return reportList(request, env, user.id, false)
  if (!id || !uuid.safeParse(id).success) notFound()
  if (slot) return reportImage(request, env, user.id, id, slot, false)
  if (request.method === "GET") return reportDetail(env, user.id, id, false)
  return notFound()
}

export async function moderationRoute(request: Request, env: Env, auth: Authentication, id?: string, section?: string, slot?: string) {
  const { user, session } = await signedIn(auth)
  const role = await env.DB.prepare("SELECT role FROM social_staff WHERE member_id = ?").bind(user.id).first<string>("role")
  if (!role) notFound()
  if (new Date(session.createdAt).getTime() <= Date.now() - 5 * 60_000)
    throw new HttpError(403, "REAUTH_REQUIRED", "Sign in again before reviewing reports.")
  if (!id && request.method === "GET") return reportList(request, env, user.id, true)
  if (!id || !uuid.safeParse(id).success) notFound()
  if (!section && request.method === "GET") return reportDetail(env, user.id, id, true)
  if (section === "images" && slot) return reportImage(request, env, user.id, id, slot, true)
  if (section === "decisions" && request.method === "GET" && !slot) {
    const { size, ms, id: anchor } = readPage(request)
    const { results } = await env.DB.prepare(`
      SELECT d.id, d.actor_public_id AS actorPublicId, d.action, d.rationale, d.created_at AS createdAt
      FROM post_reports r JOIN social_decisions d ON d.post_id = r.post_id
      WHERE r.id = ?2 AND ${reportAuthorizes(true)} AND (?3 IS NULL OR (d.created_at, d.id) < (?3, ?4))
      ORDER BY d.created_at DESC, d.id DESC LIMIT ?5
    `).bind(user.id, id, ms, anchor, size + 1).all<{ id: string; createdAt: number }>()
    return json({ decisions: results.slice(0, size), next: nextPage(results, size) })
  }
  if (section !== "decisions" || slot || request.method !== "POST") notFound()
  await limit(env.WRITE_RATE, user.id)
  const data = await readJson(request, decisionInput)
  if (data.action !== "dismiss" && role !== "moderator")
    throw new HttpError(403, "MODERATION_ROLE_REQUIRED", "Only moderators can remove or restore a post.")
  const result = await env.DB.prepare(`
    INSERT INTO social_decisions(id, report_id, post_id, actor_public_id, action, rationale, created_at)
    SELECT ?3, r.id, c.id, actor.public_id, ?4, ?5, ?6 FROM post_reports r
    JOIN feed_posts c ON c.id = r.post_id JOIN profiles p ON p.id = c.profile_id
    JOIN social_staff s ON s.member_id = ?1 JOIN members actor ON actor.auth_id = s.member_id
    WHERE r.id = ?2 AND r.reporter_id <> ?1 AND p.owner_id <> ?1
      AND ((?4 = 'dismiss' AND r.state = 'pending') OR (s.role = 'moderator' AND (
        (?4 = 'remove' AND r.state = 'pending' AND c.moderated_at IS NULL) OR
        (?4 = 'restore' AND r.state = 'actioned' AND c.moderated_at IS NOT NULL)
      )))
    RETURNING id, action, created_at AS createdAt
  `).bind(user.id, id, crypto.randomUUID(), data.action, data.rationale, Date.now()).first()
  if (!result) throw new HttpError(409, "DECISION_NOT_APPLIED", "Refresh this report. Its state or your permissions may have changed.")
  return json({ decision: result }, 201)
}
