import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDemoAuthService,
  DEMO_ACCOUNT_EXISTS_MESSAGE,
  DEMO_PRIMARY_CREDENTIALS,
  DEMO_VERIFICATION_CODE,
  DemoServiceError,
} from '../src/demo/authService.ts'

function memoryStorage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const immediate = async () => {}

test('predefined duplicate identities are detected only when signup is submitted', async () => {
  const service = createDemoAuthService(memoryStorage(), { wait: immediate })
  await assert.rejects(
    service.signUp({ name: 'Duplicate', email: DEMO_PRIMARY_CREDENTIALS.email, password: DEMO_PRIMARY_CREDENTIALS.password }),
    error => error instanceof DemoServiceError && error.code === 'account_exists' && error.message === DEMO_ACCOUNT_EXISTS_MESSAGE,
  )
})

test('demo signup requires the OTP before creating a persistent demo session', async () => {
  const storage = memoryStorage()
  const service = createDemoAuthService(storage, { wait: immediate })
  const signup = await service.signUp({ name: 'New Demo', email: 'new@example.com', password: 'DemoPass1' })
  await assert.rejects(service.getSession(), error => error instanceof DemoServiceError)
  await assert.rejects(service.verifyEmail(signup.challengeId, '000000'), error => error instanceof DemoServiceError && error.code === 'invalid_code')
  assert.deepEqual(await service.verifyEmail(signup.challengeId, DEMO_VERIFICATION_CODE), { verified: true })
  assert.equal((await service.getSession()).user.email, 'new@example.com')
})

test('expired OTPs and password reset tokens fail without external services', async () => {
  const storage = memoryStorage()
  let now = 1_000
  const service = createDemoAuthService(storage, { now: () => now, wait: immediate })
  const signup = await service.signUp({ name: 'Expiry Demo', email: 'expiry@example.com', password: 'DemoPass1' })
  now += 10 * 60_000 + 1
  await assert.rejects(service.verifyEmail(signup.challengeId, DEMO_VERIFICATION_CODE), error => error instanceof DemoServiceError && error.code === 'expired')
  const reset = await service.requestPasswordReset(DEMO_PRIMARY_CREDENTIALS.email)
  now += 30 * 60_000 + 1
  await assert.rejects(service.resetPassword(reset.resetToken, 'NewDemoPass1'), error => error instanceof DemoServiceError && error.code === 'expired')
})

test('demo risk throttling blocks repeated rapid signup submissions locally', async () => {
  const service = createDemoAuthService(memoryStorage(), { now: () => 1_000, wait: immediate })
  for (let index = 0; index < 6; index++) {
    await service.signUp({ name: `Demo ${index}`, email: `demo-${index}@example.com`, password: 'DemoPass1' })
  }
  await assert.rejects(
    service.signUp({ name: 'Rate Limited', email: 'limited@example.com', password: 'DemoPass1' }),
    error => error instanceof DemoServiceError && error.code === 'rate_limited' && error.status === 429,
  )
})

test('returning login, logout, recovery, social login, and verification stay interactive', async () => {
  const storage = memoryStorage()
  const service = createDemoAuthService(storage, { wait: immediate })
  const signedIn = await service.signIn(DEMO_PRIMARY_CREDENTIALS.email, DEMO_PRIMARY_CREDENTIALS.password, true)
  assert.equal(signedIn.user.id, 'demo-personal')
  assert.deepEqual(await service.signOut(), { signedOut: true })
  const reset = await service.requestPasswordReset(DEMO_PRIMARY_CREDENTIALS.email)
  await service.resetPassword(reset.resetToken, 'UpdatedDemo1')
  assert.equal((await service.signIn(DEMO_PRIMARY_CREDENTIALS.email, 'UpdatedDemo1', false)).user.id, 'demo-personal')
  assert.equal((await service.startSocialAuth('google', 'sign-up')).demo, true)
  assert.equal((await service.startProfileVerification()).status, 'pending')
})
