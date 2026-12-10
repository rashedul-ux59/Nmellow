import { betterAuth } from "better-auth"
import { isAPIError } from "better-auth/api"
import { emailOTP } from "better-auth/plugins/email-otp"
import { z } from "zod"
import {
  apiRoot, clientIp, empty, HttpError, json, limit, notFound, rateLimited, readJson, unavailable, type Env,
} from "./http"
import { sendEmailCode, verifyHuman } from "./providers"

const freshSeconds = 300
const minPasswordLength = 12
const maxPasswordLength = 128
const email = z.string().trim().max(254).pipe(z.email()).transform(value => value.toLowerCase())
const password = z.string().min(1).max(maxPasswordLength)
const newPassword = password.min(minPasswordLength)
const code = z.string().regex(/^\d{6}$/)
const challenge = z.string().min(1).max(2048)
const startInput = z.strictObject({ email, challenge })
const codeInput = z.strictObject({ email, code, name: z.string().trim().min(1).max(80).optional(), challenge })
const loginInput = z.strictObject({ email, password, remember: z.boolean().optional(), challenge })
const resetInput = z.strictObject({ email, code, password: newPassword, challenge })
const passwordInput = z.strictObject({ password: newPassword })
const changePasswordInput = z.strictObject({ currentPassword: password, newPassword })
  .refine(input => input.currentPassword !== input.newPassword, { path: ["newPassword"] })
const deleteInput = z.strictObject({ confirm: z.literal("DELETE"), password })

function createAuth(env: Env) {
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) unavailable()
  return betterAuth({
    database: env.DB,
    baseURL: env.APP_ORIGIN,
    basePath: `${apiRoot}/_internal-auth`,
    trustedOrigins: [env.APP_ORIGIN],
    secret: env.BETTER_AUTH_SECRET,
    logger: { disabled: true },
    advanced: {
      useSecureCookies: true,
      cookiePrefix: "nmellow-social",
      defaultCookieAttributes: { path: apiRoot, sameSite: "strict", httpOnly: true },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    // This Worker never mounts the framework handler. Limits apply at the
    // allowlisted API and use D1 for cross-location auth budgets.
    rateLimit: { enabled: false },
    session: {
      expiresIn: 7 * 24 * 60 * 60, freshAge: freshSeconds, disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    emailAndPassword: {
      enabled: true, disableSignUp: true, requireEmailVerification: true,
      minPasswordLength, maxPasswordLength, revokeSessionsOnPasswordReset: true,
    },
    user: { deleteUser: { enabled: true } },
    plugins: [emailOTP({
      otpLength: 6, expiresIn: 600, allowedAttempts: 5, storeOTP: "encrypted",
      async sendVerificationOTP({ email, otp, type }) {
        if (type !== "sign-in" && type !== "forget-password") unavailable()
        await sendEmailCode(env, email, otp, type)
      },
    })],
  })
}

export function authentication(request: Request, env: Env) {
  const auth = createAuth(env)
  const headers = new Headers({ "origin": env.APP_ORIGIN })
  for (const name of ["cookie", "cf-connecting-ip", "user-agent"]) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const session = async () => {
    if (!headers.has("cookie")) return null
    const result = await auth.api.getSession({ headers, query: { disableCookieCache: true, disableRefresh: true } })
    return result?.user.emailVerified ? result : null
  }
  return { auth, headers, session }
}

export type Authentication = ReturnType<typeof authentication>

export async function signedIn(context: Authentication) {
  const session = await context.session()
  if (!session) throw new HttpError(401, "SIGN_IN_REQUIRED", "Sign in to continue.")
  return session
}

async function budget(env: Env, scope: string, key: string, maximum: number, seconds: number) {
  const now = Date.now()
  const pepper = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(env.BETTER_AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  )
  const digest = await crypto.subtle.sign("HMAC", pepper, new TextEncoder().encode(`nmellow-budget:${scope}:${key}`))
  const budgetKey = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
  const allowed = await env.DB.prepare(`
    INSERT INTO auth_budget (budget_key, count, expires_at) VALUES (?1, 1, ?2)
    ON CONFLICT(budget_key) DO UPDATE SET
      count = CASE WHEN expires_at <= ?3 THEN 1 ELSE count + 1 END,
      expires_at = CASE WHEN expires_at <= ?3 THEN excluded.expires_at ELSE expires_at END
    WHERE expires_at <= ?3 OR count < ?4
    RETURNING count
  `).bind(budgetKey, now + seconds * 1000, now, maximum).first<number>("count")
  if (!allowed) rateLimited()
}

async function withFrameworkCookies(
  response: Response,
  result: () => Promise<Response> | Response,
  failure: HttpError,
) {
  if (!response.ok) {
    if (response.status >= 500) unavailable()
    if (response.status === 429) rateLimited()
    throw failure
  }
  const output = await result()
  for (const cookie of response.headers.getSetCookie()) output.headers.append("Set-Cookie", cookie)
  return output
}

const requireSessionReauth = () =>
  new HttpError(403, "REAUTH_REQUIRED", "Sign in again before managing your sessions.")

async function activeSessions({ auth, headers }: Authentication) {
  try {
    return await auth.api.listSessions({ headers })
  } catch (error) {
    if (isAPIError(error) && error.statusCode === 401)
      throw new HttpError(401, "SIGN_IN_REQUIRED", "Sign in to continue.")
    if (isAPIError(error) && error.statusCode === 403) throw requireSessionReauth()
    throw error
  }
}

async function sessionRoute(request: Request, env: Env, context: Authentication, id?: string) {
  if (!(request.method === "DELETE" || (request.method === "GET" && !id))) notFound()
  const { auth, headers } = context
  const { session } = await signedIn(context)
  if (Date.now() - new Date(session.createdAt).getTime() >= freshSeconds * 1000) throw requireSessionReauth()
  if (request.method === "GET") {
    const sessions = (await activeSessions(context))
      .map(({ id, createdAt, expiresAt, userAgent }) => ({
        id, createdAt, expiresAt, userAgent: userAgent?.slice(0, 256) || null, current: id === session.id,
      }))
      .sort((a, b) => Number(b.current) - Number(a.current) || b.createdAt.getTime() - a.createdAt.getTime())
    return json({ sessions })
  }

  await limit(env.AUTH_RATE, clientIp(request))
  await limit(env.WRITE_RATE, session.userId)
  let response: Response
  if (!id) response = await auth.api.revokeSessions({ headers, asResponse: true })
  else if (id === "others") response = await auth.api.revokeOtherSessions({ headers, asResponse: true })
  else {
    // Only resolve a token from the authenticated user's active sessions.
    const target = (await activeSessions(context)).find(session => session.id === id)
    if (!target) notFound()
    response = await auth.api.revokeSession({ headers, body: { token: target.token }, asResponse: true })
  }
  return withFrameworkCookies(response, async () => {
    if ((await response.json<{ status: boolean }>()).status !== true) unavailable()
    return empty()
  }, requireSessionReauth())
}

async function account(env: Env, id: string) {
  const row = await env.DB.prepare(`
    SELECT m.public_id AS publicId, u.email, u.name,
      EXISTS(SELECT 1 FROM "account" WHERE userId = u.id AND providerId = 'credential' AND password IS NOT NULL) AS hasPassword
    FROM "user" u JOIN members m ON m.auth_id = u.id WHERE u.id = ?
  `).bind(id).first<{ publicId: string; email: string; name: string; hasPassword: number }>()
  return row ? { ...row, hasPassword: Boolean(row.hasPassword) } : null
}

async function sessionAccount(env: Env, context: Authentication) {
  const session = await context.session()
  return session ? account(env, session.user.id) : null
}

function invalidCode() {
  return new HttpError(400, "INVALID_CODE", "That code is invalid or expired. Request a new one if needed.")
}

export async function authRoute(request: Request, env: Env, context: Authentication, route: string) {
  const { auth, headers } = context
  const sessions = /^\/auth\/sessions(?:\/([a-zA-Z0-9_-]{1,128}))?$/.exec(route)
  if (sessions) return sessionRoute(request, env, context, sessions[1])
  const ip = clientIp(request)
  switch (`${request.method} ${route}`) {
    case "GET /auth/session":
      return json({ account: await sessionAccount(env, context) })
    case "GET /auth/staging": {
      // This opt-in exposes only the public widget key and the calling session.
      const siteKey = env.STAGING_TURNSTILE_SITE_KEY
      if (!siteKey) notFound()
      if (!/^[\w-]{1,128}$/.test(siteKey) || !env.TURNSTILE_SECRET_KEY || !env.RESEND_API_KEY || !env.EMAIL_FROM) unavailable()
      return json({ siteKey, account: await sessionAccount(env, context) })
    }
    case "POST /auth/email/start":
    case "POST /auth/recovery/start": {
      await limit(env.AUTH_RATE, ip)
      const body = await readJson(request, startInput)
      const recovery = route.startsWith("/auth/recovery")
      await verifyHuman(request, env, body.challenge, recovery ? "recovery_start" : "email_start")
      await budget(env, "mail-ip", ip, 16, 3600)
      await budget(env, "mail-hour", body.email, 5, 3600)
      await budget(env, "mail-cooldown", body.email, 1, 60)
      // Always issue the same kind of recovery email, even for an unknown
      // address. The library's reset endpoint never creates a user.
      const type = recovery ? "forget-password" : "sign-in"
      const otp = await auth.api.createVerificationOTP({ body: { email: body.email, type } })
      await sendEmailCode(env, body.email, otp, type)
      return json({ status: "accepted" }, 202)
    }
    case "POST /auth/email/complete":
    case "POST /auth/recovery/complete": {
      await limit(env.AUTH_RATE, ip)
      const recovery = route.startsWith("/auth/recovery")
      if (recovery) {
        const body = await readJson(request, resetInput)
        await verifyHuman(request, env, body.challenge, "recovery_complete")
        await budget(env, "code-ip", ip, 45, 900)
        await budget(env, "code-email", body.email, 12, 900)
        const response = await auth.api.resetPasswordEmailOTP({
          headers, body: { email: body.email, otp: body.code, password: body.password }, asResponse: true,
        })
        return withFrameworkCookies(response, empty, invalidCode())
      }
      const body = await readJson(request, codeInput)
      await verifyHuman(request, env, body.challenge, "email_complete")
      await budget(env, "code-ip", ip, 45, 900)
      await budget(env, "code-email", body.email, 12, 900)
      const response = await auth.api.signInEmailOTP({
        headers, body: { email: body.email, otp: body.code, name: body.name ?? "Member" }, asResponse: true,
      })
      return withFrameworkCookies(response, empty, invalidCode())
    }
    case "POST /auth/login": {
      await limit(env.AUTH_RATE, ip)
      const body = await readJson(request, loginInput)
      await verifyHuman(request, env, body.challenge, "password_login")
      await budget(env, "login-ip", ip, 40, 900)
      await budget(env, "login-email", body.email, 10, 900)
      const response = await auth.api.signInEmail({
        headers, body: { email: body.email, password: body.password, rememberMe: body.remember ?? false },
        asResponse: true,
      })
      return withFrameworkCookies(response, empty, new HttpError(401, "INVALID_CREDENTIALS", "Check your email and password."))
    }
    case "POST /auth/logout": {
      const response = await auth.api.signOut({ headers, asResponse: true })
      return withFrameworkCookies(response, empty, new HttpError(400, "SIGN_OUT_FAILED", "Could not sign out. Try again."))
    }
    case "POST /auth/password": {
      const session = await signedIn(context)
      await limit(env.AUTH_RATE, ip)
      const body = await readJson(request, passwordInput)
      if (Date.now() - new Date(session.session.createdAt).getTime() >= freshSeconds * 1000)
        throw new HttpError(403, "REAUTH_REQUIRED", "Sign in again before setting a password.")
      await budget(env, "account-reauth", session.user.id, 8, 900)
      const response = await auth.api.setPassword({ headers, body: { newPassword: body.password }, asResponse: true })
      return withFrameworkCookies(response, empty, new HttpError(409, "PASSWORD_NOT_SET", "If you already have a password, enter it to change it or use account recovery."))
    }
    case "PATCH /auth/password": {
      const { user } = await signedIn(context)
      await limit(env.AUTH_RATE, ip)
      const body = await readJson(request, changePasswordInput)
      await budget(env, "account-reauth", user.id, 8, 900)
      const response = await auth.api.changePassword({
        headers, body: { ...body, revokeOtherSessions: true }, asResponse: true,
      })
      return withFrameworkCookies(response, empty, new HttpError(403, "REAUTH_REQUIRED", "Enter your current password or use account recovery."))
    }
    case "DELETE /auth/account": {
      const session = await signedIn(context)
      await limit(env.AUTH_RATE, ip)
      const body = await readJson(request, deleteInput)
      await budget(env, "account-reauth", session.user.id, 8, 900)
      const response = await auth.api.deleteUser({ headers, body: { password: body.password }, asResponse: true })
      return withFrameworkCookies(response, empty, new HttpError(403, "REAUTH_REQUIRED", "Enter your current password before deleting your account."))
    }
    default:
      return notFound()
  }
}
