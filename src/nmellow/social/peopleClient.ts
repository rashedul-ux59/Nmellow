import { createSocialRequest, invalidResponse, record } from './accountClient.ts'
import { isKind, parseProfile, profilePath, validProfileUsername } from './profileClient.ts'
import type { SocialProfile } from './profileClient.ts'

export type ConnectionState = 'received' | 'sent' | 'connected'
export type Person = { profile: SocialProfile; following: boolean; canConnect: boolean; connection: ConnectionState | null }
export type Connection = {
  publicId: string
  direction: ConnectionState
  profile: Pick<SocialProfile, 'id' | 'username' | 'displayName' | 'kind'> | null
}
const isMemberId = (value: unknown): value is string => typeof value === 'string' && /^NM-\d{6,}$/.test(value)
const isHandle = (value: unknown): value is string => typeof value === 'string' && validProfileUsername(value)
const isState = (value: unknown): value is ConnectionState => value === 'received' || value === 'sent' || value === 'connected'

function parsePage<T>(input: unknown, key: string, parse: (value: unknown) => T, cursor: (item: T) => string) {
  const data = record(input)
  const rows = data?.[key]
  if (!Array.isArray(rows) || rows.length > 20) throw invalidResponse()
  const items = rows.map(parse)
  const next = data?.next
  if (next !== null && (typeof next !== 'string' || items.length !== 20 || cursor(items[items.length - 1]) !== next))
    throw invalidResponse()
  return { items, next }
}

export function createPeopleClient(memberId: string, fetcher: typeof fetch = fetch) {
  if (!isMemberId(memberId)) throw invalidResponse()
  const request = createSocialRequest(fetcher)
  function connectionPath(target: string): `/connections/${string}` {
    if (!isMemberId(target) || target === memberId) throw invalidResponse()
    return `/connections/${target}`
  }
  return {
    async discover(q: string, actor?: string, after?: string, signal?: AbortSignal) {
      if (actor) profilePath(actor)
      if (q.length > 80 || (after && !isHandle(after))) throw invalidResponse()
      const params = new URLSearchParams({ q, ...(actor ? { as: actor } : {}), ...(after ? { after } : {}) })
      const response = await request(`/people?${params}`, 200, { memberId, signal })
      return parsePage(response, 'people', (value): Person => {
        const { profile, following, canConnect, connection } = record(value) ?? {}
        const p = parseProfile(profile)
        if (p.publicId === memberId || p.visibility !== 'public' || !p.discoverable || typeof following !== 'boolean' ||
          (!actor && following) || typeof canConnect !== 'boolean' || (connection !== null && !isState(connection)) ||
          (connection && canConnect)) throw invalidResponse()
        return { profile: p, following, canConnect, connection }
      }, item => item.profile.username)
    },
    async follows(actor: string, direction: 'following' | 'followers', after?: string, signal?: AbortSignal) {
      if (after && !isHandle(after)) throw invalidResponse()
      const response = await request(`${profilePath(actor)}/${direction}${after ? `?${new URLSearchParams({ after })}` : ''}`, 200, { memberId, signal })
      return parsePage(response, 'profiles', value => {
        const profile = parseProfile(value)
        if (profile.visibility !== 'public' || profile.publicId === memberId) throw invalidResponse()
        return profile
      }, item => item.username)
    },
    async connections(state: ConnectionState, after?: string, signal?: AbortSignal) {
      if (!isState(state) || (after && !isMemberId(after))) throw invalidResponse()
      const params = new URLSearchParams({ state, ...(after ? { after } : {}) })
      const response = await request(`/connections?${params}`, 200, { memberId, signal })
      return parsePage(response, 'connections', (value): Connection => {
        const { publicId, direction, profile } = record(value) ?? {}
        if (!isMemberId(publicId) || publicId === memberId || direction !== state) throw invalidResponse()
        if (profile === null) return { publicId, direction: state, profile }
        const { id, username, displayName, kind } = record(profile) ?? {}
        if (typeof id !== 'string' || !isHandle(username) || typeof displayName !== 'string' ||
            displayName.length > 80 || !isKind(kind)) throw invalidResponse()
        profilePath(id)
        return { publicId, direction: state, profile: { id, username, displayName, kind } }
      }, item => item.publicId)
    },
    async setFollow(actor: string, target: string, following: boolean) {
      const targetPath = profilePath(target)
      await request(`${profilePath(actor)}/following/${targetPath.slice('/profiles/'.length)}`,
        204, { memberId, method: following ? 'PUT' : 'DELETE' })
    },
    async connect(target: string) {
      const response = await request(connectionPath(target), 200, { memberId, method: 'POST' })
      if (!isState(response?.state)) throw invalidResponse()
      return response.state
    },
    async accept(target: string) {
      const response = await request(connectionPath(target), 200, { memberId, method: 'PUT' })
      if (typeof response?.acceptedAt !== 'number' || !Number.isSafeInteger(response.acceptedAt) || response.acceptedAt <= 0)
        throw invalidResponse()
    },
    async remove(target: string, expected: ConnectionState) {
      if (!isState(expected)) throw invalidResponse()
      await request(`${connectionPath(target)}?${new URLSearchParams({ state: expected })}`, 204, { memberId, method: 'DELETE' })
    },
  }
}
