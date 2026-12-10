import type {
  IdentitySubmission, SecurityAlerts, SecurityChallenge, SecurityOverview,
  SecuritySession, TwoFactorMethod, VerificationChannel,
} from './model'

export interface SecurityVerificationService {
  getOverview(): Promise<SecurityOverview>
  requestPasswordRecovery(channel: VerificationChannel): Promise<SecurityChallenge>
  changePassword(input: { currentPassword: string; newPassword: string }): Promise<SecurityOverview>
  updateRecoveryContacts(input: { email: string; phone: string }): Promise<SecurityOverview>
  requestVerification(channel: VerificationChannel): Promise<SecurityChallenge>
  confirmVerification(input: { challengeId: string; code: string }): Promise<SecurityOverview>
  beginTwoFactor(method: TwoFactorMethod): Promise<SecurityChallenge>
  confirmTwoFactor(input: { challengeId: string; code: string }): Promise<SecurityOverview>
  disableTwoFactor(): Promise<SecurityOverview>
  submitIdentityVerification(input: IdentitySubmission): Promise<SecurityOverview>
  updateAlerts(alerts: SecurityAlerts): Promise<SecurityOverview>
  signOutSession(sessionId: string): Promise<SecurityOverview>
  signOutOtherSessions(): Promise<SecurityOverview>
  getSession(sessionId: string): Promise<SecuritySession | null>
}
