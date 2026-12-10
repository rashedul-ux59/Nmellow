import { appAuth } from '@/lib/app-auth'
import { privateJson, profileFailure, requireProfileUser } from '@/profile/server'
import { relationId } from '@/profile/model'

export async function GET(request: Request) {
  try {
    const user = await requireProfileUser()
    const params = new URL(request.url).searchParams
    const query = (params.get('q') || '').trim().slice(0, 100)
    const payload = await appAuth.payload()
    const result = await payload.find({
      collection: 'profiles', user, overrideAccess: false, depth: 0, limit: 50, sort: 'displayName',
      where: { and: [
        { owner: { not_equals: user.id } },
        ...(query ? [{ or: [{ displayName: { contains: query } }, { username: { contains: query } }] }] : []),
      ] },
      select: { displayName: true, username: true },
    })
    return privateJson({ people: result.docs.map(profile => ({ id: profile.id, name: profile.displayName, username: profile.username })) })
  } catch (error) { return profileFailure(error) }
}
