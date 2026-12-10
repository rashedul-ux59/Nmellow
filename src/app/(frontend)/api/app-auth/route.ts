import { appAuth } from '@/lib/app-auth'
import { DEMO_MODE } from '@/demo/config'
import { checkMutationOrigin, privateJson, ProfileInputError, profileFailure } from '@/profile/server'

export async function GET() {
  if (DEMO_MODE) return privateJson({ user: null, demo: true }, 401)
  const user = await appAuth.currentUser()
  return user ? privateJson({ user: { id: user.id, email: user.email, name: user.name || '' } }) : privateJson({ user: null }, 401)
}

export async function POST(request: Request) {
  try {
    checkMutationOrigin(request)
    const body = await request.json()
    if (!body || typeof body !== 'object' || Object.keys(body).some(key => !['action', 'email', 'password', 'name', 'remember'].includes(key))) throw new ProfileInputError({ form: 'Check the account details.' })
    if (DEMO_MODE) return privateJson({ message: 'Demo authentication is handled by the local demo service.', demo: true }, 503)
    if (body.action === 'sign-out') {
      await appAuth.logout()
      return privateJson({ signedOut: true })
    }
    if (!['sign-in', 'sign-up'].includes(body.action)) throw new ProfileInputError({ form: 'Choose a valid account action.' })
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new ProfileInputError({ email: 'Enter a valid email address.' })
    const password = typeof body.password === 'string' ? body.password : ''
    if (!password || password.length < 8 || password.length > 128) throw new ProfileInputError({ password: 'Use a password between 8 and 128 characters.' })
    if (body.action === 'sign-up') {
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      if (name.length > 80) throw new ProfileInputError({ name: 'Use up to 80 characters.' })
      const payload = await appAuth.payload()
      await payload.create({ collection: 'users', overrideAccess: false, data: { email, password, name } })
    }
    try {
      const user = await appAuth.login(email, password, body.remember !== false)
      return privateJson({ user: { id: user.id, email: user.email, name: user.name || '' } })
    } catch {
      throw new ProfileInputError({ password: 'The email or password is incorrect, or the account is temporarily locked.' }, 401)
    }
  } catch (error) { return profileFailure(error) }
}
