export type DemoProfileType = 'Personal' | 'Creator' | 'Business'
export type DemoSocialProvider = 'google' | 'apple'

export type DemoUser = {
  id: string
  email: string
  name: string
  username?: string
  profileType: DemoProfileType
  provider?: DemoSocialProvider
}

type DemoAccount = {
  user: DemoUser
  password: string
}

type PendingVerification = {
  challengeId: string
  user: DemoUser
  password: string
  expiresAt: number
  failedAttempts: number
}

type PasswordReset = {
  email: string
  resetToken: string
  expiresAt: number
}

type DemoSession = {
  user: DemoUser
  remember: boolean
  createdAt: number
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export class DemoServiceError extends Error {
  constructor(
    message: string,
    public code: 'account_exists' | 'expired' | 'invalid_code' | 'invalid_credentials' | 'rate_limited',
    public status = 400,
    public fieldErrors: Record<string, string> = {},
  ) {
    super(message)
    this.name = 'DemoServiceError'
  }
}

export const DEMO_VERIFICATION_CODE = '123456'
export const DEMO_ACCOUNT_EXISTS_MESSAGE = 'An account already exists with this email address. Please log in instead.'
export const DEMO_PRIMARY_CREDENTIALS = { email: 'demo@nmellow.com', password: 'Nmellow123!' } as const

export const predefinedDemoAccounts: readonly DemoAccount[] = [
  {
    user: { id: 'demo-personal', email: 'demo@nmellow.com', name: 'Alex Morgan', username: 'alexmorgan', profileType: 'Personal' },
    password: DEMO_PRIMARY_CREDENTIALS.password,
  },
  {
    user: { id: 'demo-creator', email: 'creator@nmellow.com', name: 'Maya Rivera', username: 'mayamakes', profileType: 'Creator' },
    password: DEMO_PRIMARY_CREDENTIALS.password,
  },
  {
    user: { id: 'demo-business', email: 'business@nmellow.com', name: 'Still Form Studio', username: 'stillform', profileType: 'Business' },
    password: DEMO_PRIMARY_CREDENTIALS.password,
  },
]

const keys = {
  accounts: 'nmellow:demo-accounts-v2',
  attempts: 'nmellow:demo-signup-attempts',
  onboarding: 'nmellow:onboarding-required',
  pending: 'nmellow:demo-pending-verification',
  reset: 'nmellow:demo-password-reset',
  session: 'nmellow:demo-session',
} as const

function read<T>(storage: StorageLike, key: string, fallback: T): T {
  try {
    const value = storage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

function write(storage: StorageLike, key: string, value: unknown) {
  storage.setItem(key, JSON.stringify(value))
}

function normalizedEmail(value: string) {
  return value.trim().toLowerCase()
}

export function createDemoAuthService(
  storage: StorageLike,
  options: { now?: () => number; wait?: (milliseconds: number) => Promise<void> } = {},
) {
  const now = options.now ?? Date.now
  const wait = options.wait ?? (milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds)))
  const accounts = () => [...read<DemoAccount[]>(storage, keys.accounts, []), ...predefinedDemoAccounts]
  const findAccount = (email: string) => accounts().find(account => account.user.email === normalizedEmail(email))

  async function simulatedRiskCheck() {
    const cutoff = now() - 60_000
    const recent = read<number[]>(storage, keys.attempts, []).filter(timestamp => timestamp >= cutoff)
    if (recent.length >= 6) {
      await wait(700)
      throw new DemoServiceError('Too many demo signup attempts. Wait a minute and try again.', 'rate_limited', 429)
    }
    write(storage, keys.attempts, [...recent, now()])
    const enhanced = recent.length >= 3
    await wait(enhanced ? 900 : 520)
    return enhanced ? 'enhanced' as const : 'standard' as const
  }

  return {
    async signUp(input: { name: string; email: string; password: string; profileType?: DemoProfileType }) {
      const riskCheck = await simulatedRiskCheck()
      const email = normalizedEmail(input.email)
      if (findAccount(email)) throw new DemoServiceError(DEMO_ACCOUNT_EXISTS_MESSAGE, 'account_exists', 409)
      const challengeId = `demo-challenge-${crypto.randomUUID()}`
      const user: DemoUser = {
        id: `demo-user-${crypto.randomUUID()}`,
        email,
        name: input.name.trim(),
        profileType: input.profileType ?? 'Personal',
      }
      write(storage, keys.pending, {
        challengeId,
        user,
        password: input.password,
        expiresAt: now() + 10 * 60_000,
        failedAttempts: 0,
      } satisfies PendingVerification)
      return { challengeId, riskCheck }
    },

    async verifyEmail(challengeId: string, code: string) {
      await wait(420)
      const pending = read<PendingVerification | null>(storage, keys.pending, null)
      if (!pending || pending.challengeId !== challengeId || pending.expiresAt <= now()) {
        storage.removeItem(keys.pending)
        throw new DemoServiceError('This verification request has expired. Return to sign up and try again.', 'expired', 410)
      }
      if (code !== DEMO_VERIFICATION_CODE) {
        const failedAttempts = pending.failedAttempts + 1
        if (failedAttempts >= 5) {
          storage.removeItem(keys.pending)
          throw new DemoServiceError('Too many incorrect codes. Start signup again.', 'rate_limited', 429)
        }
        write(storage, keys.pending, { ...pending, failedAttempts })
        throw new DemoServiceError('That verification code is incorrect.', 'invalid_code', 400)
      }
      const created = read<DemoAccount[]>(storage, keys.accounts, [])
      if (findAccount(pending.user.email)) throw new DemoServiceError(DEMO_ACCOUNT_EXISTS_MESSAGE, 'account_exists', 409)
      write(storage, keys.accounts, [...created, { user: pending.user, password: pending.password }])
      write(storage, keys.session, { user: pending.user, remember: true, createdAt: now() } satisfies DemoSession)
      storage.setItem(keys.onboarding, 'true')
      storage.removeItem(keys.pending)
      return { verified: true as const }
    },

    async resendVerification(challengeId: string) {
      await wait(480)
      const pending = read<PendingVerification | null>(storage, keys.pending, null)
      if (!pending || pending.challengeId !== challengeId || pending.expiresAt <= now()) {
        storage.removeItem(keys.pending)
        throw new DemoServiceError('This verification request has expired. Return to sign up and try again.', 'expired', 410)
      }
      write(storage, keys.pending, { ...pending, expiresAt: now() + 10 * 60_000, failedAttempts: 0 })
      return { sent: true as const }
    },

    async changeVerificationEmail(challengeId: string, nextEmail: string) {
      await wait(480)
      const pending = read<PendingVerification | null>(storage, keys.pending, null)
      if (!pending || pending.challengeId !== challengeId || pending.expiresAt <= now()) {
        storage.removeItem(keys.pending)
        throw new DemoServiceError('This verification request has expired. Return to sign up and try again.', 'expired', 410)
      }
      const email = normalizedEmail(nextEmail)
      if (findAccount(email)) throw new DemoServiceError(DEMO_ACCOUNT_EXISTS_MESSAGE, 'account_exists', 409)
      const nextChallengeId = `demo-challenge-${crypto.randomUUID()}`
      write(storage, keys.pending, {
        ...pending,
        challengeId: nextChallengeId,
        user: { ...pending.user, email },
        expiresAt: now() + 10 * 60_000,
        failedAttempts: 0,
      })
      return { challengeId: nextChallengeId }
    },

    async signIn(email: string, password: string, remember: boolean) {
      await wait(520)
      const account = findAccount(email)
      if (!account || account.password !== password) {
        throw new DemoServiceError('The email or password is incorrect.', 'invalid_credentials', 401)
      }
      write(storage, keys.session, { user: account.user, remember, createdAt: now() } satisfies DemoSession)
      return { user: account.user }
    },

    async getSession() {
      await wait(160)
      const session = read<DemoSession | null>(storage, keys.session, null)
      if (!session?.user) throw new DemoServiceError('No demo session is active.', 'invalid_credentials', 401)
      return { user: session.user, requiresOnboarding: storage.getItem(keys.onboarding) === 'true' }
    },

    async signOut() {
      await wait(220)
      storage.removeItem(keys.session)
      return { signedOut: true as const }
    },

    async requestPasswordReset(emailValue: string) {
      await wait(520)
      const email = normalizedEmail(emailValue)
      const resetToken = `demo-reset-${crypto.randomUUID()}`
      write(storage, keys.reset, { email, resetToken, expiresAt: now() + 30 * 60_000 } satisfies PasswordReset)
      return { resetToken }
    },

    async resetPassword(resetToken: string, password: string) {
      await wait(520)
      const pending = read<PasswordReset | null>(storage, keys.reset, null)
      if (!pending || pending.resetToken !== resetToken || pending.expiresAt <= now()) {
        storage.removeItem(keys.reset)
        throw new DemoServiceError('This password reset has expired. Request a new one.', 'expired', 410)
      }
      const created = read<DemoAccount[]>(storage, keys.accounts, [])
      const index = created.findIndex(account => account.user.email === pending.email)
      if (index >= 0) created[index] = { ...created[index], password }
      else {
        const predefined = predefinedDemoAccounts.find(account => account.user.email === pending.email)
        if (predefined) created.push({ ...predefined, password })
      }
      write(storage, keys.accounts, created)
      storage.removeItem(keys.reset)
      return { reset: true as const }
    },

    async startSocialAuth(provider: DemoSocialProvider, mode: 'sign-in' | 'sign-up') {
      await wait(560)
      const user: DemoUser = {
        id: `demo-${provider}`,
        email: `${provider}@nmellow.com`,
        name: `${provider === 'google' ? 'Google' : 'Apple'} Demo User`,
        profileType: 'Personal',
        provider,
      }
      write(storage, keys.session, { user, remember: true, createdAt: now() } satisfies DemoSession)
      if (mode === 'sign-up') storage.setItem(keys.onboarding, 'true')
      return { demo: true as const }
    },

    async checkUsernameAvailability(username: string) {
      await wait(180)
      const normalized = username.trim().toLowerCase()
      const taken = new Set([...accounts().map(account => account.user.username).filter(Boolean), 'admin', 'help', 'support', 'nmellow'])
      return { available: !taken.has(normalized) }
    },

    async startProfileVerification() {
      await wait(680)
      return { status: 'pending' as const }
    },

    clearOnboarding() {
      storage.removeItem(keys.onboarding)
    },

    requireOnboarding() {
      storage.setItem(keys.onboarding, 'true')
    },
  }
}
