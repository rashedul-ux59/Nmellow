import { z } from "zod"
import type { MemberStream } from "./member-stream"

export const apiRoot = "/api/social/v1"

export interface Env {
  DB: D1Database
  MEDIA: R2Bucket
  IMAGES: ImagesBinding
  AUTH_RATE: RateLimit
  WRITE_RATE: RateLimit
  UPLOAD_RATE: RateLimit
  LIVE_RATE: RateLimit
  MEMBER_STREAM: DurableObjectNamespace<MemberStream>
  APP_ORIGIN: string
  EMAIL_FROM: string
  STAGING_TURNSTILE_SITE_KEY?: string
  BETTER_AUTH_SECRET: string
  TURNSTILE_SECRET_KEY: string
  RESEND_API_KEY: string
}

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

export function json(value: unknown, status = 200) {
  return Response.json(value, { status })
}

export function empty() {
  return new Response(null, { status: 204 })
}

export function notFound(): never {
  throw new HttpError(404, "NOT_FOUND", "The requested resource could not be found.")
}

export function rateLimited(): never {
  throw new HttpError(429, "RATE_LIMITED", "Too many requests. Try again in a few minutes.")
}

export function unavailable(): never {
  throw new HttpError(503, "SERVICE_UNAVAILABLE", "The service is temporarily unavailable.")
}

export async function limit(binding: RateLimit, key: string) {
  if (!(await binding.limit({ key })).success) rateLimited()
}

export function clientIp(request: Request) {
  // Only the IP set by Cloudflare at ingress—not a caller-supplied forwarded chain.
  return request.headers.get("CF-Connecting-IP") || "unknown"
}

export async function readBytes(source: Pick<Request, "headers" | "body">, cap: number) {
  if (Number(source.headers.get("Content-Length")) > cap)
    throw new HttpError(413, "BODY_TOO_LARGE", "The request is too large.")
  if (!source.body) throw new HttpError(400, "BODY_REQUIRED", "Send a request body.")
  const reader = source.body.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > cap) {
      await reader.cancel().catch(() => {})
      throw new HttpError(413, "BODY_TOO_LARGE", "The request is too large.")
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw new HttpError(415, "JSON_REQUIRED", "Send application/json.")
  const bytes = await readBytes(request, 16 * 1024)
  let input: unknown
  try { input = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes)) }
  catch { throw new HttpError(400, "INVALID_JSON", "Send valid JSON.") }
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0]
    throw new HttpError(400, "INVALID_INPUT", typeof field === "string" && /^[a-zA-Z]+$/.test(field)
      ? `Check the ${field} field.`
      : "Check the submitted fields.")
  }
  return parsed.data
}

export function checkOrigin(request: Request, env: Env) {
  if (new URL(request.url).origin !== env.APP_ORIGIN) notFound()
  if (!["GET", "HEAD"].includes(request.method) && request.headers.get("Origin") !== env.APP_ORIGIN)
    throw new HttpError(403, "INVALID_ORIGIN", "This request must come from nmellow.")
}

export function withPrivateHeaders(response: Response) {
  response.headers.set("Cache-Control", "private, no-store")
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("Referrer-Policy", "no-referrer")
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin")
  return response
}
