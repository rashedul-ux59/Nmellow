import type { EditableProfile } from '@/profile/model'

export type ProfileKind = 'Personal' | 'Creator' | 'Business'
export type VerificationState = 'not_started' | 'pending' | 'requires_action' | 'verified'

export type UserProfile = {
  id: string
  kind: ProfileKind
  displayName: string
  username: string
  bio: string
  photo?: string
  cover?: string
  occupation?: string
  category?: string
  location?: string
  website?: string
  identityStatus: VerificationState
  paymentStatus: VerificationState
  createdAt?: string
  updatedAt?: string
  identityVerifiedAt?: string
  userId?: string
  followerCount?: number
  followingCount?: number
  postCount?: number
  socialLinks?: { label: string; url: string }[]
  editable?: EditableProfile
}

const reservedUsernames = new Set(['admin', 'help', 'nmellow', 'support'])

function accountStorageSuffix() {
  try {
    const session = JSON.parse(window.localStorage.getItem('nmellow:demo-session') || '{}') as { user?: { email?: string } }
    return session.user?.email?.toLowerCase() || 'current'
  } catch {
    return 'current'
  }
}

function profilesKey() {
  return `nmellow:profiles:${accountStorageSuffix()}`
}

function selectedProfileKey() {
  return `nmellow:selected-profile:${accountStorageSuffix()}`
}

function creatorSeedKey() {
  return `nmellow:creator-profile-seeded:${accountStorageSuffix()}`
}

export const defaultPersonalProfile: UserProfile = {
  id: 'personal',
  kind: 'Personal',
  displayName: 'Alex Morgan',
  username: 'alexmorgan',
  bio: 'Product designer exploring calmer technology.',
  occupation: 'Product designer',
  location: 'Portland, Oregon',
  website: 'alexmorgan.design',
  identityStatus: 'not_started',
  paymentStatus: 'not_started',
  createdAt: '2024-09-12T14:30:00.000Z',
  updatedAt: '2026-10-15T04:20:00.000Z',
  userId: 'usr_nm_01J7K8AM4X2P',
}

export const defaultCreatorProfile: UserProfile = {
  id: 'creator-maya-rivera',
  kind: 'Creator',
  displayName: 'Maya Rivera',
  username: 'mayamakes',
  bio: 'Visual storyteller and design educator sharing practical ways to make thoughtful creative work.',
  photo: 'https://images.unsplash.com/photo-1742197433472-1858e4210af7?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  cover: 'https://images.unsplash.com/photo-1613666517563-d19a4585d1fe?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1600',
  occupation: 'Design educator & visual storyteller',
  category: 'Design & Education',
  location: 'Austin, Texas',
  website: 'mayarivera.studio',
  socialLinks: [
    { label: 'Instagram', url: 'instagram.com/mayamakes' },
    { label: 'YouTube', url: 'youtube.com/@mayamakes' },
    { label: 'Newsletter', url: 'mayarivera.studio/notes' },
  ],
  followerCount: 24860,
  followingCount: 418,
  postCount: 96,
  identityStatus: 'verified',
  paymentStatus: 'not_started',
  createdAt: '2023-03-18T16:20:00.000Z',
  updatedAt: '2026-10-18T09:15:00.000Z',
  identityVerifiedAt: '2024-06-08T11:30:00.000Z',
  userId: 'usr_nm_01MAYA8CREATOR',
}

export function loadProfiles(): UserProfile[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(profilesKey()) || '[]') as UserProfile[]
    const personal = stored.find(profile => profile.kind === 'Personal')
    if (personal) {
      const shouldSeedCreator = !stored.some(profile => profile.kind === 'Creator') && window.localStorage.getItem(creatorSeedKey()) !== 'yes'
      window.localStorage.setItem(creatorSeedKey(), 'yes')
      const profiles = [personal, ...(shouldSeedCreator ? [defaultCreatorProfile] : []), ...stored.filter(profile => profile.kind !== 'Personal')]
      if (shouldSeedCreator) window.localStorage.setItem(profilesKey(), JSON.stringify(profiles))
      return profiles
    }
  } catch {
    // Fall through to the required personal profile.
  }
  window.localStorage.setItem(creatorSeedKey(), 'yes')
  const profiles = [defaultPersonalProfile, defaultCreatorProfile]
  window.localStorage.setItem(profilesKey(), JSON.stringify(profiles))
  return profiles
}

export function saveProfiles(profiles: UserProfile[]) {
  const personal = profiles.find(profile => profile.kind === 'Personal') || defaultPersonalProfile
  const creator = profiles.find(profile => profile.kind === 'Creator')
  const businesses = profiles.filter(profile => profile.kind === 'Business')
  const normalized = [personal, ...(creator ? [creator] : []), ...businesses]
  window.localStorage.setItem(profilesKey(), JSON.stringify(normalized))
  return normalized
}

export function loadSelectedProfileId(profiles = loadProfiles()) {
  const selected = window.localStorage.getItem(selectedProfileKey())
  return profiles.some(profile => profile.id === selected) ? selected! : profiles[0].id
}

export function saveSelectedProfileId(profileId: string) {
  window.localStorage.setItem(selectedProfileKey(), profileId)
}

export function normalizeUsername(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20)
}

export function isUsernameAvailable(username: string, profiles: UserProfile[], excludeId?: string) {
  const normalized = normalizeUsername(username)
  if (!/^[a-z][a-z0-9._]{2,19}$/.test(normalized) || reservedUsernames.has(normalized)) return false
  return !profiles.some(profile => profile.id !== excludeId && profile.username.toLowerCase() === normalized)
}

export function suggestUsername(displayName: string, profiles: UserProfile[], excludeId?: string) {
  const base = normalizeUsername(displayName).replace(/[._]/g, '') || 'profile'
  const prefixed = /^[a-z]/.test(base) ? base : `profile${base}`
  let candidate = prefixed.slice(0, 20)
  let suffix = 2
  while (!isUsernameAvailable(candidate, profiles, excludeId)) {
    const ending = String(suffix++)
    candidate = `${prefixed.slice(0, 20 - ending.length)}${ending}`
  }
  return candidate
}

export function profileInitials(profile: UserProfile) {
  return profile.displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'NM'
}
