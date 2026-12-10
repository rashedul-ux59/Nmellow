import { securityConfig, validatePassword } from './config'
import {
  SecurityServiceError, type IdentitySubmission, type SecurityAlerts, type SecurityChallenge,
  type SecurityOverview, type TwoFactorMethod, type VerificationChannel,
} from './model'
import type { SecurityVerificationService } from './service'

const initialState = (): SecurityOverview => ({
  passwordChangedAt: '2026-09-28T14:20:00.000Z',
  recovery: {
    email: 'alex.recovery@example.com',
    emailVerified: true,
    phone: '+1 503 555 0184',
    phoneVerified: false,
  },
  twoFactor: { enabled: false, method: null, backupCodesRemaining: 0 },
  verification: { email: 'verified', phone: 'unverified', identity: 'unverified' },
  alerts: { loginAlerts: true, suspiciousActivityAlerts: true },
  sessions: [
    { id: 'current-browser', device: 'MacBook Pro', browser: 'Chrome 131', location: 'Portland, Oregon', ip: '192.0.2.24', lastActiveAt: '2026-10-18T16:42:00.000Z', current: true, status: 'active' },
    { id: 'iphone-15', device: 'iPhone 15', browser: 'nmellow for iOS', location: 'Portland, Oregon', ip: '198.51.100.18', lastActiveAt: '2026-10-17T21:08:00.000Z', current: false, status: 'active' },
    { id: 'studio-imac', device: 'Studio iMac', browser: 'Safari 18', location: 'Austin, Texas', ip: '203.0.113.42', lastActiveAt: '2026-10-12T13:31:00.000Z', current: false, status: 'active' },
  ],
  loginHistory: [
    { id: 'login-1', occurredAt: '2026-10-18T16:42:00.000Z', device: 'MacBook Pro · Chrome', location: 'Portland, Oregon', ip: '192.0.2.24', result: 'success' },
    { id: 'login-2', occurredAt: '2026-10-17T21:08:00.000Z', device: 'iPhone 15 · iOS', location: 'Portland, Oregon', ip: '198.51.100.18', result: 'success' },
    { id: 'login-3', occurredAt: '2026-10-15T03:14:00.000Z', device: 'Unknown Windows device', location: 'Denver, Colorado', ip: '203.0.113.91', result: 'blocked' },
    { id: 'login-4', occurredAt: '2026-10-12T13:31:00.000Z', device: 'Studio iMac · Safari', location: 'Austin, Texas', ip: '203.0.113.42', result: 'success' },
    { id: 'login-5', occurredAt: '2026-10-08T09:22:00.000Z', device: 'MacBook Pro · Chrome', location: 'Portland, Oregon', ip: '192.0.2.24', result: 'failed' },
  ],
})

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const wait = () => new Promise(resolve => window.setTimeout(resolve, securityConfig.simulatedLatencyMs))

class LocalSecurityAdapter implements SecurityVerificationService {
  private challenges = new Map<string, SecurityChallenge>()

  private read() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(securityConfig.storageKey) || 'null') as SecurityOverview | null
      return saved ? { ...initialState(), ...saved } : initialState()
    } catch {
      return initialState()
    }
  }

  private write(state: SecurityOverview) {
    window.localStorage.setItem(securityConfig.storageKey, JSON.stringify(state))
    return clone(state)
  }

  private challenge(kind: SecurityChallenge['kind'], channel: SecurityChallenge['channel'], destination: string) {
    const challenge: SecurityChallenge = {
      id: `${kind}-${Date.now()}`,
      kind,
      channel,
      destination,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    }
    this.challenges.set(challenge.id, challenge)
    return challenge
  }

  async getOverview() { await wait(); return clone(this.read()) }

  async requestPasswordRecovery(channel: VerificationChannel) {
    await wait()
    const state = this.read()
    const destination = channel === 'email' ? state.recovery.email : state.recovery.phone
    if (!destination) throw new SecurityServiceError(`Add a recovery ${channel} first.`, channel)
    return this.challenge('password-recovery', channel, destination)
  }

  async changePassword(input: { currentPassword: string; newPassword: string }) {
    await wait()
    if (!input.currentPassword.trim()) throw new SecurityServiceError('Enter the current password used for this local test.', 'currentPassword')
    const error = validatePassword(input.newPassword)
    if (error) throw new SecurityServiceError(error, 'newPassword')
    const state = this.read()
    state.passwordChangedAt = new Date().toISOString()
    return this.write(state)
  }

  async updateRecoveryContacts(input: { email: string; phone: string }) {
    await wait()
    const email = input.email.trim()
    const phone = input.phone.trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SecurityServiceError('Enter a valid recovery email.', 'email')
    if (phone && !/^\+?[0-9 ()-]{8,20}$/.test(phone)) throw new SecurityServiceError('Enter a valid recovery phone number.', 'phone')
    if (!email && !phone) throw new SecurityServiceError('Add at least one recovery contact.')
    const state = this.read()
    state.recovery = {
      email, phone,
      emailVerified: email === state.recovery.email && state.recovery.emailVerified,
      phoneVerified: phone === state.recovery.phone && state.recovery.phoneVerified,
    }
    return this.write(state)
  }

  async requestVerification(channel: VerificationChannel) {
    await wait()
    const state = this.read()
    const destination = channel === 'email' ? state.recovery.email : state.recovery.phone
    if (!destination) throw new SecurityServiceError(`Add a ${channel} before verifying it.`)
    state.verification[channel] = 'pending'
    this.write(state)
    return this.challenge('verification', channel, destination)
  }

  async confirmVerification(input: { challengeId: string; code: string }) {
    await wait()
    const challenge = this.challenges.get(input.challengeId)
    if (!challenge || challenge.kind !== 'verification') throw new SecurityServiceError('This local verification challenge has expired.')
    if (input.code !== securityConfig.challengeCode) throw new SecurityServiceError('Enter the six-digit local test code.', 'code')
    const state = this.read()
    const channel = challenge.channel as VerificationChannel
    state.verification[channel] = 'verified'
    if (channel === 'email') state.recovery.emailVerified = true
    else state.recovery.phoneVerified = true
    this.challenges.delete(input.challengeId)
    return this.write(state)
  }

  async beginTwoFactor(method: TwoFactorMethod) {
    await wait()
    const destination = method === 'authenticator' ? 'Authenticator app' : this.read().recovery.phone
    if (!destination) throw new SecurityServiceError('Add a recovery phone before testing SMS 2FA.')
    return this.challenge('two-factor', method, destination)
  }

  async confirmTwoFactor(input: { challengeId: string; code: string }) {
    await wait()
    const challenge = this.challenges.get(input.challengeId)
    if (!challenge || challenge.kind !== 'two-factor') throw new SecurityServiceError('This local 2FA setup has expired.')
    if (input.code !== securityConfig.challengeCode) throw new SecurityServiceError('Enter the six-digit local test code.', 'code')
    const state = this.read()
    state.twoFactor = { enabled: true, method: challenge.channel as TwoFactorMethod, enabledAt: new Date().toISOString(), backupCodesRemaining: 8 }
    this.challenges.delete(input.challengeId)
    return this.write(state)
  }

  async disableTwoFactor() {
    await wait()
    const state = this.read()
    state.twoFactor = { enabled: false, method: null, backupCodesRemaining: 0 }
    return this.write(state)
  }

  async submitIdentityVerification(input: IdentitySubmission) {
    await wait()
    if (input.confirmationName.trim().length < 3) throw new SecurityServiceError('Enter the name shown on the document.', 'confirmationName')
    const state = this.read()
    state.verification.identity = 'pending'
    state.verification.identityReference = `LOCAL-${input.documentType.replace(/\s/g, '').toUpperCase()}-${Date.now().toString().slice(-6)}`
    state.verification.identityUpdatedAt = new Date().toISOString()
    return this.write(state)
  }

  async updateAlerts(alerts: SecurityAlerts) {
    await wait()
    const state = this.read()
    state.alerts = alerts
    return this.write(state)
  }

  async signOutSession(sessionId: string) {
    await wait()
    const state = this.read()
    const session = state.sessions.find(item => item.id === sessionId)
    if (!session) throw new SecurityServiceError('That session is no longer available.')
    if (session.current) throw new SecurityServiceError('Use the main sign-out action for this browser.')
    session.status = 'signed_out'
    return this.write(state)
  }

  async signOutOtherSessions() {
    await wait()
    const state = this.read()
    state.sessions.forEach(session => { if (!session.current) session.status = 'signed_out' })
    return this.write(state)
  }

  async getSession(sessionId: string) {
    await wait()
    return clone(this.read().sessions.find(item => item.id === sessionId) || null)
  }
}

export const mockSecurityService: SecurityVerificationService = new LocalSecurityAdapter()
