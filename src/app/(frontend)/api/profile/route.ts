import type { Profile } from '@/payload-types'
import { appAuth } from '@/lib/app-auth'
import { relationId } from '@/profile/model'
import { checkMutationOrigin, privateJson, ProfileInputError, profileFailure, requireProfileUser, serializeProfile, validateProfileInput } from '@/profile/server'

export async function GET(request: Request) {
  try {
    const payload = await appAuth.payload()
    const params = new URL(request.url).searchParams
    const username = params.get('username')
    if (username !== null) {
      const docs = await payload.find({ collection: 'profiles', overrideAccess: false, depth: 0, limit: 1, select: { username: true }, where: { username: { equals: username.toLowerCase() } } })
      return privateJson({ available: docs.docs.length === 0 || docs.docs[0].id === params.get('exclude') })
    }
    const publicId = params.get('publicId')
    if (publicId) {
      const viewer = await appAuth.currentUser()
      const doc = await payload.findByID({ collection: 'profiles', id: publicId, overrideAccess: false, user: viewer ?? undefined, depth: 1 })
      return privateJson({ profile: serializeProfile(doc) })
    }
    const user = await requireProfileUser()
    const result = await payload.find({ collection: 'profiles', user, overrideAccess: false, where: { owner: { equals: user.id } }, depth: 1, limit: 100 })
    return privateJson({ profiles: result.docs.map(serializeProfile) })
  } catch (error) { return profileFailure(error) }
}

export async function PUT(request: Request) {
  try {
    checkMutationOrigin(request)
    const user = await requireProfileUser()
    const input = validateProfileInput(await request.json())
    const payload = await appAuth.payload()
    const duplicates = await payload.find({
      collection: 'profiles', user, overrideAccess: false, limit: 1, depth: 0, select: { username: true },
      where: { username: { equals: input.data.username } },
    })
    const existing = input.cloudId
      ? await payload.findByID({ collection: 'profiles', id: input.cloudId, user, overrideAccess: false, depth: 0 })
      : (await payload.find({ collection: 'profiles', user, overrideAccess: false, limit: 1, depth: 0, where: { and: [{ owner: { equals: user.id } }, { legacyId: { equals: input.data.legacyId } }] } })).docs[0]
    if (existing && relationId(existing.owner) !== user.id) throw new ProfileInputError({ form: 'This profile could not be found.' }, 404)
    if (duplicates.docs.some(doc => doc.id !== existing?.id)) throw new ProfileInputError({ username: 'That username is already taken. Try another one.' })
    if (existing && (!input.updatedAt || input.updatedAt !== existing.updatedAt)) throw new ProfileInputError({ conflict: 'This profile has newer saved changes. Reload the saved version before editing it.' }, 409)
    const data = input.data as Partial<Profile>
    const doc = existing
      ? await payload.update({ collection: 'profiles', id: existing.id, user, overrideAccess: false, depth: 1, data })
      : await payload.create({ collection: 'profiles', user, overrideAccess: false, depth: 1, data: { ...data, owner: user.id } as Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> })
    return privateJson({ profile: serializeProfile(doc) })
  } catch (error) { return profileFailure(error) }
}
