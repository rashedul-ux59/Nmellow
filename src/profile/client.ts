import type { UserProfile } from '@/nmellow/profileStore'
import { detailText, emptyDetail, emptyImage, personalFields, type EditableProfile, type RecordId } from './model'

export class ProfileRequestError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) { super(message) }
}
export async function profileRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try { response = await fetch(path, { cache: 'no-store', credentials: 'include', ...init }) }
  catch { throw new ProfileRequestError('You’re not connected right now. Your draft is still here; try again when you’re back online.', 0) }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new ProfileRequestError(result.message || 'This request could not be completed. Please try again.', response.status, result.fieldErrors || {})
  return result as T
}
export function legacyToEditable(profile: UserProfile): EditableProfile {
  if (profile.editable) return structuredClone(profile.editable)
  const fields = Object.fromEntries(personalFields.map(definition => [definition.key, emptyDetail(definition)]))
  fields.bio.value = profile.bio || ''
  fields.fullName.value = profile.displayName || ''
  fields.occupation.value = profile.occupation || ''
  fields.currentCity.value = profile.location || ''
  fields.website.value = profile.website ? (/^https?:\/\//i.test(profile.website) ? profile.website : `https://${profile.website}`) : ''
  return {
    legacyId: profile.id, kind: profile.kind, displayName: profile.displayName, username: profile.username, category: profile.category || '',
    fields, work: [], education: [], otherLinks: [],
    photo: { ...emptyImage(), url: profile.photo || '', sourceUrl: profile.photo || '' },
    cover: { ...emptyImage(), url: profile.cover || '', sourceUrl: profile.cover || '' },
  }
}
export function editableToLegacy(editable: EditableProfile, original?: UserProfile): UserProfile {
  return {
    ...original,
    id: editable.legacyId, kind: editable.kind, displayName: editable.displayName, username: editable.username,
    bio: detailText(editable.fields.bio), occupation: detailText(editable.fields.occupation),
    location: detailText(editable.fields.currentCity) || detailText(editable.fields.country),
    website: detailText(editable.fields.website),
    photo: editable.photo.url || undefined, cover: editable.cover.url || undefined,
    category: editable.category, updatedAt: editable.updatedAt,
    identityStatus: original?.identityStatus || 'not_started', paymentStatus: original?.paymentStatus || 'not_started',
    editable,
  }
}
export async function uploadProfileImage(file: File): Promise<{ id: RecordId; url: string }> {
  const body = new FormData()
  body.append('file', file)
  return profileRequest('/api/profile/media', { method: 'POST', body })
}
export function rememberAppAccount(user: { id: string; email: string; name?: string }) {
  // Account metadata supports the legacy browser cache; the auth token stays
  // exclusively in the server-issued, HTTP-only app-session cookie.
  window.localStorage.setItem('nmellow:demo-session', JSON.stringify({ user, cloud: true }))
}
