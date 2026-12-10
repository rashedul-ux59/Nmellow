import {
  createDemoAuthService,
  DEMO_ACCOUNT_EXISTS_MESSAGE,
  DEMO_PRIMARY_CREDENTIALS,
  DEMO_VERIFICATION_CODE,
  DemoServiceError,
  type DemoSocialProvider,
} from '@/demo/authService'
import { DEMO_MODE } from '@/demo/config'

export type SocialProvider = DemoSocialProvider

export class AuthApiError extends Error {
  fieldErrors: Record<string, string>
  status: number
  code?: string

  constructor(message: string, fieldErrors: Record<string, string> = {}, status = 0, code?: string) {
    super(message)
    this.name = 'AuthApiError'
    this.fieldErrors = fieldErrors
    this.status = status
    this.code = code
  }
}

function service() {
  return createDemoAuthService(window.localStorage)
}

async function demoCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof DemoServiceError) {
      throw new AuthApiError(error.message, error.fieldErrors, error.status, error.code)
    }
    throw new AuthApiError('The demo service could not complete this request. Please try again.')
  }
}

export const isDemoAuth = DEMO_MODE
export const demoVerificationCode = DEMO_VERIFICATION_CODE
export const demoCredentials = DEMO_PRIMARY_CREDENTIALS
export const duplicateEmailMessage = DEMO_ACCOUNT_EXISTS_MESSAGE

export async function signUp(input: {
  name: string
  countryCode: string
  phoneNumber: string
  email: string
  password: string
}) {
  return demoCall(() => service().signUp(input))
}

export async function signIn(email: string, password: string, remember: boolean) {
  return demoCall(() => service().signIn(email, password, remember))
}

export async function getSession() {
  return demoCall(() => service().getSession())
}

export async function signOut() {
  return demoCall(() => service().signOut())
}

export async function verifyEmail(challengeId: string, code: string) {
  return demoCall(() => service().verifyEmail(challengeId, code))
}

export async function resendVerification(challengeId: string) {
  return demoCall(() => service().resendVerification(challengeId))
}

export async function changeVerificationEmail(challengeId: string, email: string) {
  return demoCall(() => service().changeVerificationEmail(challengeId, email))
}

export async function requestPasswordReset(email: string) {
  return demoCall(() => service().requestPasswordReset(email))
}

export async function resetPassword(resetToken: string, password: string) {
  return demoCall(() => service().resetPassword(resetToken, password))
}

export async function startSocialAuth(provider: SocialProvider, mode: 'sign-in' | 'sign-up') {
  return demoCall(() => service().startSocialAuth(provider, mode))
}

export async function checkUsernameAvailability(username: string, _excludeProfileId?: string) {
  return demoCall(() => service().checkUsernameAvailability(username))
}

export function markPersonalProfileComplete() {
  service().clearOnboarding()
}

export function requirePersonalProfileSetup() {
  service().requireOnboarding()
}

export async function startProfileVerification(
  _profileId: string,
  _type: 'identity' | 'payment',
): Promise<{ status: 'pending' | 'requires_action' | 'verified' }> {
  return demoCall(() => service().startProfileVerification())
}
