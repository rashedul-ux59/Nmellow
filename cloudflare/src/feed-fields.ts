import { z } from "zod"
import { postTopics, topicDisplayName, topicIdForName, topicSelectionLabels } from "../../src/nmellow/topics"
import { HttpError } from "./http"

export const uuid = z.uuidv4().refine(value => value === value.toLowerCase())
export const reactions = z.enum(["Like", "Love", "Helpful", "Insightful", "Funny"])
export const postTypes = z.enum(["Post", "Question", "Poll", "Event", "Showcase", "Help / Support", "Fundraiser", "Announcement"])
const topicNames = new Map(postTopics.map(name => [topicIdForName(name), name]))
export const isPostTopic = (id: string) => topicNames.has(id)
const topics = z.array(z.strictObject({
  id: z.string().refine(isPostTopic),
  label: z.string().max(80).optional(),
}).refine(({ id, label }) => !label || topicSelectionLabels(topicNames.get(id)!).includes(label))).min(1).max(3)
  .refine(values => new Set(values.map(value => value.id)).size === values.length)

export const httpUrl = z.string().trim().max(2048).pipe(z.url({ protocol: /^https?$/ })).refine(value => {
  const url = new URL(value)
  return !url.username && !url.password
})
export const requiredText = (max: number) => z.string().trim().min(1).max(max).refine(value => !value.includes("\0"))
const optionalBody = z.string().trim().max(4000).refine(value => !value.includes("\0")).default("")
const title = requiredText(180)
const body = requiredText(4000)
const base = z.strictObject({ audience: z.enum(["Public", "Connections", "Only me"]), topics })
const durationDays = z.union([z.literal(1), z.literal(3), z.literal(7), z.literal(14)])
const startTime = z.iso.datetime({ offset: true })
const event = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("Online"), startsAt: startTime, meetingUrl: httpUrl }),
  z.strictObject({ mode: z.literal("In person"), startsAt: startTime, location: requiredText(300) }),
])

export const postInput = z.discriminatedUnion("type", [
  base.extend({ type: z.literal("Post"), body, link: httpUrl.optional() }),
  base.extend({ type: z.literal("Question"), title, body: optionalBody }),
  base.extend({
    type: z.literal("Poll"), title, durationDays, multiple: z.boolean(),
    options: z.array(requiredText(100)).min(2).max(6)
      .refine(options => new Set(options.map(option => option.toLowerCase())).size === options.length),
  }),
  base.extend({ type: z.literal("Event"), title, body: optionalBody, event }),
  base.extend({ type: z.literal("Showcase"), title, body: optionalBody, tools: requiredText(300).optional(), projectUrl: httpUrl.optional() }),
  base.extend({
    type: z.literal("Help / Support"), title, body,
    category: z.enum(["Advice", "Technical help", "Resources", "Community support"]),
  }),
  base.extend({
    type: z.literal("Fundraiser"), audience: z.literal("Only me"), title, body,
    beneficiary: requiredText(200), targetCents: z.int().min(1).max(1_000_000_000).optional(),
    showTarget: z.boolean(), showRaised: z.boolean(), endsOn: z.iso.date().optional(),
  }),
  base.extend({
    type: z.literal("Announcement"), title, body, expiresAt: startTime.optional(),
    category: z.enum(["Community update", "Milestone", "Opportunity", "Important notice"]),
  }),
])

export function storedPost(input: z.output<typeof postInput>, now: number, createdAt = now) {
  const { type, audience, topics: rawTopics, ...rest } = input
  const title = "title" in rest ? rest.title : ""
  const body = "body" in rest ? rest.body : ""
  const details: Record<string, unknown> = { ...rest }
  delete details.title
  delete details.body
  const topics = rawTopics.map(({ id, label }) => ({ id, label: label || topicDisplayName(topicNames.get(id)!) }))
  let endsAt: number | null = null
  if (input.type === "Poll") endsAt = createdAt + input.durationDays * 86_400_000
  if (input.type === "Event") endsAt = Date.parse(input.event.startsAt)
  if (input.type === "Announcement" && input.expiresAt) endsAt = Date.parse(input.expiresAt)
  if (input.type === "Fundraiser") {
    const endsOn = input.endsOn
    if (endsOn && endsOn <= new Date(now).toISOString().slice(0, 10))
      throw new HttpError(400, "INVALID_DATE", "Choose a future fundraiser end date.")
    if (input.showTarget && !input.targetCents)
      throw new HttpError(400, "INVALID_INPUT", "Set a target before choosing to show it.")
  }
  if ((input.type === "Event" || input.type === "Announcement") &&
      endsAt !== null && (!Number.isFinite(endsAt) || endsAt <= now))
    throw new HttpError(400, "INVALID_DATE", "Choose a future date and time.")
  return {
    type, audience, title, body, topics: JSON.stringify(topics), details: JSON.stringify(details), endsAt,
    state: type === "Fundraiser" ? "draft" : "published",
  }
}

export function readPage(request: Request, defaultSize = 20, maximumSize = 30) {
  const query = new URL(request.url).searchParams
  const raw = query.get("limit") ?? String(defaultSize)
  const size = Number(raw)
  const before = query.get("before") ?? ""
  const [time, id, ...extra] = before.split(".")
  const ms = before ? Number(time) : null
  if (!/^\d{1,2}$/.test(raw) || size < 1 || size > maximumSize ||
      (before && (extra.length > 0 || !/^\d{1,15}$/.test(time) || !uuid.safeParse(id).success)))
    throw new HttpError(400, "INVALID_QUERY", "Check the pagination parameters.")
  return { query, size, ms, id: before ? id : null }
}

export function nextPage<T extends { createdAt: number; id: string }>(rows: T[], size: number) {
  return rows.length > size ? `${rows[size - 1].createdAt}.${rows[size - 1].id}` : null
}
