import { createSocialRequest, invalidResponse, record, SocialAccountError, socialApiRoot } from './accountClient.ts'
import type { ProfileKind } from '../profileStore'

export const profileKinds = ['Personal', 'Creator', 'Business'] as const satisfies readonly ProfileKind[]
export const profileLimits = { name: 80, bio: 2000, category: 100, links: 5, label: 80, url: 2048 } as const
export const profileImageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxImageBytes = 5 * 1024 * 1024
const handle = /^[a-z][a-z0-9._]{2,19}$/
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
export const isKind = (value: unknown): value is ProfileKind => profileKinds.some(kind => kind === value)

export type ProfileImageSlot = 'photo' | 'cover'
export type ProfileDetails = {
  displayName: string
  username: string
  bio: string
  category: string
  links: { label: string; url: string }[]
  visibility: 'private' | 'public'
  discoverable: boolean
}
export type SocialProfile = ProfileDetails & {
  id: string
  publicId: string
  kind: ProfileKind
  photoUrl: string | null
  coverUrl: string | null
}
export type OwnedProfiles = {
  profiles: SocialProfile[]
  activeProfile: SocialProfile | null
  next: string | null
  canCreate: ProfileKind[]
}

export function validProfileUsername(value: string) {
  return handle.test(value) && !['admin', 'help', 'nmellow', 'support'].includes(value)
}

export function validProfileLink(value: string) {
  if (value.length > profileLimits.url) return false
  try {
    const url = new URL(value)
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
  } catch {
    return false
  }
}

export function profilePath(id: string): `/profiles/${string}` {
  if (!uuid.test(id)) throw invalidResponse()
  return `/profiles/${id}`
}

export function parseProfile(input: unknown, memberId?: string): SocialProfile {
  const { id, publicId, kind, username, displayName, bio, category, links, visibility, discoverable, photoUrl, coverUrl } = record(input) ?? {}
  if (typeof id !== 'string' || !uuid.test(id) || typeof publicId !== 'string' || !/^NM-\d{6,}$/.test(publicId) ||
      (memberId !== undefined && publicId !== memberId) || !isKind(kind) ||
      typeof username !== 'string' || !validProfileUsername(username) || typeof displayName !== 'string' || displayName.length > profileLimits.name ||
      typeof bio !== 'string' || bio.length > profileLimits.bio || typeof category !== 'string' || category.length > profileLimits.category ||
      (visibility !== 'private' && visibility !== 'public') || typeof discoverable !== 'boolean' ||
      !Array.isArray(links) || links.length > profileLimits.links) throw invalidResponse()
  const base = `${socialApiRoot}${profilePath(id)}/images/`
  if ((photoUrl !== null && photoUrl !== `${base}photo`) || (coverUrl !== null && coverUrl !== `${base}cover`)) throw invalidResponse()
  return {
    id, publicId, kind, username, displayName, bio, category, visibility, discoverable, photoUrl, coverUrl,
    links: links.map(link => {
      const { label, url } = record(link) ?? {}
      if (typeof label !== 'string' || typeof url !== 'string' || !validProfileLink(url)) throw invalidResponse()
      return { label, url }
    }),
  }
}

export function createSocialProfileClient(memberId: string, fetcher: typeof fetch = fetch) {
  if (!/^NM-\d{6,}$/.test(memberId)) throw invalidResponse()
  const request = createSocialRequest(fetcher)
  return {
    async owned(after?: string, signal?: AbortSignal): Promise<OwnedProfiles> {
      if (after && !handle.test(after)) throw invalidResponse()
      const result = await request(after ? `/me/profiles?${new URLSearchParams({ after })}` : '/me/profiles', 200, { memberId, signal })
      if (!Array.isArray(result?.profiles) || !Array.isArray(result.canCreate) ||
          (result.next !== null && (typeof result.next !== 'string' || !handle.test(result.next))) ||
          !result.canCreate.every(isKind)) throw invalidResponse()
      const profiles = result.profiles.map(value => parseProfile(value, memberId))
      const activeProfile = result.activeProfile === null ? null : parseProfile(result.activeProfile, memberId)
      if ((!activeProfile && profiles.length) || (result.next && profiles.at(-1)?.username !== result.next)) throw invalidResponse()
      return { profiles, activeProfile, next: result.next, canCreate: result.canCreate }
    },
    async create(kind: ProfileKind, details: ProfileDetails) {
      const result = await request('/profiles', 201, { method: 'POST', json: { ...details, kind }, memberId })
      const profile = parseProfile(result?.profile, memberId)
      if (profile.kind !== kind) throw invalidResponse()
      return profile
    },
    async update(id: string, changes: Partial<ProfileDetails>) {
      const result = await request(profilePath(id), 200, { method: 'PATCH', json: changes, memberId })
      const profile = parseProfile(result?.profile, memberId)
      if (profile.id !== id) throw invalidResponse()
      return profile
    },
    async activate(id: string) {
      profilePath(id) // Validate the profile ID before submitting it.
      await request('/me/active-profile', 204, { method: 'PUT', json: { profileId: id }, memberId })
    },
    async remove(id: string) {
      await request(profilePath(id), 204, { method: 'DELETE', memberId })
    },
    async saveImage(id: string, slot: ProfileImageSlot, file: Blob | null): Promise<string | null> {
      const path = `${profilePath(id)}/images/${slot}` as const
      if (!file) {
        await request(path, 204, { method: 'DELETE', memberId })
        return null
      }
      if (!profileImageTypes.includes(file.type) || file.size < 1 || file.size > maxImageBytes)
        throw new SocialAccountError('Choose a JPEG, PNG, or WebP image up to 5 MB.', 'INVALID_IMAGE')
      const result = await request(path, 201, { method: 'PUT', file, memberId })
      if (result?.url !== `${socialApiRoot}${path}`) throw invalidResponse()
      return result.url
    },
  }
}

export type SocialProfileClient = ReturnType<typeof createSocialProfileClient>
