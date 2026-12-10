import { clientIp, HttpError, unavailable, type Env } from "./http"

async function providerRequest(url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(8000) })
  } catch {
    return unavailable()
  }
}

export async function verifyHuman(request: Request, env: Env, token: string, action: string) {
  if (!env.TURNSTILE_SECRET_KEY) unavailable()
  const ip = clientIp(request)
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token })
  if (ip !== "unknown") body.set("remoteip", ip)
  const response = await providerRequest("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
  })
  if (!response.ok) unavailable()
  const result = await response.json<{
    success?: boolean; hostname?: string; action?: string; "error-codes"?: string[]
  }>().catch(() => unavailable())
  if (!result || (result["error-codes"] ?? []).some(code =>
    ["missing-input-secret", "invalid-input-secret", "internal-error"].includes(code))) unavailable()
  if (result.success !== true || result.hostname !== new URL(env.APP_ORIGIN).hostname || result.action !== action)
    throw new HttpError(403, "CHALLENGE_FAILED", "Complete the security check again.")
}

export async function sendEmailCode(env: Env, email: string, code: string, purpose: "sign-in" | "forget-password") {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) unavailable()
  const reason = purpose === "sign-in" ? "confirm your email and sign in" : "reset your password"
  const response = await providerRequest("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: purpose === "sign-in" ? "Your nmellow email code" : "Your nmellow recovery code",
      text: `Your nmellow code to ${reason} is ${code}.\n\nIt expires in 10 minutes. If you did not request it, you can ignore this email.`,
    }),
  })
  if (!response.ok) unavailable()
  const receipt = await response.json<{ id?: string }>().catch(() => unavailable())
  if (!receipt?.id) unavailable()
}
