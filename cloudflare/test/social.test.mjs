import assert from "node:assert/strict"
import { randomBytes, randomUUID } from "node:crypto"
import { once } from "node:events"
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, before, test } from "node:test"
import { setTimeout as delay } from "node:timers/promises"
import sharp from "sharp"
import { fileURLToPath } from "node:url"
import { convertV4MiniflareOptions, Log, LogLevel, Miniflare, Response } from "miniflare"
import { unstable_splitSqlQuery } from "wrangler"
import { createSocialAccountClient, isSocialStagingEntry } from "../../src/nmellow/social/accountClient.ts"
import { createSocialProfileClient } from "../../src/nmellow/social/profileClient.ts"
import { createPeopleClient } from "../../src/nmellow/social/peopleClient.ts"
import { freshChallenge } from "../../src/nmellow/social/turnstile.ts"

const origin = "https://staging.nmellow.example"
const root = "/api/social/v1"
const strongPassword = "a much stronger password"
const newPassword = "a different strong password"
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWNIqk3DihiGlgQAvplRQaecLSYAAAAASUVORK5CYII=", "base64")
const IP = "192.0.2.3"
const mail = new Map()
const challenges = new Set()
let state, runtime, options, db, bucket
let nextIp = 10

async function provider(request) {
  const url = new URL(request.url)
  if (url.href === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
    const form = new URLSearchParams(await request.text())
    assert.equal(form.get("secret"), "test-turnstile")
    assert.match(form.get("remoteip"), /^192\.0\.2\.\d+$/)
    const token = form.get("response")
    const [action, outcome] = token.split(":")
    if (outcome === "unavailable") return new Response(null, { status: 502 })
    if (outcome === "redirect") return new Response(null, { status: 302, headers: { Location: "https://unexpected.example/" } })
    if (outcome === "rejected" || challenges.has(token))
      return Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] })
    challenges.add(token)
    return Response.json({ success: true, action, hostname: outcome === "wrong-host" ? "another.example" : new URL(origin).hostname })
  }
  if (url.href === "https://api.resend.com/emails") {
    assert.equal(request.headers.get("authorization"), "Bearer test-resend")
    const { from, to: [email], subject, text } = await request.json()
    assert.equal(from, "nmellow test <accounts@nmellow.example>")
    if (email === "provider-error@nmellow.example") return new Response(null, { status: 503 })
    const purpose = subject.includes("recovery") ? "recovery" : "email"
    const code = text.match(/\b\d{6}\b/)?.[0]
    assert.ok(code, "the message must include an OTP")
    mail.set(`${purpose}:${email}`, code)
    return Response.json({ id: randomUUID() })
  }
  throw new Error("Unexpected outbound request in integration test")
}

async function startRuntime(overrides = {}) {
  runtime = new Miniflare(convertV4MiniflareOptions({ ...options, ...overrides }))
  db = await runtime.getD1Database("DB")
  bucket = await runtime.getR2Bucket("MEDIA")
}

before(async () => {
  state = await mkdtemp(join(tmpdir(), "nmellow-social-"))
  options = {
    name: "social-test",
    scriptPath: fileURLToPath(new URL("../dist/index.js", import.meta.url)),
    modules: true,
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    bindings: {
      APP_ORIGIN: origin,
      BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
      EMAIL_FROM: "nmellow test <accounts@nmellow.example>",
      STAGING_TURNSTILE_SITE_KEY: "staging-public-widget-key",
      TURNSTILE_SECRET_KEY: "test-turnstile",
      RESEND_API_KEY: "test-resend",
    },
    d1Databases: { DB: "nmellow-test" },
    r2Buckets: { MEDIA: "private-test" },
    durableObjects: { MEMBER_STREAM: { className: "MemberStream", useSQLite: true } },
    resourcePersistencePath: state,
    images: { binding: "IMAGES" },
    ratelimits: {
      AUTH_RATE: { namespace_id: "1001", simple: { limit: 20, period: 60 } },
      WRITE_RATE: { namespace_id: "1002", simple: { limit: 30, period: 60 } },
      UPLOAD_RATE: { namespace_id: "1003", simple: { limit: 6, period: 60 } },
      LIVE_RATE: { namespace_id: "1004", simple: { limit: 12, period: 60 } },
    },
    outboundService: async request => {
      try { return await provider(request) }
      catch (error) { console.error("Test provider request failed:", error.message); throw error }
    },
    log: new Log(LogLevel.ERROR),
  }
  await startRuntime()
  const directory = new URL("../migrations/", import.meta.url)
  const migrations = (await readdir(directory)).filter(name => name.endsWith(".sql")).sort()
  assert.ok(migrations.length)
  for (const name of migrations) {
    const sql = await readFile(new URL(name, directory), "utf8")
    await db.batch(unstable_splitSqlQuery(sql).map(statement => db.prepare(statement)))
  }
})

after(async () => {
  await runtime?.dispose()
  if (state) await rm(state, { recursive: true, force: true })
})

function challenge(action, outcome = "ok") {
  return `${action}:${outcome}:${randomUUID()}`
}

function call(path, { method = "GET", cookie, json, body, headers, ip = IP, requestOrigin = origin, host = origin } = {}) {
  return runtime.dispatchFetch(`${host}${root}${path}`, {
    method,
    headers: {
      ...(requestOrigin ? { Origin: requestOrigin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      "CF-Connecting-IP": ip,
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : body,
  })
}

async function expect(response, status, errorCode) {
  assert.equal(response.headers.get("cache-control"), "private, no-store")
  const body = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null
  assert.equal(response.status, status, JSON.stringify(body))
  if (errorCode) assert.equal(body?.error?.code, errorCode)
  return body
}

function sessionCookie(response) {
  const cookie = response.headers.getSetCookie().find(value => value.startsWith("__Secure-nmellow-social.session_token="))
  assert.ok(cookie, "a session cookie must be returned")
  assert.match(cookie, /; Secure/i)
  assert.match(cookie, /; HttpOnly/i)
  assert.match(cookie, /; SameSite=Strict/i)
  assert.match(cookie, /; Path=\/api\/social\/v1(?:;|$)/i)
  return cookie.split(";")[0]
}

function begin(email, purpose, ip, token = challenge(`${purpose}_start`)) {
  return call(`/auth/${purpose}/start`, { method: "POST", ip, json: { email, challenge: token } })
}

function complete(email, otp, ip) {
  return call("/auth/email/complete", {
    method: "POST", ip, json: { email, code: otp, name: "Test Member", challenge: challenge("email_complete") },
  })
}

function reset(email, otp, ip) {
  return call("/auth/recovery/complete", {
    method: "POST", ip, json: { email, code: otp, password: newPassword, challenge: challenge("recovery_complete") },
  })
}

async function session(cookie) {
  return (await expect(await call("/auth/session", { cookie }), 200)).account
}

async function credential(path, cookie, password = strongPassword, ip = IP) {
  return call(`/auth/${path}`, { method: "POST", cookie, ip, json: { password } })
}

async function login(email, password, ip = IP) {
  return call("/auth/login", {
    method: "POST", ip, json: { email, password, remember: true, challenge: challenge("password_login") },
  })
}

async function register(localPart, ip = `192.0.2.${nextIp++}`) {
  const email = `${localPart}@nmellow.example`
  await expect(await begin(email, "email", ip), 202)
  const response = await complete(email, mail.get(`email:${email}`), ip)
  await expect(response, 204)
  const cookie = sessionCookie(response)
  const account = await session(cookie)
  return { email, ip, cookie, ...account }
}

async function addProfile(user, fields) {
  return (await expect(await call("/profiles", {
    method: "POST", cookie: user.cookie, json: { displayName: "Shared Name", ...fields },
  }), 201)).profile
}

async function count(table) {
  return db.prepare(`SELECT count(*) AS total FROM "${table}"`).first("total")
}

async function deleteAccount(user, password = strongPassword) {
  return call("/auth/account", {
    method: "DELETE", cookie: user.cookie, ip: user.ip, json: { password, confirm: "DELETE" },
  })
}

function as(user, path, options = {}) {
  return call(path, { cookie: user.cookie, ip: user.ip, ...options })
}

const technology = [{ id: "topic_technology" }]
const textPost = (body, audience = "Public") => ({ type: "Post", body, topics: technology, audience })

async function publish(user, profile, content) {
  return (await expect(await as(user, "/posts", { method: "POST", json: { profileId: profile.id, content } }), 201)).post
}

async function feed(user, query = "") {
  return expect(await (user ? as(user, `/posts${query}`) : call(`/posts${query}`)), 200)
}

test("registration verifies ownership before issuing an ID; origin, provider and runtime limits fail closed", async () => {
  assert.deepEqual(await session(), null)
  assert.equal(await count("members"), 0)
  const email = "first@nmellow.example"
  await expect(await call("/auth/email/start", { method: "POST", requestOrigin: null }), 403, "INVALID_ORIGIN")
  await expect(await call("/auth/email/start", { method: "POST", host: "https://another.example" }), 404, "NOT_FOUND")
  await expect(await call("/_internal-auth/sign-up/email", { method: "POST", json: { email } }), 404, "NOT_FOUND")
  await expect(await begin(email, "email", IP, challenge("recovery_start")), 403, "CHALLENGE_FAILED")
  await expect(await begin(email, "email", IP, challenge("email_start", "wrong-host")), 403, "CHALLENGE_FAILED")
  await expect(await begin(email, "email", IP, challenge("email_start", "rejected")), 403, "CHALLENGE_FAILED")
  await expect(await begin(email, "email", IP, challenge("email_start", "unavailable")), 503, "SERVICE_UNAVAILABLE")
  await expect(await begin(email, "email", IP, challenge("email_start", "redirect")), 503, "SERVICE_UNAVAILABLE")
  await expect(await begin("provider-error@nmellow.example", "email", IP), 503, "SERVICE_UNAVAILABLE")
  assert.equal(mail.has(`email:${email}`), false)

  const token = challenge("email_start")
  await expect(await begin("FIRST@nmellow.example", "email", IP, token), 202)
  await expect(await begin(email, "email", IP, token), 403, "CHALLENGE_FAILED")
  await expect(await begin(email, "email", "192.0.2.9"), 429, "RATE_LIMITED")
  assert.equal(await count("members"), 0)
  const otp = mail.get(`email:${email}`)
  const stored = await db.prepare("SELECT value FROM verification WHERE identifier = ?").bind(`sign-in-otp-${email}`).first("value")
  assert.notEqual(stored, `${otp}:0`)
  assert.ok(stored.length > otp.length + 2)
  const wrong = otp === "000000" ? "111111" : "000000"
  await expect(await complete(email, wrong, IP), 400, "INVALID_CODE")
  assert.equal(await count("members"), 0)
  const response = await complete("FIRST@nmellow.example", otp, IP)
  await expect(response, 204)
  const cookie = sessionCookie(response)
  assert.deepEqual(await session(cookie), { publicId: "NM-000001", email, name: "Test Member", hasPassword: false })
  await expect(await complete(email, otp, IP), 400, "INVALID_CODE")
  await expect(await login("NM-000001", strongPassword), 400, "INVALID_INPUT")
  await expect(await credential("password", cookie), 204)
  assert.equal((await session(cookie)).hasPassword, true)
  await expect(await credential("password", cookie), 409, "PASSWORD_NOT_SET")
  await expect(await login(email, "incorrect"), 401, "INVALID_CREDENTIALS")
  const loggedIn = await login("FIRST@nmellow.example", strongPassword)
  await expect(loggedIn, 204)
  const remembered = sessionCookie(loggedIn)
  assert.match(loggedIn.headers.getSetCookie().join(" "), /Max-Age=\d+/i)
  await expect(await call("/auth/logout", { method: "POST", cookie }), 204)
  assert.equal(await session(cookie), null)
  assert.equal((await session(remembered)).publicId, "NM-000001")
})

test("OTP expiration, recovery, and reauthenticated deletion revoke sessions; recovery does not create accounts", async () => {
  const user = await register("recovery")
  await expect(await credential("password", user.cookie, strongPassword, user.ip), 204)
  const second = await login(user.email, strongPassword, user.ip)
  await expect(second, 204)
  const otherCookie = sessionCookie(second)
  const unknown = "unknown@nmellow.example"
  await expect(await begin(unknown, "recovery", user.ip), 202)
  const before = await count("members")
  await expect(await reset(unknown, mail.get(`recovery:${unknown}`), user.ip), 400, "INVALID_CODE")
  assert.equal(await count("members"), before)

  // Move the test clock for persisted cooldowns and a verification row only.
  await db.prepare("UPDATE auth_budget SET expires_at = 0").run()
  await expect(await begin(user.email, "recovery", user.ip), 202)
  const recoveryCode = mail.get(`recovery:${user.email}`)
  await expect(await complete(user.email, recoveryCode, user.ip), 400, "INVALID_CODE")
  await expect(await reset(user.email, recoveryCode, user.ip), 204)
  await expect(await reset(user.email, recoveryCode, user.ip), 400, "INVALID_CODE")
  assert.equal(await session(user.cookie), null)
  assert.equal(await session(otherCookie), null)
  await expect(await login(user.email, strongPassword, user.ip), 401, "INVALID_CREDENTIALS")
  const reauthenticated = await login(user.email, newPassword, user.ip)
  await expect(reauthenticated, 204)
  user.cookie = sessionCookie(reauthenticated)
  assert.equal((await session(user.cookie)).publicId, user.publicId)
  await expect(await deleteAccount(user, strongPassword), 403, "REAUTH_REQUIRED")

  const expiredEmail = "expired@nmellow.example"
  await expect(await begin(expiredEmail, "email", user.ip), 202)
  await db.prepare("UPDATE verification SET expiresAt = ? WHERE identifier = ?")
    .bind("2000-01-01T00:00:00.000Z", `sign-in-otp-${expiredEmail}`).run()
  await expect(await complete(expiredEmail, mail.get(`email:${expiredEmail}`), user.ip), 400, "INVALID_CODE")

  await db.prepare("UPDATE auth_budget SET expires_at = 0").run()
  await expect(await begin(user.email, "email", user.ip), 202)
  const outstandingCode = mail.get(`email:${user.email}`)
  await expect(await deleteAccount(user, newPassword), 204)
  assert.equal(await session(user.cookie), null)
  await expect(await complete(user.email, outstandingCode, user.ip), 400, "INVALID_CODE")
  assert.equal(await count("members"), before - 1)
})

test("the D1 allocator is atomic under parallel registration and crosses six digits without recycling a deleted ID", async () => {
  await db.prepare("UPDATE sqlite_sequence SET seq = 999998 WHERE name = 'members'").run()
  await assert.rejects(db.prepare(`
    INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt)
    VALUES ('unverified', 'Unused', 'unverified@nmellow.example', 0, '0', '0')
  `).run(), /Email ownership must be verified/)
  const attempts = 6
  const users = await Promise.all(Array.from({ length: attempts }, (_, index) => register(`parallel-${index}`)))
  assert.deepEqual(users.map(user => user.publicId).sort((left, right) => Number(left.slice(3)) - Number(right.slice(3))),
    ["NM-999999", "NM-1000000", "NM-1000001", "NM-1000002", "NM-1000003", "NM-1000004"])
  const latest = users.find(user => user.publicId === "NM-1000004")
  await assert.rejects(db.prepare("UPDATE members SET serial = 1 WHERE public_id = ?").bind(latest.publicId).run(), /immutable/)
  await expect(await credential("password", latest.cookie, strongPassword, latest.ip), 204)
  await expect(await deleteAccount(latest), 204)
  assert.equal((await register("after-delete")).publicId, "NM-1000005")

  const email = "one-use@nmellow.example"
  const ip = "192.0.2.220"
  await expect(await begin(email, "email", ip), 202)
  const before = await count("members")
  const otp = mail.get(`email:${email}`)
  const results = await Promise.all([complete(email, otp, ip), complete(email, otp, ip)])
  assert.deepEqual(results.map(response => response.status).sort(), [204, 400])
  assert.equal(await count("members"), before + 1)
})

test("active sessions expose only owned metadata; individual, other and all-session revocation use D1", async () => {
  const user = await register("sessions-owner")
  const outsider = await register("sessions-outsider")
  await expect(await credential("password", user.cookie, strongPassword, user.ip), 204)
  async function newDevice() {
    const response = await login(user.email, strongPassword, user.ip)
    await expect(response, 204)
    return sessionCookie(response)
  }
  const other = await newDevice()
  const expired = await newDevice()
  const list = async (member, cookie = member.cookie) =>
    (await expect(await as(member, "/auth/sessions", { cookie }), 200)).sessions
  const revoke = (id = "", options = {}) =>
    as(user, `/auth/sessions${id ? `/${id}` : ""}`, { method: "DELETE", ...options })

  const [expiredSession] = await list(user, expired)
  await db.prepare('UPDATE "session" SET expiresAt = ? WHERE id = ?')
    .bind("2000-01-01T00:00:00.000Z", expiredSession.id).run()
  const [outsiderSession] = await list(outsider)
  const [current, second, ...rest] = await list(user)
  assert.deepEqual(rest, [])
  for (const item of [current, second]) {
    assert.deepEqual(Object.keys(item).sort(), ["createdAt", "current", "expiresAt", "id", "userAgent"])
    assert.ok(Number.isFinite(Date.parse(item.createdAt)) && Date.parse(item.expiresAt) > Date.now())
    assert.ok(![expiredSession.id, outsiderSession.id].includes(item.id))
  }
  assert.equal(current.current, true)
  assert.equal(second.current, false)
  assert.equal((await list(user, other))[0].id, second.id)
  assert.equal(await session(`__Secure-nmellow-social.session_token=${current.id}`), null)
  await expect(await call("/auth/sessions"), 401, "SIGN_IN_REQUIRED")
  await expect(await revoke(second.id, { requestOrigin: "https://another.example" }), 403, "INVALID_ORIGIN")
  await expect(await revoke(outsiderSession.id), 404, "NOT_FOUND")
  await expect(await revoke(expiredSession.id), 404, "NOT_FOUND")

  await db.prepare('UPDATE "session" SET createdAt = ? WHERE id = ?')
    .bind(new Date(Date.now() - 6 * 60_000).toISOString(), current.id).run()
  await expect(await as(user, "/auth/sessions"), 403, "REAUTH_REQUIRED")
  await expect(await revoke(second.id), 403, "REAUTH_REQUIRED")
  await expect(await revoke("others"), 403, "REAUTH_REQUIRED")
  await expect(await revoke(), 403, "REAUTH_REQUIRED")
  assert.ok(await session(other))
  const recent = await newDevice()
  await expect(await revoke(second.id, { cookie: recent }), 204)
  assert.equal(await session(other), null)
  await expect(await as(user, "/auth/sessions", { cookie: other }), 401, "SIGN_IN_REQUIRED")
  await expect(await revoke(second.id, { cookie: recent }), 404, "NOT_FOUND")

  const another = await newDevice()
  await expect(await revoke("others", { cookie: recent }), 204)
  assert.equal(await session(another), null)
  assert.equal(await session(user.cookie), null)
  const [only] = await list(user, recent)
  assert.equal(only.current, true)
  assert.equal((await list(user, recent)).length, 1)
  const revokedCurrent = await revoke(only.id, { cookie: recent })
  await expect(revokedCurrent, 204)
  assert.match(revokedCurrent.headers.getSetCookie().join(" "), /session_token=;[^,]*Max-Age=0/i)
  assert.equal(await session(recent), null)

  const allFirst = await newDevice()
  const allSecond = await newDevice()
  const revokedAll = await revoke("", { cookie: allFirst })
  await expect(revokedAll, 204)
  assert.match(revokedAll.headers.getSetCookie().join(" "), /session_token=;[^,]*Max-Age=0/i)
  assert.equal(await session(allFirst), null)
  assert.equal(await session(allSecond), null)
  assert.equal((await session(outsider.cookie)).publicId, outsider.publicId)
})

test("changing a password checks the current credential and rotates the only surviving session", async () => {
  const user = await register("password-change")
  const outsider = await register("password-outsider")
  const change = (currentPassword, options = {}, extra = {}) =>
    as(user, "/auth/password", { method: "PATCH", json: { currentPassword, newPassword, ...extra }, ...options })
  await expect(await change(strongPassword, { cookie: "" }), 401, "SIGN_IN_REQUIRED")
  await expect(await change(strongPassword), 403, "REAUTH_REQUIRED") // A verified email is not a current password.
  await expect(await credential("password", user.cookie, strongPassword, user.ip), 204)
  const response = await login(user.email, strongPassword, user.ip)
  await expect(response, 204)
  const other = sessionCookie(response)
  await expect(await change(strongPassword, {}, { newPassword: strongPassword }), 400, "INVALID_INPUT")
  await expect(await change(strongPassword, {}, { revokeOtherSessions: false }), 400, "INVALID_INPUT")
  await expect(await change(strongPassword, { requestOrigin: null }), 403, "INVALID_ORIGIN")
  await expect(await change("wrong"), 403, "REAUTH_REQUIRED")
  assert.ok(await session(user.cookie))
  assert.ok(await session(other))

  // Password proof, not the age of the calling session, authorizes this change.
  await db.prepare(`UPDATE "session" SET createdAt = ? WHERE userId = (SELECT id FROM "user" WHERE email = ?)`)
    .bind(new Date(Date.now() - 6 * 60_000).toISOString(), user.email).run()
  const changed = await change(strongPassword)
  await expect(changed, 204)
  assert.equal(await changed.text(), "")
  const rotated = sessionCookie(changed)
  assert.notEqual(rotated, user.cookie)
  assert.equal(await session(user.cookie), null)
  assert.equal(await session(other), null)
  assert.equal((await session(rotated)).publicId, user.publicId)
  const sessions = (await expect(await as(user, "/auth/sessions", { cookie: rotated }), 200)).sessions
  assert.equal(sessions.length, 1)
  assert.equal(sessions[0].current, true)
  assert.equal((await session(outsider.cookie)).publicId, outsider.publicId)
  await expect(await login(user.email, strongPassword, user.ip), 401, "INVALID_CREDENTIALS")
  await expect(await login(user.email, newPassword, user.ip), 204)
})

test("the staging account client works against the Worker without a demo, admin, or cross-origin session", async () => {
  assert.equal(isSocialStagingEntry(new URL(origin)), false)
  assert.equal(isSocialStagingEntry(new URL(`${origin}/?social=staging`)), true)
  assert.equal(isSocialStagingEntry(new URL(`${origin}/communities?social=staging`)), false)
  assert.equal(isSocialStagingEntry(new URL(`${origin}/?social=staging&social=demo`)), false)
  await expect(await call("/auth/staging", { host: "https://another.example" }), 404, "NOT_FOUND")
  const email = "staging-browser@nmellow.example"
  const siteKey = "staging-public-widget-key"
  const browser = () => {
    const ip = `192.0.2.${nextIp++}`
    const cookies = new Map([["payload-token", "test-no-worker-authority"], ["app-session", "test-legacy-cookie"]])
    const client = createSocialAccountClient(async (url, init) => {
      assert.match(url, /^\/api\/social\/v1\/auth\/[a-zA-Z0-9/_-]+$/)
      assert.equal(init.credentials, "same-origin")
      assert.equal(init.mode, "same-origin")
      assert.equal(init.redirect, "error")
      assert.equal(init.cache, "no-store")
      assert.equal(init.referrerPolicy, "same-origin")
      const response = await call(url.slice(root.length), {
        method: init.method, ip, body: init.body, headers: init.headers,
        cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      })
      for (const entry of response.headers.getSetCookie()) {
        const pair = entry.split(";")[0]
        const separator = pair.indexOf("=")
        const name = pair.slice(0, separator)
        assert.match(name, /^__Secure-nmellow-social\./)
        if (/Max-Age=0\b/i.test(entry)) cookies.delete(name)
        else cookies.set(name, pair.slice(separator + 1))
      }
      assert.equal(cookies.get("payload-token"), "test-no-worker-authority")
      assert.equal(cookies.get("app-session"), "test-legacy-cookie")
      return response
    })
    return { client, ip }
  }
  const first = browser()
  const second = browser()
  assert.deepEqual(await first.client.staging(), { account: null, siteKey })
  await assert.rejects(first.client.signIn({
    email, password: strongPassword, remember: false, challenge: challenge("email_start"),
  }), { code: "CHALLENGE_FAILED" })
  await first.client.startCode("email", email, challenge("email_start"))
  const code = mail.get(`email:${email}`)
  const account = await first.client.verifyEmail({ email, name: "Staging browser fixture", code, challenge: challenge("email_complete") })
  assert.match(account.publicId, /^NM-\d{6,}$/)
  assert.equal(account.email, email)
  assert.equal(account.hasPassword, false)
  assert.deepEqual(await first.client.staging(), { account, siteKey })
  await first.client.setPassword(strongPassword)
  assert.equal((await first.client.getAccount()).hasPassword, true)
  const signIn = client => client.signIn({ email, password: strongPassword, remember: true, challenge: challenge("password_login") })
  assert.equal((await signIn(second.client)).publicId, account.publicId)
  const [current, other] = await first.client.sessions()
  assert.equal(current.current, true)
  assert.equal(other.current, false)
  assert.deepEqual(Object.keys(current).sort(), ["createdAt", "current", "expiresAt", "id", "userAgent"])
  await first.client.revokeSession(other.id)
  assert.equal(await second.client.getAccount(), null)
  await signIn(second.client)
  await first.client.revokeOtherSessions()
  assert.equal(await second.client.getAccount(), null)
  await first.client.changePassword(strongPassword, newPassword)
  assert.equal((await first.client.getAccount()).publicId, account.publicId)
  await first.client.signOut()
  assert.equal(await first.client.getAccount(), null)
  await assert.rejects(signIn(first.client), { code: "INVALID_CREDENTIALS" })

  await db.prepare("UPDATE auth_budget SET expires_at = 0").run()
  await second.client.startCode("recovery", email, challenge("recovery_start"))
  const recovery = { email, password: strongPassword, code: mail.get(`recovery:${email}`), challenge: challenge("recovery_complete") }
  await second.client.recover(recovery)
  await assert.rejects(second.client.recover({ ...recovery, challenge: challenge("recovery_complete") }), { code: "INVALID_CODE" })
  assert.equal(await second.client.getAccount(), null)
  assert.equal((await signIn(second.client)).publicId, account.publicId)
  await second.client.deleteAccount(strongPassword, "DELETE")
  assert.deepEqual(await second.client.staging(), { account: null, siteKey })

  await runtime.dispose()
  try {
    await startRuntime({ bindings: { ...options.bindings, STAGING_TURNSTILE_SITE_KEY: "" } })
    await expect(await call("/auth/staging"), 404, "NOT_FOUND")
    assert.equal(await session(), null)
  } finally {
    await runtime.dispose()
    await startRuntime()
  }
})

test("the staging account client refuses missing routes, cached responses and malformed signed-in identities", async () => {
  const result = (body, headers = { "Cache-Control": "private, no-store" }) =>
    async () => Response.json(body, { headers })
  await assert.rejects(createSocialAccountClient(async () =>
    new Response("<html>Not found</html>", { status: 404 })).staging(), { code: "INVALID_RESPONSE" })
  await assert.rejects(createSocialAccountClient(result({ account: null }, { "Cache-Control": "public, max-age=10" }))
    .getAccount(), { code: "INVALID_RESPONSE" })
  await assert.rejects(createSocialAccountClient(result({ account: { publicId: "demo", name: "Not a Worker member" } }))
    .getAccount(), { code: "INVALID_RESPONSE" })
  await assert.rejects(createSocialAccountClient(result({ siteKey: null, account: null }))
    .staging(), { code: "INVALID_RESPONSE" })
  const missingCookie = createSocialAccountClient(async (_url, init) => init.method === "GET"
    ? Response.json({ account: null }, { headers: { "Cache-Control": "private, no-store" } })
    : new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } }))
  await assert.rejects(missingCookie.signIn({
    email: "fixture@nmellow.example", password: strongPassword, remember: true, challenge: "fixture",
  }), { code: "SESSION_NOT_CONFIRMED" })
})

test("staging Turnstile creates and removes a fresh action-specific widget per attempt", async () => {
  const removed = []
  const renders = []
  const node = { clientWidth: 280 }
  const driver = {
    render(container, props) {
      assert.equal(container, node)
      renders.push(props)
      return `widget-${renders.length}`
    },
    execute(container) {
      assert.equal(container, node)
      if (renders.length < 3) renders.at(-1).callback(`proof-${renders.length}`)
      else if (renders.length === 3) renders.at(-1)["error-callback"]()
    },
    remove(id) { removed.push(id) },
  }
  const run = (action, signal = new AbortController().signal) =>
    freshChallenge(driver, node, "staging-public-widget-key", action, "dark", signal)
  assert.equal(await run("email_start"), "proof-1")
  assert.equal(await run("email_complete"), "proof-2")
  await assert.rejects(run("password_login"), /did not complete/)
  const abandon = new AbortController()
  const attempt = run("recovery_start", abandon.signal)
  abandon.abort()
  await assert.rejects(attempt, /did not complete/)
  await assert.rejects(run("recovery_complete", abandon.signal), /did not complete/)
  assert.deepEqual(renders.map(props => props.action), ["email_start", "email_complete", "password_login", "recovery_start"])
  assert.deepEqual(removed, ["widget-1", "widget-2", "widget-3", "widget-4"])
  for (const props of renders) {
    assert.equal(props.execution, "execute")
    assert.equal(props.appearance, "interaction-only")
    assert.equal(props.size, "compact")
    assert.equal(props.theme, "dark")
    assert.equal(props["response-field"], false)
  }
})

test("profiles, follows, discovery, and appearance enforce ownership and account-wide privacy", async () => {
  const alice = await register("alice")
  const bob = await register("bob")
  const a = await addProfile(alice, { kind: "Personal", username: "Alice.Home", visibility: "public" })
  const creator = await addProfile(alice, { kind: "Creator", username: "alice.creator", visibility: "public" })
  const b = await addProfile(bob, { kind: "Personal", username: "bobby", visibility: "public", discoverable: false })
  const business = await addProfile(bob, { kind: "Business", username: "bob.studio", visibility: "public" })
  await addProfile(bob, { kind: "Business", username: "bob.shop" })
  assert.equal(a.username, "alice.home")
  assert.equal(a.publicId, alice.publicId)
  assert.notEqual(a.id, a.publicId)
  assert.equal(a.displayName, b.displayName)
  await expect(await call("/profiles", {
    method: "POST", cookie: bob.cookie, json: { kind: "Creator", username: "ALICE.HOME", displayName: "Duplicate" },
  }), 409, "PROFILE_CONFLICT")
  await expect(await call("/profiles", {
    method: "POST", cookie: alice.cookie, json: { kind: "Personal", username: "duplicate", displayName: "Duplicate" },
  }), 409, "PROFILE_CONFLICT")
  await expect(await call("/profiles", {
    method: "POST", cookie: alice.cookie, json: { kind: "Pro", username: "wrong", displayName: "Invalid" },
  }), 400, "INVALID_INPUT")
  await expect(await call(`/profiles/${a.id}`, { method: "PATCH", cookie: bob.cookie, json: { bio: "Not mine" } }), 404, "NOT_FOUND")
  await expect(await call(`/profiles/${a.id}`, { method: "DELETE", cookie: bob.cookie }), 404, "NOT_FOUND")
  await expect(await call(`/profiles/${a.id}`, { method: "PATCH", cookie: alice.cookie, json: { ownerId: "someone" } }), 400, "INVALID_INPUT")
  await expect(await call(`/profiles/${a.id}`, {
    method: "PATCH", cookie: alice.cookie, json: { links: [{ label: "Bad", url: "javascript:alert(1)" }] },
  }), 400, "INVALID_INPUT")
  await expect(await call(`/profiles/${a.id}`, { method: "PATCH", cookie: alice.cookie, json: { username: "BOBBY" } }), 409, "USERNAME_TAKEN")
  const updated = (await expect(await call(`/profiles/${a.id}`, {
    method: "PATCH", cookie: alice.cookie, json: { username: "alice.renamed", bio: "New bio", links: [{ label: "Site", url: "https://example.org" }] },
  }), 200)).profile
  assert.equal(updated.bio, "New bio")
  assert.equal(updated.id, a.id)
  await expect(await call("/profiles/by-username/alice.home"), 404, "NOT_FOUND")
  assert.equal((await expect(await call("/profiles/by-username/ALICE.RENAMED"), 200)).profile.id, a.id)
  const directory = await expect(await call("/profiles?limit=1&q=shared"), 200)
  assert.equal(directory.profiles.length, 1)
  assert.ok(directory.next)
  const next = await expect(await call(`/profiles?after=${directory.next}&q=shared`), 200)
  assert.ok(!next.profiles.some(profile => profile.id === b.id || profile.id === directory.profiles[0].id))
  await expect(await call(`/profiles/${b.id}`), 200)

  const forward = `/profiles/${a.id}/following/${b.id}`
  const backward = `/profiles/${business.id}/following/${creator.id}`
  await expect(await call(forward, { method: "PUT", cookie: bob.cookie }), 404, "NOT_FOUND")
  await expect(await call(forward, { method: "PUT", cookie: alice.cookie }), 204)
  await expect(await call(forward, { method: "PUT", cookie: alice.cookie }), 204)
  await expect(await call(backward, { method: "PUT", cookie: bob.cookie }), 204)
  assert.equal((await expect(await call(`/profiles/${a.id}/following`, { cookie: alice.cookie }), 200)).profiles[0].id, b.id)
  await expect(await call(`/profiles/${a.id}/following`, { cookie: bob.cookie }), 404, "NOT_FOUND")

  await expect(await call(`/blocks/${b.id}`, { method: "PUT", cookie: alice.cookie }), 204)
  await expect(await call(`/profiles/${business.id}`, { cookie: alice.cookie }), 404, "NOT_FOUND")
  await expect(await call(`/profiles/${creator.id}`, { cookie: bob.cookie }), 404, "NOT_FOUND")
  const blockedDirectory = await expect(await call("/profiles?q=bob", { cookie: alice.cookie }), 200)
  assert.deepEqual(blockedDirectory.profiles, [])
  const relationships = await expect(await call(`/profiles/${business.id}/following`, { cookie: bob.cookie }), 200)
  assert.deepEqual(relationships.profiles, [])
  assert.equal(await count("profile_follows"), 0)
  await expect(await call(forward, { method: "PUT", cookie: alice.cookie }), 404, "NOT_FOUND")
  assert.deepEqual((await expect(await call("/blocks", { cookie: alice.cookie }), 200)).blocks, [{ publicId: bob.publicId }])
  await expect(await call(`/blocks/${bob.publicId}`, { method: "DELETE", cookie: alice.cookie }), 204)
  await expect(await call(forward, { method: "PUT", cookie: alice.cookie }), 204)
  await expect(await call(forward, { method: "DELETE", cookie: alice.cookie }), 204)
  assert.deepEqual((await expect(await call(`/profiles/${a.id}/following`, { cookie: alice.cookie }), 200)).profiles, [])
  await expect(await call(`/profiles/${b.id}`, { method: "PATCH", cookie: bob.cookie, json: { visibility: "private" } }), 200)
  await expect(await call(`/profiles/${b.id}`), 404, "NOT_FOUND")
  await expect(await call(`/profiles/${b.id}`, { cookie: alice.cookie }), 404, "NOT_FOUND")
  await expect(await call(forward, { method: "PUT", cookie: alice.cookie }), 404, "NOT_FOUND")
  assert.ok((await expect(await call("/me/profiles", { cookie: bob.cookie }), 200)).profiles.some(profile => profile.id === b.id))

  const appearance = { theme: "dark", reducedMotion: true, highContrast: false, readabilityMode: true, textSize: "Small" }
  await expect(await call("/me/appearance"), 401, "SIGN_IN_REQUIRED")
  await expect(await call("/me/appearance", { method: "PUT", cookie: alice.cookie, json: appearance }), 200)
  assert.deepEqual((await expect(await call("/me/appearance", { cookie: alice.cookie }), 200)).appearance, appearance)
  assert.equal((await expect(await call("/me/appearance", { cookie: bob.cookie }), 200)).appearance.textSize, "Default")
})

test("staging People uses live, scoped relationships without exposing hidden, private, or blocked directory entries", async () => {
  const viewer = await register("people-viewer")
  const peer = await register("people-peer")
  const a = await addProfile(viewer, { kind: "Personal", username: "peoplespace.viewer", visibility: "public" })
  const alt = await addProfile(viewer, { kind: "Creator", username: "peoplespace.alt" })
  const b = await addProfile(peer, {
    kind: "Personal", username: "peoplespace.peer", displayName: "A Distinct Directory Name", visibility: "public",
  })
  const studio = await addProfile(peer, { kind: "Business", username: "peoplespace.studio", visibility: "public" })
  const hidden = await addProfile(peer, { kind: "Creator", username: "peoplespace.hidden", visibility: "public", discoverable: false })
  const privateProfile = await addProfile(peer, { kind: "Business", username: "peoplespace.private", discoverable: true })
  const browser = (member, cookie = member.cookie, expected = member.publicId) => createPeopleClient(expected, async (url, init) => {
    assert.equal(init.headers["X-Nmellow-Member"], expected)
    assert.equal(init.credentials, "same-origin")
    assert.equal(init.referrerPolicy, "same-origin")
    return as(member, url.slice(root.length), { method: init.method, headers: init.headers, cookie })
  })
  const client = browser(viewer)
  const other = browser(peer)
  const stale = browser(peer, peer.cookie, viewer.publicId)
  await assert.rejects(browser(viewer, "").discover("", a.id), { code: "SIGN_IN_REQUIRED" })
  await assert.rejects(stale.discover("peoplespace"), { code: "SESSION_CHANGED" })
  await assert.rejects(stale.connections("received"), { code: "SESSION_CHANGED" })
  await assert.rejects(stale.connect(peer.publicId), { code: "SESSION_CHANGED" })
  await assert.rejects(client.discover("peoplespace", b.id), { code: "NOT_FOUND" })
  const nextPage = await expect(await as(viewer, `/people?q=peoplespace&limit=1&as=${a.id}`), 200)
  assert.equal(nextPage.next, b.username)
  assert.deepEqual((await client.discover("peoplespace", a.id, nextPage.next)).items.map(item => item.profile.id), [studio.id])
  assert.deepEqual((await client.discover("PEOPLESPACE", a.id)).items.map(item => item.profile.id), [b.id, studio.id])
  const directory = async (actor = a.id) => (await client.discover("distinct directory", actor)).items[0]
  assert.equal((await directory()).canConnect, true)
  assert.equal((await directory()).following, false)
  await assert.rejects(client.setFollow(a.id, privateProfile.id, true), { code: "NOT_FOUND" })
  await client.setFollow(a.id, b.id, true)
  assert.equal((await directory()).following, true)
  assert.equal((await directory(alt.id)).following, false)
  assert.equal((await client.follows(a.id, "following")).items[0].id, b.id)
  assert.equal((await other.follows(b.id, "followers")).items[0].id, a.id)
  await client.setFollow(a.id, b.id, false)
  assert.deepEqual((await client.follows(a.id, "following")).items, [])

  assert.equal(await client.connect(peer.publicId), "sent")
  assert.equal((await directory()).connection, "sent")
  assert.equal((await directory()).canConnect, false)
  assert.equal((await other.connections("received")).items[0].publicId, viewer.publicId)
  await assert.rejects(client.accept(peer.publicId), { code: "NOT_FOUND" })
  await other.remove(viewer.publicId, "received")
  assert.deepEqual((await client.connections("sent")).items, [])
  await client.connect(peer.publicId)
  await client.remove(peer.publicId, "sent")
  assert.deepEqual((await other.connections("received")).items, [])
  await client.connect(peer.publicId)
  await other.accept(viewer.publicId)
  await assert.rejects(client.remove(peer.publicId, "sent"), { code: "RELATIONSHIP_CHANGED" })
  assert.equal((await browser(viewer).connections("connected")).items[0].publicId, peer.publicId)
  await client.remove(peer.publicId, "connected")
  await client.connect(peer.publicId)
  await other.accept(viewer.publicId)

  await expect(await as(peer, `/profiles/${b.id}`, { method: "PATCH", json: { visibility: "private" } }), 200)
  assert.equal(await directory(), undefined)
  const connections = await client.connections("connected")
  await expect(await as(peer, `/profiles/${hidden.id}`, { method: "PATCH", json: { visibility: "private" } }), 200)
  assert.equal(connections.items[0].profile.id, hidden.id)
  await expect(await as(peer, `/profiles/${studio.id}`, { method: "PATCH", json: { visibility: "private" } }), 200)
  const privateConnection = (await client.connections("connected")).items[0]
  assert.deepEqual(privateConnection, { publicId: peer.publicId, direction: "connected", profile: null })
  await expect(await as(peer, `/profiles/${studio.id}`, { method: "PATCH", json: { visibility: "public" } }), 200)
  await expect(await as(peer, `/blocks/${a.id}`, { method: "PUT" }), 204)
  assert.deepEqual((await client.discover("peoplespace", a.id)).items, [])
  assert.deepEqual((await client.connections("connected")).items, [])
  await assert.rejects(client.connect(peer.publicId), { code: "NOT_FOUND" })
  await assert.rejects(client.setFollow(a.id, studio.id, true), { code: "NOT_FOUND" })
})

test("owned profile setup and switching persist across sessions without granting access to a foreign account", async () => {
  const owner = await register("profile-workspace")
  const outsider = await register("profile-workspace-outsider")
  const headers = { "X-Nmellow-Member": owner.publicId }
  const browser = (member, cookie = member.cookie, expectedMember = member.publicId) =>
    createSocialProfileClient(expectedMember, async (url, init) => {
      assert.match(url, /^\/api\/social\/v1\/(?:me\/(?:profiles|active-profile)|profiles)(?:\/|\?|$)/)
      assert.equal(init.credentials, "same-origin")
      assert.equal(init.mode, "same-origin")
      assert.equal(init.redirect, "error")
      assert.equal(init.cache, "no-store")
      assert.equal(init.referrerPolicy, "same-origin")
      assert.equal(init.headers["X-Nmellow-Member"], expectedMember)
      return as(member, url.slice(root.length), { cookie, method: init.method, body: init.body, headers: init.headers })
    })
  const client = browser(owner)
  const read = async (suffix = "", cookie = owner.cookie) =>
    expect(await as(owner, `/me/profiles${suffix}`, { cookie, headers }), 200)
  const select = (profileId, options = {}) =>
    as(owner, "/me/active-profile", { method: "PUT", headers, json: { profileId }, ...options })
  const create = (fields, options = {}) =>
    as(owner, "/profiles", { method: "POST", headers, json: { displayName: "Profile fixture", ...fields }, ...options })

  await assert.rejects(browser(owner, "").owned(), { code: "SIGN_IN_REQUIRED" })
  const stale = browser(outsider, outsider.cookie, owner.publicId)
  await assert.rejects(stale.owned(), { code: "SESSION_CHANGED" })
  assert.deepEqual(await client.owned(), { profiles: [], activeProfile: null, next: null, canCreate: ["Personal", "Creator", "Business"] })
  const fields = {
    displayName: "Profile fixture", bio: "Real saved bio", category: "", links: [],
    username: "workspace.personal", visibility: "private", discoverable: false,
  }
  await assert.rejects(stale.create("Business", { ...fields, username: "workspace.stale" }), { code: "SESSION_CHANGED" })
  assert.deepEqual((await expect(await as(outsider, "/me/profiles"), 200)).profiles, [])
  const personal = await client.create("Personal", fields)
  const creator = (await expect(await create({ kind: "Creator", username: "workspace.writer" }), 201)).profile
  const studio = (await expect(await create({ kind: "Business", username: "workspace.studio" }), 201)).profile
  const shop = (await expect(await create({ kind: "Business", username: "workspace.shop" }), 201)).profile
  assert.equal(personal.publicId, owner.publicId)
  assert.notEqual(personal.id, owner.publicId)
  assert.equal((await read()).activeProfile.id, personal.id)
  assert.deepEqual((await read()).canCreate, ["Business"])

  await expect(await select(owner.publicId), 400, "INVALID_INPUT")
  await expect(await select(creator.id, { requestOrigin: null }), 403, "INVALID_ORIGIN")
  await expect(await select(creator.id, { cookie: outsider.cookie }), 409, "SESSION_CHANGED")
  await expect(await select(creator.id, { cookie: outsider.cookie, headers: { "X-Nmellow-Member": outsider.publicId } }), 404, "NOT_FOUND")
  const outsiderProfile = await addProfile(outsider, { kind: "Personal", username: "workspace.outside", visibility: "public" })
  await expect(await select(outsiderProfile.id), 404, "NOT_FOUND")
  await client.activate(creator.id)
  const first = await read("?limit=1")
  assert.equal(first.next, personal.username)
  assert.deepEqual(first.profiles.map(profile => profile.id), [personal.id])
  assert.equal(first.activeProfile.id, creator.id)
  const second = await read(`?limit=1&after=${first.next}`)
  assert.deepEqual(second.profiles.map(profile => profile.id), [shop.id])
  assert.equal(second.activeProfile.id, creator.id)
  assert.deepEqual(second.canCreate, ["Business"])

  const visitor = await db.prepare("SELECT auth_id FROM members WHERE public_id = ?").bind(outsider.publicId).first("auth_id")
  await assert.rejects(db.prepare("INSERT INTO active_profiles (owner_id, profile_id) VALUES (?, ?)")
    .bind(visitor, creator.id).run(), /FOREIGN KEY/)

  await expect(await as(outsider, `/profiles/${studio.id}`, {
    method: "PATCH", headers, json: { displayName: "Not mine" },
  }), 409, "SESSION_CHANGED")
  const edit = await client.update(studio.id, { displayName: "A renamed studio", visibility: "public", discoverable: false })
  assert.equal(edit.id, studio.id)
  assert.equal(edit.publicId, owner.publicId)
  await expect(await call(`/profiles/${studio.id}`), 200)
  assert.deepEqual((await expect(await call("/profiles?q=workspace.studio"), 200)).profiles, [])

  await expect(await credential("password", owner.cookie, strongPassword, owner.ip), 204)
  const otherDevice = await login(owner.email, strongPassword, owner.ip)
  await expect(otherDevice, 204)
  const otherCookie = sessionCookie(otherDevice)
  assert.equal((await browser(owner, otherCookie).owned()).activeProfile.id, creator.id)
  await expect(await as(owner, `/profiles/${personal.id}`, { method: "DELETE", headers }), 409, "PERSONAL_PROFILE_REQUIRED")
  await client.remove(creator.id)
  const after = await read("", otherCookie)
  assert.equal(after.activeProfile.id, personal.id)
  assert.ok(!after.profiles.some(profile => profile.id === creator.id))
  assert.deepEqual(after.canCreate, ["Creator", "Business"])
})

test("the staging profile client rejects cached, foreign and malformed results instead of using fallback data", async () => {
  const ownerId = "NM-123456"
  const profile = {
    id: randomUUID(), publicId: ownerId, kind: "Personal", username: "fixture.handle",
    displayName: "Fixture", bio: "", category: "", links: [], visibility: "private", discoverable: false,
    photoUrl: null, coverUrl: null,
  }
  const response = (body, headers = { "Cache-Control": "private, no-store" }) =>
    createSocialProfileClient(ownerId, async () => Response.json(body, { headers }))
  const list = { profiles: [profile], activeProfile: profile, next: null, canCreate: ["Creator", "Business"] }
  assert.deepEqual(await response(list).owned(), list)
  await assert.rejects(response(list, { "Cache-Control": "public, max-age=300" }).owned(), { code: "INVALID_RESPONSE" })
  await assert.rejects(response({ ...list, activeProfile: { ...profile, publicId: "NM-111111" } }).owned(), { code: "INVALID_RESPONSE" })
  await assert.rejects(response({ ...list, activeProfile: { ...profile, photoUrl: "https://outside.example/img" } }).owned(), { code: "INVALID_RESPONSE" })
  await assert.rejects(response({ ...list, profiles: [{ ...profile, kind: "Pro" }] }).owned(), { code: "INVALID_RESPONSE" })
  await assert.rejects(response({ ...list, next: "fixture.another" }).owned(), { code: "INVALID_RESPONSE" })
  await assert.rejects(createSocialProfileClient(ownerId, async () => new Response("Next route not found", { status: 404 })).owned(), { code: "INVALID_RESPONSE" })
})

test("private profile media is validated and re-encoded; D1 and R2 survive a runtime restart and retire replaced files", async () => {
  const owner = await register("media-owner")
  const visitor = await register("media-visitor")
  const p = await addProfile(owner, { kind: "Personal", username: "media.owner" })
  const target = `/profiles/${p.id}/images/photo`
  function put(cookie, body, type, ip = owner.ip, memberId = owner.publicId) {
    return call(target, { method: "PUT", cookie, body, headers: { "Content-Type": type, "X-Nmellow-Member": memberId }, ip })
  }
  await expect(await put(visitor.cookie, PNG, "image/png"), 409, "SESSION_CHANGED")
  await expect(await put(visitor.cookie, PNG, "image/png", visitor.ip, visitor.publicId), 404, "NOT_FOUND")
  await expect(await put(owner.cookie, "<svg></svg>", "image/svg+xml"), 415, "INVALID_IMAGE")
  await expect(await put(owner.cookie, "<svg></svg>", "image/png"), 415, "INVALID_IMAGE")
  await expect(await put(owner.cookie, Buffer.alloc(5 * 1024 * 1024 + 1), "image/png"), 413, "BODY_TOO_LARGE")
  assert.equal((await bucket.list()).objects.length, 0)
  const client = createSocialProfileClient(owner.publicId, (url, init) =>
    as(owner, url.slice(root.length), { method: init.method, headers: init.headers, body: init.body }))
  assert.equal(await client.saveImage(p.id, "photo", new Blob([PNG], { type: "image/png" })), `${root}${target}`)
  const before = await db.prepare("SELECT object_key FROM profile_images WHERE profile_id = ?").bind(p.id).first("object_key")
  assert.ok(await bucket.head(before))
  await expect(await call(target), 404, "NOT_FOUND")
  await expect(await call(target, { cookie: visitor.cookie }), 404, "NOT_FOUND")
  await expect(await call(target, { method: "DELETE", cookie: visitor.cookie }), 404, "NOT_FOUND")
  const file = await call(target, { cookie: owner.cookie })
  await expect(file, 200)
  assert.equal(file.headers.get("content-type"), "image/webp")
  async function checkImage(response) {
    const { width, height, format } = await sharp(Buffer.from(await response.arrayBuffer())).metadata()
    assert.deepEqual({ width, height, format }, { width: 8, height: 8, format: "webp" })
  }
  await checkImage(file)
  assert.equal(await client.saveImage(p.id, "photo", new Blob([PNG], { type: "image/png" })), `${root}${target}`)
  const current = await db.prepare("SELECT object_key FROM profile_images WHERE profile_id = ?").bind(p.id).first("object_key")
  assert.notEqual(current, before)
  assert.equal(await count("media_cleanup"), 1)
  await runtime.dispose()
  await startRuntime()
  assert.equal((await session(owner.cookie)).publicId, owner.publicId)
  assert.equal((await expect(await call(`/profiles/${p.id}`, { cookie: owner.cookie }), 200)).profile.photoUrl, `${root}${target}`)
  const replacement = await call(target, { cookie: owner.cookie })
  await expect(replacement, 200)
  await checkImage(replacement)
  const worker = await runtime.getWorker()
  const cleanup = await worker.scheduled({ cron: "*/15 * * * *" })
  assert.equal(cleanup.outcome, "ok")
  assert.equal(await bucket.head(before), null)
  assert.ok(await bucket.head(current))
  const coverOwner = await register("profile-cover-owner")
  const coverProfile = await addProfile(coverOwner, { kind: "Personal", username: "media.cover" })
  const coverClient = createSocialProfileClient(coverOwner.publicId, (url, init) =>
    as(coverOwner, url.slice(root.length), { method: init.method, headers: init.headers, body: init.body }))
  const cover = `/profiles/${coverProfile.id}/images/cover`
  assert.equal(await coverClient.saveImage(coverProfile.id, "cover", new Blob([PNG], { type: "image/png" })), `${root}${cover}`)
  const savedCover = await as(coverOwner, cover)
  await expect(savedCover, 200)
  await checkImage(savedCover)
  assert.equal(await coverClient.saveImage(coverProfile.id, "cover", null), null)
  await expect(await as(coverOwner, cover), 404, "NOT_FOUND")
  await expect(await credential("password", owner.cookie, strongPassword, owner.ip), 204)
  await expect(await deleteAccount(owner), 204)
  await expect(await call(target, { cookie: owner.cookie }), 404, "NOT_FOUND")
  assert.equal((await worker.scheduled({ cron: "*/15 * * * *" })).outcome, "ok")
  assert.equal(await bucket.head(current), null)
  assert.equal(await count("media_cleanup"), 0)
})

test("feed text search, images and interactions obey current audience, accepted connections and account-wide blocks", async () => {
  const owner = await register("feed-author")
  const reader = await register("feed-reader")
  const p = await addProfile(owner, { kind: "Personal", username: "feed.author", visibility: "public" })
  const r = await addProfile(reader, { kind: "Personal", username: "feed.reader", visibility: "public" })
  const alternative = await addProfile(reader, { kind: "Creator", username: "reader.creator", visibility: "public" })
  const publicPost = await publish(owner, p, textPost("Compost ideas for a garden"))
  const restricted = await publish(owner, p, textPost("Compost notes for accepted contacts", "Connections"))
  const mine = await publish(owner, p, textPost("Compost private journal", "Only me"))
  const path = `/posts/${restricted.id}`
  const image = `${path}/images/gallery-1`
  const picture = { method: "PUT", body: PNG, headers: { "Content-Type": "image/png" } }

  await expect(await call("/posts", { method: "POST", json: { profileId: p.id, content: textPost("Not mine") } }), 401, "SIGN_IN_REQUIRED")
  await expect(await as(reader, "/posts", { method: "POST", json: { profileId: p.id, content: textPost("Not mine") } }), 404, "NOT_FOUND")
  await expect(await as(reader, image, picture), 404, "NOT_FOUND")
  await expect(await as(owner, image, picture), 201)
  assert.deepEqual((await feed(null, "?q=Compos&topic=topic_technology")).posts.map(post => post.id), [publicPost.id])
  await expect(await call("/posts?q=%22"), 400, "INVALID_QUERY")
  await expect(await call(path), 404, "NOT_FOUND")
  await expect(await call(image), 404, "NOT_FOUND")
  await expect(await as(reader, `/profiles/${r.id}/following/${p.id}`, { method: "PUT" }), 204)
  await expect(await as(reader, path), 404, "NOT_FOUND")
  assert.deepEqual((await feed(reader, `?scope=following&as=${r.id}`)).posts.map(post => post.id), [publicPost.id])

  const toOwner = `/connections/${owner.publicId}`
  const toReader = `/connections/${reader.publicId}`
  assert.equal((await expect(await as(reader, toOwner, { method: "POST" }), 200)).state, "sent")
  assert.equal((await expect(await as(owner, toReader, { method: "POST" }), 200)).state, "received")
  await expect(await as(reader, toOwner, { method: "PUT" }), 404, "NOT_FOUND")
  assert.equal((await expect(await as(owner, "/connections?state=received"), 200)).connections[0].profile.id, r.id)
  await expect(await as(reader, `${path}/comments`), 404, "NOT_FOUND")
  await expect(await as(owner, toReader, { method: "PUT" }), 200)
  await expect(await as(reader, path), 200)
  assert.deepEqual((await feed(reader, "?q=compost")).posts.map(post => post.id).sort(), [publicPost.id, restricted.id].sort())
  assert.equal((await as(reader, image)).headers.get("content-type"), "image/webp")
  await expect(await as(reader, `${path}/repost`, { method: "PUT", json: { profileId: r.id } }), 409, "REPOST_RESTRICTED")
  await expect(await as(reader, `${path}/share`), 409, "SHARE_RESTRICTED")
  await expect(await as(reader, `/posts/${mine.id}`), 404, "NOT_FOUND")
  await expect(await as(reader, `${path}/bookmark`, { method: "PUT" }), 204)
  assert.deepEqual((await feed(reader, "?scope=bookmarks")).posts.map(post => post.id), [restricted.id])

  await expect(await as(owner, `/profiles/${p.id}`, { method: "PATCH", json: { visibility: "private" } }), 200)
  await expect(await as(reader, path), 404, "NOT_FOUND")
  await expect(await as(reader, image), 404, "NOT_FOUND")
  await expect(await as(owner, `/profiles/${p.id}`, { method: "PATCH", json: { visibility: "public" } }), 200)
  await expect(await as(owner, `/blocks/${alternative.id}`, { method: "PUT" }), 204)
  await expect(await as(reader, `${path}/reaction`, { method: "PUT", json: { reaction: "Love" } }), 404, "NOT_FOUND")
  await expect(await as(reader, image), 404, "NOT_FOUND")
  assert.deepEqual((await feed(reader, "?q=compost")).posts, [])
  assert.deepEqual((await feed(reader, "?scope=bookmarks")).posts, [])
  assert.deepEqual((await expect(await as(reader, "/connections"), 200)).connections, [])
  await expect(await as(owner, `/blocks/${reader.publicId}`, { method: "DELETE" }), 204)
  await expect(await as(reader, path), 404, "NOT_FOUND")
  assert.equal((await expect(await call(`/posts/${publicPost.id}/share`), 200)).resourceUrl, `${origin}${root}/posts/${publicPost.id}`)

  const old = await db.prepare("SELECT object_key FROM feed_images WHERE post_id = ?").bind(restricted.id).first("object_key")
  await expect(await as(reader, path, { method: "DELETE" }), 404, "NOT_FOUND")
  await expect(await as(owner, path, { method: "DELETE" }), 204)
  assert.equal((await (await runtime.getWorker()).scheduled({ cron: "*/15 * * * *" })).outcome, "ok")
  assert.equal(await bucket.head(old), null)
})

test("all eight feed formats validate server-side; poll ballots, event responses and private fundraiser drafts persist", async () => {
  const owner = await register("format-writer")
  const reader = await register("format-reader")
  const p = await addProfile(owner, { kind: "Creator", username: "format.writer", visibility: "public" })
  const topic = [{ id: "topic_artificial_intelligence", label: "AI" }]
  const stub = { audience: "Public", topics: topic, title: "Sprout fixture", body: "Growing together" }
  const future = new Date(Date.now() + 86_400_000).toISOString()
  const samples = [
    { type: "Post", audience: stub.audience, topics: topic, body: stub.body, link: "https://example.org/resources" },
    { type: "Question", ...stub },
    { type: "Poll", audience: stub.audience, topics: topic, title: "Sprout fixture", multiple: true, options: ["A", "B", "C"], durationDays: 3 },
    { type: "Event", ...stub, event: { mode: "Online", startsAt: future, meetingUrl: "https://example.org/meet" } },
    { type: "Showcase", ...stub, tools: "Sketchbook", projectUrl: "https://example.org/work" },
    { type: "Help / Support", ...stub, category: "Resources" },
    { type: "Fundraiser", ...stub, audience: "Only me", beneficiary: "Test Garden", targetCents: 2050, showTarget: true, showRaised: false },
    { type: "Announcement", ...stub, category: "Community update", expiresAt: future },
  ]
  const records = new Map()
  for (const sample of samples) {
    const post = await publish(owner, p, sample)
    assert.equal(post.type, sample.type)
    assert.equal(post.topics[0].label, "AI")
    records.set(sample.type, post)
  }
  const mine = await feed(owner, "?scope=mine")
  assert.equal(mine.posts.length, 8)
  const first = await feed(null, `?author=${p.id}&limit=3`)
  const second = await feed(null, `?author=${p.id}&limit=4&before=${first.next}`)
  assert.equal(new Set([...first.posts, ...second.posts].map(post => post.id)).size, 7)
  assert.equal(second.next, null)
  assert.ok(![...first.posts, ...second.posts].some(post => post.type === "Fundraiser"))

  const newContent = async (content, code = "INVALID_INPUT") =>
    expect(await as(owner, "/posts", { method: "POST", json: { profileId: p.id, content } }), 400, code)
  await newContent({ ...samples[6], audience: "Public" })
  await newContent({ ...samples[6], verificationStatus: "verified" })
  await newContent({ ...samples[0], moderatedAt: null })
  await newContent({ ...samples[0], topics: [{ id: "topic_bogus" }] })
  await newContent({ ...samples[0], topics: [{ id: topic[0].id, label: "Mint chocolate" }] })
  await newContent({ ...samples[0], link: "javascript:alert(1)" })
  await newContent({ ...samples[2], options: ["A", "a"] })
  await newContent({ ...samples[3], event: { mode: "In person", startsAt: "2024-01-01T00:00:00Z", location: "Garden" } }, "INVALID_DATE")

  const campaign = records.get("Fundraiser")
  assert.deepEqual(campaign.fundraiser, { currency: "USD", verificationStatus: "not_verified", paymentEligible: false })
  assert.equal(campaign.state, "draft")
  await expect(await as(reader, `/posts/${campaign.id}`), 404, "NOT_FOUND")
  await expect(await as(owner, `/posts/${campaign.id}/share`), 409, "SHARE_RESTRICTED")
  const poll = records.get("Poll")
  const pollPath = `/posts/${poll.id}`
  await expect(await as(reader, `${pollPath}/vote`, { method: "PUT", json: { choices: [5] } }), 400, "INVALID_CHOICES")
  const choices = values => as(reader, `${pollPath}/vote`, { method: "PUT", json: { choices: values } })
  const attempts = await Promise.all([choices([0, 2]), choices([1])])
  assert.deepEqual(attempts.map(response => response.status).sort(), [204, 409])
  const voted = (await expect(await as(reader, pollPath), 200)).post
  const selected = voted.poll.choices
  assert.deepEqual(voted.poll.tally, [0, 1, 2].map(index => Number(selected.includes(index))))
  await expect(await choices([...selected].reverse()), 204)
  await expect(await as(owner, pollPath, {
    method: "PUT", json: { revision: poll.revision, content: { ...samples[2], options: ["A", "B"] } },
  }), 409, "EDIT_CONFLICT")
  await db.prepare("UPDATE feed_posts SET ends_at = 1 WHERE id = ?").bind(poll.id).run()
  await expect(await choices(selected), 409, "POLL_CLOSED")
  const single = await publish(owner, p, { ...samples[2], multiple: false })
  await expect(await as(reader, `/posts/${single.id}/vote`, { method: "PUT", json: { choices: [0, 1] } }), 400, "INVALID_CHOICES")

  const event = `/posts/${records.get("Event").id}`
  await expect(await as(reader, `${event}/rsvp`, { method: "PUT", json: { status: "going" } }), 204)
  assert.equal((await expect(await as(reader, event), 200)).post.viewer.rsvp, "going")
  await expect(await as(reader, `${event}/rsvp`, { method: "DELETE" }), 204)
  assert.equal((await expect(await as(reader, event), 200)).post.viewer.rsvp, null)
  const announcement = records.get("Announcement")
  await db.prepare("UPDATE feed_posts SET ends_at = 1 WHERE id = ?").bind(announcement.id).run()
  await expect(await as(reader, `/posts/${announcement.id}`), 404, "NOT_FOUND")
  await expect(await as(owner, `/posts/${announcement.id}`), 200)
})

test("feed edits, discussions, reactions, bookmarks, hiding and reposts survive reload without leaking restricted posts", async () => {
  const owner = await register("discussion-writer")
  const reader = await register("discussion-reader")
  const observer = await register("discussion-observer")
  const p = await addProfile(owner, { kind: "Creator", username: "discussion.writer", visibility: "public" })
  const r = await addProfile(reader, { kind: "Business", username: "discussion.reader", visibility: "public" })
  const observerProfile = await addProfile(observer, { kind: "Personal", username: "discussion.observer", visibility: "public" })
  const initial = await publish(owner, p, textPost("Oysterseed first draft"))
  const path = `/posts/${initial.id}`
  const other = await publish(owner, p, textPost("Another public fixture"))
  const children = `${path}/comments`
  const revise = { revision: initial.revision, content: textPost("Oysterseed revised notes") }
  await expect(await as(reader, path, { method: "PUT", json: revise }), 404, "NOT_FOUND")
  const revised = (await expect(await as(owner, path, { method: "PUT", json: revise }), 200)).post
  await expect(await as(owner, path, { method: "PUT", json: revise }), 409, "EDIT_CONFLICT")
  assert.deepEqual((await feed(null, "?q=oysterseed%20first")).posts, [])
  assert.equal((await feed(null, "?q=oysterseed%20revis")).posts[0].revision, initial.revision + 1)

  const comment = (user, url, profile, body, parentId) => as(user, url, { method: "POST", json: { profileId: profile.id, body, parentId } })
  const top = (await expect(await comment(reader, children, r, "Great work"), 201)).comment.id
  const reply = (await expect(await comment(owner, children, p, "Thanks for reading", top), 201)).comment.id
  await expect(await comment(reader, children, p, "Pretending"), 404, "NOT_FOUND")
  await expect(await comment(owner, `/posts/${other.id}/comments`, p, "Cross-post", top), 404, "NOT_FOUND")
  await expect(await comment(owner, children, p, "Too deep", reply), 404, "NOT_FOUND")
  await expect(await as(observer, `${children}/${top}`, { method: "PATCH", json: { body: "Injected" } }), 404, "NOT_FOUND")
  await expect(await as(reader, `${children}/${top}`, { method: "PATCH", json: { body: "Great work on this" } }), 200)
  assert.equal((await expect(await call(children), 200)).comments[0].body, "Great work on this")
  assert.equal((await expect(await call(`${children}?parent=${top}`), 200)).comments[0].id, reply)
  await expect(await as(observer, `/blocks/${r.id}`, { method: "PUT" }), 204)
  assert.deepEqual((await expect(await as(observer, children), 200)).comments, [])
  await expect(await as(observer, `${children}?parent=${top}`), 404, "NOT_FOUND")
  assert.equal((await expect(await as(observer, path), 200)).post.stats.discussions, 0)
  await expect(await as(observer, `/blocks/${reader.publicId}`, { method: "DELETE" }), 204)
  await expect(await as(reader, `${children}/${top}`, { method: "DELETE" }), 204)
  assert.deepEqual((await expect(await call(children), 200)).comments, [])

  await expect(await as(reader, `${path}/reaction`, { method: "PUT", json: { reaction: "Helpful" } }), 204)
  await expect(await as(reader, `${path}/reaction`, { method: "PUT", json: { reaction: "Love" } }), 204)
  await expect(await as(reader, `${path}/bookmark`, { method: "PUT" }), 204)
  await expect(await as(reader, `${path}/hidden`, { method: "PUT" }), 204)
  await expect(await as(reader, `${path}/repost`, { method: "PUT", json: { profileId: p.id } }), 404, "NOT_FOUND")
  await expect(await as(reader, `${path}/repost`, { method: "PUT", json: { profileId: r.id } }), 204)
  await expect(await as(observer, `/profiles/${observerProfile.id}/following/${r.id}`, { method: "PUT" }), 204)
  assert.deepEqual((await feed(observer, `?scope=following&as=${observerProfile.id}`)).posts.map(post => post.id), [initial.id])
  assert.deepEqual((await feed(reader, "?scope=bookmarks")).posts.map(post => post.id), [initial.id])
  assert.deepEqual((await feed(reader, "?q=oysterseed")).posts, [])

  await runtime.dispose()
  await startRuntime()
  const persisted = (await expect(await as(reader, path), 200)).post
  assert.deepEqual(persisted.stats, { reactions: 1, discussions: 0, reposts: 1 })
  assert.deepEqual(persisted.viewer, { reaction: "Love", bookmarked: true, hidden: true, reposted: true, rsvp: null })
  await expect(await as(reader, `${path}/hidden`, { method: "DELETE" }), 204)
  assert.equal((await feed(reader, "?q=oysterseed")).posts[0].id, initial.id)
  await expect(await as(owner, path, {
    method: "PUT", json: { revision: revised.revision, content: textPost("Oysterseed revised notes", "Only me") },
  }), 200)
  await expect(await call(path), 404, "NOT_FOUND")
  assert.deepEqual((await feed(observer, `?scope=following&as=${observerProfile.id}`)).posts, [])
  assert.deepEqual((await feed(reader, "?scope=bookmarks")).posts, [])
})

test("reports and evidence stay private; explicit staff grants constrain and audit moderation decisions", async () => {
  const author = await register("mod-target")
  const reporter = await register("mod-reporter")
  const reviewer = await register("mod-reviewer")
  const moderator = await register("mod-moderator")
  const p = await addProfile(author, { kind: "Business", username: "moderation.target", visibility: "public" })
  await addProfile(reviewer, { kind: "Creator", username: "moderation.review", visibility: "public" })
  const post = await publish(author, p, textPost("Ambergrain public content"))
  const path = `/posts/${post.id}`
  const report = { method: "POST", json: { reason: "Spam", subcategory: "Unwanted Promotion", explanation: "Test context" } }
  await expect(await as(author, `${path}/reports`, report), 404, "NOT_FOUND")
  await expect(await as(reporter, `${path}/reports`, { method: "POST", json: { reason: "Other" } }), 400, "INVALID_INPUT")
  await expect(await as(reporter, `${path}/reports`, {
    method: "POST", json: { reason: "Topic Mismatch", topics: ["topic_science"] },
  }), 404, "NOT_FOUND")
  const filed = (await expect(await as(reporter, `${path}/reports`, report), 201)).report
  assert.equal(filed.state, "pending")
  assert.equal((await expect(await as(reporter, `${path}/reports`, report), 201)).report.id, filed.id)
  const privatePath = `/reports/${filed.id}`
  const staffPath = `/moderation/reports/${filed.id}`
  const evidence = "/images/evidence-1"
  const upload = { method: "PUT", body: PNG, headers: { "Content-Type": "image/png" } }
  await expect(await as(author, privatePath), 404, "NOT_FOUND")
  await expect(await as(reviewer, staffPath), 404, "NOT_FOUND")
  await expect(await as(reporter, `${privatePath}${evidence}`, upload), 201)
  await expect(await as(author, `${privatePath}${evidence}`), 404, "NOT_FOUND")
  await expect(await as(reviewer, `${staffPath}${evidence}`), 404, "NOT_FOUND")
  await expect(await as(reporter, `${privatePath}${evidence}`), 200)
  assert.equal((await expect(await as(author, "/me/reports"), 200)).reports.length, 0)

  const grant = (user, role) => db.prepare(`
    INSERT INTO social_staff(member_id, role, granted_at)
    SELECT auth_id, ?2, ?3 FROM members WHERE public_id = ?1
  `).bind(user.publicId, role, Date.now()).run()
  await grant(reviewer, "reviewer")
  await grant(moderator, "moderator")
  const action = (who, verb) => as(who, `${staffPath}/decisions`, {
    method: "POST", json: { action: verb, rationale: "Test policy reason" },
  })
  const staffDetail = (await expect(await as(reviewer, staffPath), 200)).report
  assert.equal(staffDetail.target.body, "Ambergrain public content")
  assert.equal(staffDetail.reporterId, undefined)
  await expect(await as(reviewer, `${staffPath}${evidence}`), 200)
  await expect(await action(reviewer, "remove"), 403, "MODERATION_ROLE_REQUIRED")
  const results = await Promise.all([action(moderator, "remove"), action(moderator, "remove")])
  assert.deepEqual(results.map(response => response.status).sort(), [201, 409])
  assert.equal((await expect(await as(reporter, privatePath), 200)).report.state, "actioned")
  await expect(await as(reporter, `${privatePath}${evidence}`, upload), 404, "NOT_FOUND")
  await expect(await call(path), 404, "NOT_FOUND")
  assert.deepEqual((await feed(null, "?q=ambergrain")).posts, [])
  assert.equal((await expect(await as(author, path), 200)).post.moderated, true)
  await expect(await as(author, path, { method: "PUT", json: { content: textPost("Now restored"), revision: 2 } }), 409, "POST_LOCKED")
  await expect(await action(moderator, "restore"), 201)
  await expect(await call(path), 200)
  const decisions = (await expect(await as(moderator, `${staffPath}/decisions`), 200)).decisions
  assert.deepEqual(decisions.map(row => row.action), ["restore", "remove"])
  assert.ok(decisions.every(row => row.actorPublicId === moderator.publicId))
  await db.prepare(`UPDATE session SET createdAt = '2020-01-01T00:00:00.000Z'
    WHERE userId = (SELECT auth_id FROM members WHERE public_id = ?)`).bind(reviewer.publicId).run()
  await expect(await as(reviewer, staffPath), 403, "REAUTH_REQUIRED")
  await db.prepare("DELETE FROM social_staff WHERE member_id = (SELECT auth_id FROM members WHERE public_id = ?)")
    .bind(moderator.publicId).run()
  await expect(await as(moderator, staffPath), 404, "NOT_FOUND")
})

const startConversation = (from, to) => as(from, "/conversations", { method: "POST", json: { publicId: to.publicId } })
const conversation = async (from, to, status = 201) => (await expect(await startConversation(from, to), status)).conversation
const conversationPath = id => `/conversations/${id}`
const decide = (user, path, action) => as(user, path, { method: "PUT", json: { action } })
const message = (user, path, body, requestId = randomUUID()) =>
  as(user, `${path}/messages`, { method: "POST", json: { requestId, body } })
const messages = async (user, path, query = "") => expect(await as(user, `${path}/messages${query}`), 200)
const notifications = async user => expect(await as(user, "/notifications"), 200)

async function setMessaging(user, overrides) {
  const { preferences } = await expect(await as(user, "/me/messaging"), 200)
  return (await expect(await as(user, "/me/messaging", {
    method: "PUT", json: { ...preferences, ...overrides },
  }), 200)).preferences
}

test("message requests use recipient settings, distinguish follows from connections, and require approval", async () => {
  const sender = await register("request-sender")
  const recipient = await register("request-recipient")
  const outsider = await register("request-outsider")
  const other = await register("request-private")
  const s = await addProfile(sender, { kind: "Personal", username: "request.sender", visibility: "public" })
  const r = await addProfile(recipient, { kind: "Personal", username: "request.recipient", visibility: "public" })
  await addProfile(outsider, { kind: "Creator", username: "request.outsider", visibility: "public" })
  const otherProfile = await addProfile(other, { kind: "Personal", username: "request.private", visibility: "private" })
  await expect(await call("/conversations"), 401, "SIGN_IN_REQUIRED")
  await expect(await startConversation(sender, sender), 404, "NOT_FOUND")
  await expect(await startConversation(sender, other), 404, "NOT_FOUND")
  await expect(await startConversation(other, sender), 404, "NOT_FOUND")
  await setMessaging(recipient, { whoCanMessage: "Connections", whoCanRequest: "People you follow", notifyRequests: false })
  await expect(await as(sender, `/profiles/${s.id}/following/${r.id}`, { method: "PUT" }), 204)
  await expect(await startConversation(sender, recipient), 404, "NOT_FOUND")
  await expect(await as(recipient, `/profiles/${r.id}/following/${s.id}`, { method: "PUT" }), 204)

  const thread = await conversation(sender, recipient)
  assert.equal(thread.state, "pending")
  assert.equal(thread.outgoing, true)
  assert.deepEqual(thread.peer, { publicId: recipient.publicId, profile: {
    id: r.id, username: r.username, kind: r.kind, displayName: r.displayName,
  } })
  const existing = await conversation(recipient, sender, 200)
  assert.equal(existing.id, thread.id)
  assert.equal(existing.outgoing, false)
  const path = conversationPath(thread.id)
  const list = async (user, scope) => (await expect(await as(user, `/conversations?scope=${scope}`), 200)).conversations
  assert.deepEqual(await list(sender, "inbox"), [])
  assert.deepEqual((await list(sender, "sent")).map(row => row.id), [thread.id])
  assert.deepEqual((await list(recipient, "requests")).map(row => row.id), [thread.id])
  assert.deepEqual(await list(outsider, "requests"), [])
  assert.deepEqual(await notifications(recipient), { notifications: [], unread: 0, next: null })
  await expect(await as(outsider, path), 404, "NOT_FOUND")
  await expect(await as(outsider, `${path}/messages`), 404, "NOT_FOUND")
  await expect(await message(outsider, path, "Unauthorized"), 404, "NOT_FOUND")
  await expect(await decide(outsider, path, "accept"), 404, "NOT_FOUND")
  await expect(await decide(sender, path, "accept"), 409, "REQUEST_NOT_ACTIONABLE")
  await expect(await decide(recipient, path, "cancel"), 409, "REQUEST_NOT_ACTIONABLE")
  await expect(await as(recipient, `${path}/messages`), 404, "NOT_FOUND")
  await expect(await message(sender, path, "Not yet"), 409, "CONVERSATION_NOT_ACTIVE")
  await expect(await decide(recipient, path, "accept"), 200)
  await expect(await decide(recipient, path, "decline"), 409, "REQUEST_NOT_ACTIONABLE")
  assert.deepEqual(await list(recipient, "requests"), [])
  assert.deepEqual((await list(sender, "inbox")).map(row => row.id), [thread.id])

  await setMessaging(recipient, { whoCanRequest: "No one" })
  await expect(await startConversation(outsider, recipient), 404, "NOT_FOUND")
  await expect(await as(outsider, `/connections/${recipient.publicId}`, { method: "POST" }), 200)
  await expect(await startConversation(outsider, recipient), 404, "NOT_FOUND")
  await expect(await as(recipient, `/connections/${outsider.publicId}`, { method: "PUT" }), 200)
  assert.equal((await conversation(outsider, recipient)).state, "active")

  await setMessaging(recipient, { whoCanMessage: "No one" })
  await expect(await message(sender, path, "Existing accepted thread"), 201)
  const closing = await conversation(outsider, sender)
  const closedPath = conversationPath(closing.id)
  assert.equal((await notifications(sender)).notifications[0].kind, "message_request")
  assert.equal((await expect(await decide(sender, closedPath, "decline"), 200)).conversation.state, "declined")
  assert.deepEqual(await notifications(sender), { notifications: [], unread: 0, next: null })
  await expect(await message(outsider, closedPath, "After declining"), 409, "CONVERSATION_NOT_ACTIVE")
  assert.equal((await conversation(outsider, sender, 200)).state, "declined")

  await expect(await as(other, `/profiles/${otherProfile.id}`, { method: "PATCH", json: { visibility: "public" } }), 200)
  const outgoing = conversationPath((await conversation(recipient, other)).id)
  assert.equal((await expect(await decide(recipient, outgoing, "cancel"), 200)).conversation.state, "declined")
  assert.deepEqual(await list(other, "requests"), [])
  assert.deepEqual(await notifications(other), { notifications: [], unread: 0, next: null })
})

test("message retries, cursors, images and per-recipient settings survive restart; clearing is private and blocks revoke access", async () => {
  const sender = await register("history-sender")
  const recipient = await register("history-recipient")
  const outsider = await register("history-outsider")
  await addProfile(sender, { kind: "Personal", username: "history.sender", visibility: "public" })
  await addProfile(recipient, { kind: "Personal", username: "history.recipient", visibility: "public" })
  const alternate = await addProfile(recipient, { kind: "Business", username: "history.studio", visibility: "public" })
  await setMessaging(recipient, { whoCanMessage: "Everyone" })
  const thread = await conversation(sender, recipient)
  const path = conversationPath(thread.id)
  assert.equal(thread.state, "active")
  await expect(await message(sender, path, " "), 400, "INVALID_INPUT")
  const requestId = randomUUID()
  const first = "First synthetic message"
  const sends = await Promise.all([message(sender, path, first, requestId), message(sender, path, first, requestId)])
  assert.deepEqual(sends.map(res => res.status).sort(), [200, 201])
  const [{ message: initial }, { message: retry }] = await Promise.all(sends.map(res => expect(res, res.status)))
  assert.deepEqual(initial, retry)
  await expect(await message(sender, path, "Different text", requestId), 409, "REQUEST_CONFLICT")
  const note = (await notifications(recipient)).notifications[0]
  assert.equal(note.messageId, initial.id)
  assert.equal(note.peerPublicId, sender.publicId)
  assert.equal(note.readAt, null)
  assert.equal(note.body, undefined)
  await expect(await as(outsider, `/notifications/${note.id}`, { method: "PATCH" }), 204)
  assert.equal((await notifications(recipient)).unread, 1)
  assert.deepEqual((await notifications(sender)).notifications, [])
  assert.equal((await expect(await as(recipient, path), 200)).conversation.unread, 1)
  await expect(await as(recipient, `/notifications/${note.id}`, { method: "PATCH" }), 204)
  assert.equal((await notifications(recipient)).unread, 0)
  assert.equal((await expect(await as(recipient, path), 200)).conversation.unread, 1)

  const image = `${path}/messages/${initial.id}/images/image-1`
  const upload = { method: "PUT", body: PNG, headers: { "Content-Type": "image/png" } }
  await expect(await as(outsider, image, upload), 404, "NOT_FOUND")
  await expect(await as(recipient, image, upload), 404, "NOT_FOUND")
  await expect(await as(sender, image.replace("image-1", "image-4"), upload), 404, "NOT_FOUND")
  assert.equal((await expect(await as(sender, image, upload), 201)).url, `${root}${image}`)
  await expect(await call(image), 401, "SIGN_IN_REQUIRED")
  await expect(await as(outsider, image), 404, "NOT_FOUND")
  await expect(await as(recipient, image, { method: "DELETE" }), 404, "NOT_FOUND")
  const file = await as(recipient, image)
  await expect(file, 200)
  assert.equal(file.headers.get("content-type"), "image/webp")
  assert.equal(Buffer.from(await file.arrayBuffer()).toString("ascii", 8, 12), "WEBP")
  const object = await db.prepare("SELECT object_key FROM dm_images WHERE message_id = ?").bind(initial.id).first("object_key")
  assert.ok(await bucket.head(object))

  const mark = id => as(recipient, `${path}/read`, { method: "PUT", json: { messageId: id } })
  await expect(await mark(randomUUID()), 404, "NOT_FOUND")
  await expect(await mark(initial.id), 204)
  assert.equal((await messages(sender, path)).messages[0].peerRead, true)
  await setMessaging(recipient, { readReceipts: false })
  assert.equal((await messages(sender, path)).messages[0].peerRead, false)
  await setMessaging(recipient, { readReceipts: true })
  await expect(await as(recipient, `${path}/mute`, { method: "PUT", json: { muted: true } }), 204)
  const second = (await expect(await message(sender, path, "Muted fixture"), 201)).message
  assert.equal((await notifications(recipient)).notifications.length, 1)
  await expect(await as(recipient, `${path}/mute`, { method: "PUT", json: { muted: false } }), 204)
  await setMessaging(recipient, { notifyMessages: false })
  const third = (await expect(await message(sender, path, "Disabled notifications fixture"), 201)).message
  assert.equal((await notifications(recipient)).notifications.length, 1)

  const page = await messages(recipient, path, "?limit=1")
  assert.deepEqual(page.messages.map(row => row.id), [third.id])
  assert.ok(page.next)
  await runtime.dispose()
  await startRuntime()
  const older = await messages(recipient, path, `?limit=2&before=${page.next}`)
  assert.deepEqual(older.messages.map(row => row.id), [second.id, initial.id])
  assert.deepEqual(older.messages[1].images, [{ slot: "image-1", url: `${root}${image}` }])
  assert.equal(older.messages[1].body, first)
  assert.equal((await expect(await as(recipient, "/me/messaging"), 200)).preferences.notifyMessages, false)
  await expect(await as(recipient, image), 200)

  await expect(await as(recipient, `${path}/history`, { method: "DELETE" }), 204)
  assert.deepEqual(await messages(recipient, path), { messages: [], next: null })
  assert.equal((await expect(await as(recipient, path), 200)).conversation.unread, 0)
  const retained = (await messages(sender, path)).messages
  assert.deepEqual(retained.map(row => row.id), [third.id, second.id, initial.id])
  assert.deepEqual(retained.map(row => row.peerRead), [false, false, true])
  await expect(await mark(third.id), 404, "NOT_FOUND")
  await expect(await as(recipient, image), 404, "NOT_FOUND")
  await expect(await as(sender, image), 200)
  await setMessaging(recipient, { notifyMessages: true })
  const latest = (await expect(await message(sender, path, "After clearing"), 201)).message
  assert.deepEqual((await messages(recipient, path)).messages.map(row => row.id), [latest.id])
  assert.equal((await notifications(recipient)).unread, 1)
  await expect(await mark(latest.id), 204)
  assert.equal((await notifications(recipient)).unread, 0)

  await expect(await as(sender, `/blocks/${alternate.id}`, { method: "PUT" }), 204)
  await expect(await as(recipient, path), 404, "NOT_FOUND")
  await expect(await as(sender, image), 404, "NOT_FOUND")
  await expect(await as(recipient, `${path}/presence`), 404, "NOT_FOUND")
  await expect(await message(recipient, path, "While blocked"), 404, "NOT_FOUND")
  assert.deepEqual(await notifications(recipient), { notifications: [], unread: 0, next: null })
  await expect(await as(sender, `/blocks/${recipient.publicId}`, { method: "DELETE" }), 204)
  await expect(await credential("password", sender.cookie, strongPassword, sender.ip), 204)
  await expect(await deleteAccount(sender), 204)
  await expect(await as(recipient, path), 404, "NOT_FOUND")
  const cleanup = await (await runtime.getWorker()).scheduled({ cron: "*/15 * * * *" })
  assert.equal(cleanup.outcome, "ok")
  assert.equal(await bucket.head(object), null)
})

const upgrade = { Upgrade: "websocket" }
async function openStream(t, user) {
  const response = await as(user, "/realtime", { headers: upgrade })
  if (response.status !== 101) await expect(response, 101)
  assert.equal(response.headers.get("cache-control"), "private, no-store")
  const socket = response.webSocket
  assert.ok(socket)
  socket.accept()
  t.after(() => { if (socket.readyState === 1) socket.close(1000) })
  return socket
}
const socketEvent = (socket, type) => once(socket, type, { signal: AbortSignal.timeout(4000) }).then(([event]) => event)

test("realtime requires the app origin and a live session; hibernation preserves only a hint stream and opt-in presence", { timeout: 20_000 }, async t => {
  const sender = await register("stream-sender")
  const recipient = await register("stream-recipient")
  const p = await addProfile(sender, { kind: "Personal", username: "stream.sender", visibility: "public" })
  await addProfile(recipient, { kind: "Personal", username: "stream.recipient", visibility: "public" })
  await expect(await credential("password", recipient.cookie, strongPassword, recipient.ip), 204)
  await expect(await as(recipient, "/realtime", { requestOrigin: null, headers: upgrade }), 403, "INVALID_ORIGIN")
  await expect(await as(recipient, "/realtime", { requestOrigin: "https://other.example", headers: upgrade }), 403, "INVALID_ORIGIN")
  await expect(await as(recipient, "/realtime"), 426, "UPGRADE_REQUIRED")
  await expect(await call("/realtime", { headers: upgrade }), 401, "SIGN_IN_REQUIRED")
  await expect(await as(recipient, "/connect", { headers: upgrade }), 404, "NOT_FOUND")
  const path = conversationPath((await conversation(sender, recipient)).id)
  await expect(await as(sender, `${path}/presence`), 404, "NOT_FOUND")
  await expect(await decide(recipient, path, "accept"), 200)
  const socket = await openStream(t, recipient)
  const presence = async () => (await expect(await as(sender, `${path}/presence`), 200)).online
  assert.equal(await presence(), null)
  await setMessaging(recipient, { activeStatus: true })
  assert.equal(await presence(), null)
  await setMessaging(sender, { activeStatus: true })
  assert.equal(await presence(), true)
  const authId = await db.prepare("SELECT auth_id FROM members WHERE public_id = ?").bind(recipient.publicId).first("auth_id")
  await runtime.unsafeEvictDurableObject(options.name, "MemberStream", { name: authId, webSockets: "hibernate" })
  await delay(1100)
  const pong = socketEvent(socket, "message")
  socket.send("ping")
  assert.equal((await pong).data, "pong")

  const [hint, sent] = await Promise.all([socketEvent(socket, "message"), message(sender, path, "REST-only fixture")])
  assert.equal(hint.data, '{"type":"sync"}')
  await expect(sent, 201)
  assert.equal((await messages(recipient, path)).messages[0].body, "REST-only fixture")
  await expect(await as(recipient, `/blocks/${p.id}`, { method: "PUT" }), 204)
  await expect(await as(sender, `${path}/presence`), 404, "NOT_FOUND")
  await expect(await as(recipient, `/blocks/${sender.publicId}`, { method: "DELETE" }), 204)

  await expect(await as(recipient, "/auth/logout", { method: "POST" }), 204)
  await expect(await as(recipient, "/realtime", { headers: upgrade }), 401, "SIGN_IN_REQUIRED")
  const [closed, written] = await Promise.all([socketEvent(socket, "close"), message(sender, path, "Committed without a live peer")])
  assert.equal(closed.code, 4001)
  await expect(written, 201)
  assert.equal(await presence(), false)
  await expect(await as(recipient, `${path}/messages`), 401, "SIGN_IN_REQUIRED")

  const relogin = await login(recipient.email, strongPassword, recipient.ip)
  const signedBackIn = { ...recipient, cookie: sessionCookie(relogin) }
  await expect(relogin, 204)
  assert.equal((await messages(signedBackIn, path)).messages[0].body, "Committed without a live peer")
  const expiring = await openStream(t, signedBackIn)
  await db.prepare("UPDATE session SET expiresAt = '2000-01-01T00:00:00.000Z' WHERE userId = ?").bind(authId).run()
  await delay(1100)
  const expired = socketEvent(expiring, "close")
  expiring.send("ping")
  assert.equal((await expired).code, 4001)
  await expect(await as(signedBackIn, "/realtime", { headers: upgrade }), 401, "SIGN_IN_REQUIRED")
})

test("realtime limits concurrent tabs and a stream failure does not roll back history or notifications", { timeout: 20_000 }, async t => {
  const sender = await register("stream-limits-sender")
  const recipient = await register("stream-limits-recipient")
  await addProfile(sender, { kind: "Personal", username: "stream.limit.from", visibility: "public" })
  await addProfile(recipient, { kind: "Personal", username: "stream.limit.to", visibility: "public" })
  await setMessaging(recipient, { whoCanMessage: "Everyone" })
  const path = conversationPath((await conversation(sender, recipient)).id)
  const sockets = []
  for (let i = 0; i < 8; i += 1) sockets.push(await openStream(t, recipient))
  for (let i = 0; i < 4; i += 1)
    await expect(await as(recipient, "/realtime", { headers: upgrade }), 429, "STREAM_LIMIT")
  await expect(await as(recipient, "/realtime", { headers: upgrade }), 429, "RATE_LIMITED")
  const rejected = socketEvent(sockets[0], "close")
  sockets[0].send("not a heartbeat")
  assert.equal((await rejected).code, 1008)
  for (const socket of sockets.slice(1)) socket.close(1000)

  await runtime.dispose()
  try {
    // Force a stream binding failure against the same persisted D1 records.
    await startRuntime({ durableObjects: undefined, log: new Log(LogLevel.NONE) })
    const result = (await expect(await message(sender, path, "Durable while stream is unavailable"), 201)).message
    assert.equal((await messages(recipient, path)).messages[0].id, result.id)
    assert.equal((await notifications(recipient)).notifications[0].messageId, result.id)
  } finally {
    await runtime.dispose()
    await startRuntime()
  }
})
