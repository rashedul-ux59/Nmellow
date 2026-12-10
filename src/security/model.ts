export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'requires_action'
export type TwoFactorMethod = 'authenticator' | 'sms'

export type RecoveryContacts = {
  email: string
  emailVerified: boolean
  phone: string
  phoneVerified: boolean
}

export type TwoFactorState = {
  enabled: boolean
  method: TwoFactorMethod | null
  enabledAt?: string
  backupCodesRemaining: number
}

export type VerificationState = {
  email: VerificationStatus
  phone: VerificationStatus
  identity: VerificationStatus
  identityReference?: string
  identityUpdatedAt?: string
}

export type SecurityAlerts = {
  loginAlerts: boolean
  suspiciousActivityAlerts: boolean
}

export type SecuritySession = {
  id: string
  device: string
  browser: string
  location: string
  ip: string
  lastActiveAt: string
  current: boolean
  status: 'active' | 'signed_out'
}

export type LoginHistoryEntry = {
  id: string
  occurredAt: string
  device: string
  location: string
  ip: string
  result: 'success' | 'blocked' | 'failed'
}

export type SecurityOverview = {
  passwordChangedAt: string
  recovery: RecoveryContacts
  twoFactor: TwoFactorState
  verification: VerificationState
  alerts: SecurityAlerts
  sessions: SecuritySession[]
  loginHistory: LoginHistoryEntry[]
}

export type VerificationChannel = 'email' | 'phone'
export type SecurityChallenge = {
  id: string
  kind: 'password-recovery' | 'verification' | 'two-factor'
  channel: VerificationChannel | TwoFactorMethod
  destination: string
  expiresAt: string
}

export type IdentitySubmission = {
  documentType: 'Passport' | 'Driver license' | 'National identity card'
  confirmationName: string
}

export class SecurityServiceError extends Error {
  constructor(message: string, public field?: string) {
    super(message)
  }
}
