import type { Access, FieldAccess, PayloadRequest, Where } from 'payload'
import type { User } from '@/payload-types'
import { APP_SESSION_COOKIE } from '@/lib/app-auth-constants'
import { relationId } from '@/profile/model'

export const isAppUser = (user: PayloadRequest['user']): user is User & { collection: 'users' } => user?.collection === 'users'
export const appUserOnly: Access = ({ req }) => isAppUser(req.user)
export const ownerOnly: Access = ({ req }) => isAppUser(req.user) ? { owner: { equals: req.user.id } } : false
export const ownerFieldRead: FieldAccess = async ({ req, doc }) => {
  const viewer = await profileViewer(req)
  return Boolean(viewer && relationId(doc?.owner) === viewer.id)
}

// A file request may also carry a CMS cookie; only the isolated app cookie grants
// app-profile access. Payload itself verifies the token and its collection.
export async function profileViewer(req: PayloadRequest): Promise<(User & { collection: 'users' }) | null> {
  if (isAppUser(req.user)) return req.user
  if (req.context.nmellowViewer) return req.context.nmellowViewer as Promise<(User & { collection: 'users' }) | null>
  const task = (async () => {
    const token = (req.headers.get('cookie') || '').split(';').map(part => part.trim()).find(part => part.startsWith(`${APP_SESSION_COOKIE}=`))?.slice(APP_SESSION_COOKIE.length + 1)
    if (!token) return null
    try {
      const { user } = await req.payload.auth({ headers: new Headers({ Authorization: `JWT ${decodeURIComponent(token)}` }) })
      return isAppUser(user) ? user : null
    } catch { return null }
  })()
  req.context.nmellowViewer = task
  return task
}

async function visibilityContext(req: PayloadRequest, owner: string, viewer: User & { collection: 'users' }) {
  const key = `nmellowVisibility:${viewer.id}:${owner}`
  if (req.context[key]) return req.context[key] as Promise<{ follows: boolean; connected: boolean; profiles: string[] }>
  const task = (async () => {
    const [relations, profiles] = await Promise.all([
      req.payload.find({
        collection: 'profile-relationships', user: viewer, overrideAccess: false, depth: 0, limit: 10,
        where: { or: [
          { and: [{ actor: { equals: viewer.id } }, { target: { equals: owner } }] },
          { and: [{ actor: { equals: owner } }, { target: { equals: viewer.id } }] },
        ] },
      }),
      req.payload.find({ collection: 'profiles', user: viewer, overrideAccess: false, depth: 0, limit: 100, where: { owner: { equals: viewer.id } }, select: { username: true } }),
    ])
    return {
      follows: relations.docs.some(item => item.kind === 'follow' && relationId(item.actor) === viewer.id),
      connected: relations.docs.some(item => item.kind === 'connection' && item.accepted),
      profiles: profiles.docs.map(item => item.id),
    }
  })()
  req.context[key] = task
  return task
}

export const detailValueRead: FieldAccess = async ({ req, doc, siblingData }) => {
  const owner = relationId(doc?.owner)
  const audience = siblingData?.audience || 'only-me'
  const custom = Array.isArray(siblingData?.customAudience) ? siblingData.customAudience.map(relationId).filter(Boolean) : []
  const viewer = await profileViewer(req)
  if (viewer && owner === viewer.id) return true
  if (audience === 'everyone') return true
  if (!owner || !viewer || audience === 'only-me') return false
  const context = await visibilityContext(req, owner, viewer)
  if (audience === 'followers') return context.follows
  if (audience === 'connections') return context.connected
  if (audience === 'custom') return context.profiles.some(id => custom.includes(id))
  return false
}

export const mediaRead: Access = async ({ req }) => {
  const viewer = await profileViewer(req)
  const publicMedia: Where = { or: [
    { owner: { exists: false } },
    { owner: { equals: null } },
    { audience: { equals: 'everyone' } },
  ] }
  if (!viewer) return publicMedia
  const [relations, profiles] = await Promise.all([
    req.payload.find({ collection: 'profile-relationships', user: viewer, overrideAccess: false, depth: 0, pagination: false, where: { or: [{ actor: { equals: viewer.id } }, { target: { equals: viewer.id } }] } }),
    req.payload.find({ collection: 'profiles', user: viewer, overrideAccess: false, depth: 0, limit: 100, where: { owner: { equals: viewer.id } }, select: { username: true } }),
  ])
  const followed = relations.docs.filter(item => item.kind === 'follow' && relationId(item.actor) === viewer.id).map(item => relationId(item.target))
  const connected = relations.docs.filter(item => item.kind === 'connection' && item.accepted).map(item => relationId(item.actor) === viewer.id ? relationId(item.target) : relationId(item.actor))
  return { or: [
    publicMedia, { owner: { equals: viewer.id } },
    { and: [{ audience: { equals: 'followers' } }, { owner: { in: followed } }] },
    { and: [{ audience: { equals: 'connections' } }, { owner: { in: connected } }] },
    { and: [{ audience: { equals: 'custom' } }, { customAudience: { in: profiles.docs.map(profile => profile.id) } }] },
  ] }
}
