import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('signup performs no typing-time or public email availability checks', async () => {
  const [experience, client, route] = await Promise.all([
    read('src/nmellow/AuthExperience.tsx'),
    read('src/nmellow/authClient.ts'),
    read('src/app/(frontend)/api/app-auth/route.ts'),
  ])
  assert.doesNotMatch(experience, /checkEmailAvailability|emailState|Email is available|Checking email availability/)
  assert.doesNotMatch(client, /checkEmailAvailability|email-availability/)
  assert.doesNotMatch(route, /check-email|available:/)
})

test('duplicate account state is a submit-only modal with the required actions', async () => {
  const experience = await read('src/nmellow/AuthExperience.tsx')
  assert.match(experience, /failure\.code === 'account_exists'/)
  assert.match(experience, /className="duplicate-account-dialog" role="dialog" aria-modal="true"/)
  assert.match(experience, /<h2 id="duplicate-account-title">Account already registered<\/h2>/)
  assert.match(experience, />Log In</)
  assert.match(experience, />Use Another Email</)
  assert.doesNotMatch(experience, /serverErrors\.accountExists|duplicate-account-actions/)
})

test('demo mode has no Turnstile, CAPTCHA, auth API URL, or secret requirement', async () => {
  const files = await Promise.all([
    read('src/demo/config.ts'),
    read('src/demo/authService.ts'),
    read('src/nmellow/authClient.ts'),
  ])
  const source = files.join('\n')
  assert.match(source, /DEMO_MODE = true/)
  assert.doesNotMatch(source, /TURNSTILE|CAPTCHA|NEXT_PUBLIC_AUTH_API_URL|process\.env/)
})

test('profile type selection remains mandatory with exactly three types', async () => {
  const experience = await read('src/nmellow/AuthExperience.tsx')
  const options = experience.match(/const profileTypeOptions[\s\S]*?\n\]/)?.[0] || ''
  assert.deepEqual([...options.matchAll(/kind: '(Personal|Creator|Business)'/g)].map(match => match[1]), ['Personal', 'Creator', 'Business'])
  assert.match(experience, /canContinue=\{selected !== null\}/)
})
