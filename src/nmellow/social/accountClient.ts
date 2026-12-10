export const socialApiRoot = '/api/social/v1'
const sessionId = /^[a-zA-Z0-9_-]{1,128}$/
export const passwordRange = { min: 12, max: 128 } as const

export type ChallengeAction = 'email_start' | 'email_complete' | 'password_login' | 'recovery_start' | 'recovery_complete'
export type Account = { publicId: string; email: string; name: string; hasPassword: boolean }
export type AccountSession = { id: string; createdAt: string; expiresAt: string; userAgent: string | null; current: boolean }
export type StagingAccount = { account: Account | null; siteKey: string }
type CodePurpose = 'email' | 'recovery'

export class SocialAccountError extends Error {
  readonly code: string
  readonly status: number

  constructor(message: string, code: string, status = 0) {
    super(message)
    this.name = 'SocialAccountError'
    this.code = code
    this.status = status
  }
}

const unavailable = () => new SocialAccountError('The nmellow service is unavailable. Try again shortly.', 'SERVICE_UNAVAILABLE', 503)
export const invalidResponse = () => new SocialAccountError('Could not verify the nmellow service response.', 'INVALID_RESPONSE')
export const record = (input: unknown): Record<string, unknown> | null =>
  input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : null

function parseAccount(input: unknown): Account | null {
  if (input === null) return null
  const { publicId, email, name, hasPassword } = record(input) ?? {}
  if (typeof publicId !== 'string' || !/^NM-\d{6,}$/.test(publicId) ||
      typeof email !== 'string' || typeof name !== 'string' || typeof hasPassword !== 'boolean') throw invalidResponse()
  return { publicId, email, name, hasPassword }
}

function parseSession(input: unknown): AccountSession {
  const { id, createdAt, expiresAt, userAgent, current } = record(input) ?? {}
  if (typeof id !== 'string' || !sessionId.test(id) || id === 'others' ||
      typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt)) ||
      typeof expiresAt !== 'string' || !Number.isFinite(Date.parse(expiresAt)) ||
      (userAgent !== null && (typeof userAgent !== 'string' || userAgent.length > 256)) ||
      typeof current !== 'boolean') throw invalidResponse()
  return { id, createdAt, expiresAt, userAgent, current }
}

export function isSocialStagingEntry(location: Pick<Location, 'pathname' | 'search'>) {
  const modes = new URLSearchParams(location.search).getAll('social')
  return location.pathname === '/' && modes.length === 1 && modes[0] === 'staging'
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  json?: object
  file?: Blob
  memberId?: string
  signal?: AbortSignal
}

export function createSocialRequest(fetcher: typeof fetch = fetch) {
  return async function request(
    path: `/${string}`, expected: number, { method = 'GET', json, file, memberId, signal }: RequestOptions = {},
  ) {
    const timeout = AbortSignal.timeout(file ? 60_000 : 20_000)
    let response: Response
    try {
      response = await fetcher(`${socialApiRoot}${path}`, {
        method, mode: 'same-origin', credentials: 'same-origin', cache: 'no-store',
        // no-referrer would serialize Origin as null on these same-origin writes.
        redirect: 'error', referrerPolicy: 'same-origin', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: {
          Accept: 'application/json',
          ...(json ? { 'Content-Type': 'application/json' } : file ? { 'Content-Type': file.type } : {}),
          ...(memberId ? { 'X-Nmellow-Member': memberId } : {}),
        },
        body: json ? JSON.stringify(json) : file,
      })
    } catch (error) {
      if (signal?.aborted) throw error
      throw unavailable()
    }
    if (response.redirected) throw invalidResponse()
    const mediaType = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
    const noStore = /(?:^|,)\s*no-store\s*(?:,|$)/i.test(response.headers.get('Cache-Control') ?? '')
    if (!noStore) throw response.status >= 500 ? unavailable() : invalidResponse()
    if (response.status === 204 && expected === 204) return null
    const body: unknown = mediaType === 'application/json' ? await response.json().catch(() => null) : null
    if (response.status !== expected) {
      const error = record(record(body)?.error)
      if (typeof error?.code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(error.code) &&
          typeof error.message === 'string' && error.message.length <= 256)
        throw new SocialAccountError(error.message, error.code, response.status)
      throw response.status >= 500 ? unavailable() : invalidResponse()
    }
    const data = record(body)
    if (!data) throw invalidResponse()
    return data
  }
}

export function createSocialAccountClient(fetcher: typeof fetch = fetch) {
  const send = createSocialRequest(fetcher)
  const request = (path: string, expected: number, options?: RequestOptions) => send(`/auth/${path}`, expected, options)

  async function getAccount(signal?: AbortSignal) {
    return parseAccount((await request('session', 200, { signal }))?.account)
  }

  async function confirmSignIn() {
    const account = await getAccount()
    if (!account) throw new SocialAccountError('Could not confirm sign-in on this browser. Check that cookies are enabled and try again.', 'SESSION_NOT_CONFIRMED')
    return account
  }

  return {
    async staging(signal?: AbortSignal): Promise<StagingAccount> {
      const data = await request('staging', 200, { signal })
      if (typeof data?.siteKey !== 'string' || !/^[\w-]{1,128}$/.test(data.siteKey)) throw invalidResponse()
      return { siteKey: data.siteKey, account: parseAccount(data.account) }
    },
    getAccount,
    async startCode(purpose: CodePurpose, email: string, challenge: string) {
      const data = await request(`${purpose}/start`, 202, { method: 'POST', json: { email, challenge } })
      if (data?.status !== 'accepted') throw invalidResponse()
    },
    async verifyEmail(input: { email: string; name?: string; code: string; challenge: string }) {
      await request('email/complete', 204, { method: 'POST', json: input })
      return confirmSignIn()
    },
    async signIn(input: { email: string; password: string; remember: boolean; challenge: string }) {
      await request('login', 204, { method: 'POST', json: input })
      return confirmSignIn()
    },
    async recover(input: { email: string; code: string; password: string; challenge: string }) {
      await request('recovery/complete', 204, { method: 'POST', json: input })
    },
    async signOut() {
      await request('logout', 204, { method: 'POST' })
    },
    async setPassword(password: string) {
      await request('password', 204, { method: 'POST', json: { password } })
    },
    async changePassword(currentPassword: string, newPassword: string) {
      await request('password', 204, { method: 'PATCH', json: { currentPassword, newPassword } })
    },
    async sessions(signal?: AbortSignal) {
      const data = await request('sessions', 200, { signal })
      if (!Array.isArray(data?.sessions)) throw invalidResponse()
      return data.sessions.map(parseSession)
    },
    async revokeSession(id: string) {
      if (!sessionId.test(id) || id === 'others') throw invalidResponse()
      await request(`sessions/${id}`, 204, { method: 'DELETE' })
    },
    async revokeOtherSessions() {
      await request('sessions/others', 204, { method: 'DELETE' })
    },
    async deleteAccount(password: string, confirm: string) {
      await request('account', 204, { method: 'DELETE', json: { password, confirm } })
    },
  }
}

export const socialAccount = createSocialAccountClient()
