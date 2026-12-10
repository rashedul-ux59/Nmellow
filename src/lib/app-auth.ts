import 'server-only'
import { cookies, headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { APP_SESSION_COOKIE } from './app-auth-constants'
import { isAppUser } from '@/access/profile-access'

export function createAppAuth(collection: 'users') {
  const payload = () => getPayload({ config })

  async function currentUser() {
    const token = (await cookies()).get(APP_SESSION_COOKIE)?.value
    if (!token) return null
    try {
      const { user } = await (await payload()).auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
      return isAppUser(user) && user.collection === collection ? user : null
    } catch { return null }
  }

  async function login(email: string, password: string, remember = true) {
    const result = await (await payload()).login({ collection, data: { email, password }, overrideAccess: false })
    if (!result.token || !result.user) throw new Error('Sign-in could not be completed.')
    const incoming = await headers()
    const secure = incoming.get('x-forwarded-proto') === 'https' || process.env.NODE_ENV === 'production'
    ;(await cookies()).set(APP_SESSION_COOKIE, result.token, {
      httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', path: '/',
      ...(remember ? { maxAge: 60 * 60 * 24 * 7 } : {}),
    })
    return result.user
  }

  async function logout() {
    ;(await cookies()).delete(APP_SESSION_COOKIE)
  }

  return { currentUser, login, logout, payload }
}

export const appAuth = createAppAuth('users')
