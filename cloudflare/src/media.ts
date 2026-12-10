import type { Authentication } from "./auth"
import { apiRoot, clientIp, empty, HttpError, json, limit, notFound, readBytes, unavailable, type Env } from "./http"
import { ownedProfile, profileMember, readableProfile } from "./profiles"

type Slot = "photo" | "cover"
const maxBytes = 5 * 1024 * 1024
const formats = new Set(["image/jpeg", "image/png", "image/webp"])

function invalidImage(): never {
  throw new HttpError(415, "INVALID_IMAGE", "Upload a valid JPEG, PNG, or WebP image.")
}

function bytesMatch(bytes: Uint8Array, expected: number[], offset = 0) {
  return expected.every((byte, index) => bytes[offset + index] === byte)
}

function checkSignature(type: string, bytes: Uint8Array) {
  const valid = type === "image/jpeg" ? bytesMatch(bytes, [0xff, 0xd8, 0xff])
    : type === "image/png" ? bytesMatch(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      : bytesMatch(bytes, [0x52, 0x49, 0x46, 0x46]) && bytesMatch(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  if (!valid) invalidImage()
}

async function reencode(env: Env, type: string, input: Uint8Array<ArrayBuffer>, slot: Slot) {
  checkSignature(type, input)
  try {
    const blob = new Blob([input])
    const info = await env.IMAGES.info(blob.stream())
    if (info.format !== type || !("width" in info)) return invalidImage()
    if (info.width < 1 || info.height < 1 || Math.max(info.width, info.height) > 8192 || info.width * info.height > 20_000_000)
      throw new HttpError(413, "IMAGE_DIMENSIONS", "Use an image no wider or taller than 8192 pixels and no larger than 20 megapixels.")
    const result = await env.IMAGES.input(blob.stream())
      .transform({ fit: "scale-down", width: slot === "photo" ? 1024 : 2400, height: slot === "photo" ? 1024 : 1200 })
      .output({ format: "image/webp", quality: 85, anim: false })
    if (result.contentType() !== "image/webp") return unavailable()
    // R2 requires a known length; the Images binding returns a generic stream.
    return await readBytes(result.response(), maxBytes)
  } catch (error) {
    if (error instanceof HttpError) throw error
    if ((error as ImagesError | null)?.code === 9412) return invalidImage()
    return unavailable()
  }
}

export const pendingImage = (key: string) => `
  EXISTS (SELECT 1 FROM media_cleanup WHERE object_key = ${key} AND not_before > unixepoch() * 1000)
`

export async function stageImage(request: Request, env: Env, owner: string, prefix: string, size: Slot) {
  await limit(env.UPLOAD_RATE, owner)
  await limit(env.UPLOAD_RATE, `ip:${clientIp(request)}`)
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()
  if (!type || !formats.has(type)) return invalidImage()
  const output = await reencode(env, type, await readBytes(request, maxBytes), size)
  const key = `${prefix}/${crypto.randomUUID()}.webp`
  await env.DB.prepare("INSERT INTO media_cleanup (object_key, not_before) VALUES (?, unixepoch() * 1000 + 3600000)")
    .bind(key).run()
  await env.MEDIA.put(key, output, { httpMetadata: { contentType: "image/webp" } })
  return key
}

export async function retireImage(env: Env, key: string) {
  // An upload may finish after cleanup has already processed its lease.
  await env.DB.prepare(`
    INSERT INTO media_cleanup (object_key, not_before) VALUES (?, unixepoch() * 1000)
    ON CONFLICT(object_key) DO UPDATE SET not_before = excluded.not_before
  `).bind(key).run()
}

export async function serveImage(env: Env, key: string | null) {
  if (!key) notFound()
  const item = await env.MEDIA.get(key)
  if (!item) unavailable()
  return new Response(item.body, { headers: { "Content-Type": "image/webp" } })
}

export async function mediaRoute(request: Request, env: Env, context: Authentication, id: string, slot: Slot) {
  if (request.method === "GET") {
    const viewer = (await context.session())?.user.id ?? null
    const key = await env.DB.prepare(`
      SELECT i.object_key FROM profile_images i JOIN profiles p ON p.id = i.profile_id
      WHERE i.profile_id = ?2 AND i.slot = ?3 AND ${readableProfile("?1")}
    `).bind(viewer, id, slot).first<string>("object_key")
    return serveImage(env, key)
  }

  const member = await profileMember(request, env, context)
  await ownedProfile(env, member, id)
  if (request.method === "DELETE") {
    await limit(env.UPLOAD_RATE, member)
    await limit(env.UPLOAD_RATE, `ip:${clientIp(request)}`)
    await env.DB.prepare(`
      DELETE FROM profile_images WHERE profile_id = ?1 AND slot = ?2
        AND EXISTS (SELECT 1 FROM profiles WHERE id = ?1 AND owner_id = ?3)
    `).bind(id, slot, member).run()
    return empty()
  }
  if (request.method !== "PUT") return notFound()

  const key = await stageImage(request, env, member, "profile-images", slot)
  const promoted = await env.DB.prepare(`
    INSERT INTO profile_images (profile_id, slot, object_key)
    SELECT id, ?2, ?3 FROM profiles WHERE id = ?1 AND owner_id = ?4
      AND ${pendingImage("?3")}
    ON CONFLICT (profile_id, slot) DO UPDATE SET object_key = excluded.object_key
    RETURNING profile_id
  `).bind(id, slot, key, member).first()
  if (!promoted) {
    await retireImage(env, key)
    await ownedProfile(env, member, id)
    return unavailable()
  }
  return json({ url: `${apiRoot}/profiles/${id}/images/${slot}` }, 201)
}

export async function cleanup(env: Env) {
  const now = Date.now()
  const iso = new Date(now).toISOString()
  await env.DB.batch([
    env.DB.prepare("DELETE FROM auth_budget WHERE budget_key IN (SELECT budget_key FROM auth_budget WHERE expires_at <= ? LIMIT 1000)").bind(now),
    env.DB.prepare('DELETE FROM "verification" WHERE id IN (SELECT id FROM "verification" WHERE "expiresAt" <= ? LIMIT 1000)').bind(iso),
    env.DB.prepare('DELETE FROM "session" WHERE id IN (SELECT id FROM "session" WHERE "expiresAt" <= ? LIMIT 1000)').bind(iso),
  ])
  const { results } = await env.DB.prepare(`
    SELECT object_key, not_before FROM media_cleanup
    WHERE not_before <= unixepoch() * 1000 ORDER BY not_before LIMIT 100
  `).all<{ object_key: string; not_before: number }>()
  if (!results.length) return
  await env.MEDIA.delete(results.map(row => row.object_key))
  await env.DB.batch(results.map(row =>
    env.DB.prepare("DELETE FROM media_cleanup WHERE object_key = ? AND not_before = ?").bind(row.object_key, row.not_before)))
}
