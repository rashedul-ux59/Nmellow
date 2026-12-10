import 'server-only'
import type { Profile } from '@/payload-types'
import { appAuth } from '@/lib/app-auth'
import {
  audienceOptions, createEntry, educationFields, emptyDetail, emptyImage, linkFields,
  personalFields, relationId, workFields, type Audience, type CropPosition, type Detail,
  type DetailDefinition, type DetailEntry, type DetailMap, type EditableProfile, type ImageDraft,
} from './model'

export class ProfileInputError extends Error {
  constructor(public fieldErrors: Record<string, string>, public status = 400) {
    super(Object.values(fieldErrors)[0] || 'Please check your changes.')
  }
}

export function privateJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
}

export function checkMutationOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const allowed = new Set<string>()
  for (const candidate of [process.env.NEXT_PUBLIC_SITE_URL, process.env.FIGMA_PUBLIC_URL]) {
    if (candidate) { try { allowed.add(new URL(candidate).origin) } catch {} }
  }
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3000')
    allowed.add('http://127.0.0.1:3000')
  }
  if (!origin || !allowed.has(origin)) throw new ProfileInputError({ form: 'This request could not be verified. Refresh the page and try again.' }, 403)
}

export async function requireProfileUser() {
  const user = await appAuth.currentUser()
  if (!user) throw new ProfileInputError({ auth: 'Sign in to your account to save these changes securely.' }, 401)
  return user
}

export function profileFailure(error: unknown) {
  if (error instanceof ProfileInputError) return privateJson({ message: error.message, fieldErrors: error.fieldErrors }, error.status)
  if (error && typeof error === 'object' && 'name' in error && error.name === 'ValidationError') {
    const errors = 'data' in error && error.data && typeof error.data === 'object' && 'errors' in error.data && Array.isArray(error.data.errors) ? error.data.errors : []
    const fields: Record<string, string> = {}
    for (const item of errors) {
      if (item && typeof item.path === 'string') fields[item.path.replace(/^details\./, '')] = typeof item.message === 'string' ? item.message : 'Check this value.'
    }
    return privateJson({ message: 'Please check the highlighted details. Your changes have not been saved.', fieldErrors: fields }, 400)
  }
  return privateJson({ message: 'We couldn’t save these changes. Your draft is still here; please try again.', fieldErrors: { form: 'Please try again in a moment.' } }, 500)
}

type UnknownRecord = Record<string, unknown>
const object = (value: unknown): UnknownRecord => value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : {}

function cleanDetail(value: unknown, definition: DetailDefinition, path: string, errors: Record<string, string>): Detail {
  const raw = object(value)
  const audience = typeof raw.audience === 'string' && audienceOptions.some(option => option.value === raw.audience) ? raw.audience as Audience : definition.private ? 'only-me' : 'everyone'
  if (raw.audience !== undefined && !audienceOptions.some(option => option.value === raw.audience)) errors[path] = 'Choose a valid audience.'
  let result: string | string[] | null = ''
  if (definition.kind === 'tags' || definition.kind === 'languages') {
    if (raw.value !== undefined && !Array.isArray(raw.value)) errors[path] = 'Add each item separately.'
    const values = Array.isArray(raw.value) ? raw.value : []
    if (values.length > 50 || values.some(item => typeof item !== 'string' || item.length > 300)) errors[path] = 'Use up to 50 items, each under 300 characters.'
    result = [...new Set(values.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(Boolean))].slice(0, 50)
  } else {
    if (raw.value !== null && raw.value !== undefined && typeof raw.value !== 'string') errors[path] = 'Enter a text value.'
    result = typeof raw.value === 'string' ? raw.value.trim() : ''
    if (result.length > (definition.maxLength || 2000)) errors[path] = `Use no more than ${definition.maxLength || 2000} characters.`
    if (definition.kind === 'email' && result && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) errors[path] = 'Enter a valid contact email.'
    if (definition.kind === 'url' && result) {
      try {
        const parsed = new URL(/^[a-z]+:/i.test(result) ? result : `https://${result}`)
        if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) throw new Error()
        result = parsed.href
      } catch { errors[path] = 'Enter a valid website address.' }
    }
    if (definition.kind === 'date') {
      if (!result) result = null
      else {
        const day = result.slice(0, 10)
        const date = new Date(`${day}T00:00:00.000Z`)
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day || date.getTime() > Date.now()) errors[path] = 'Choose a valid date in the past.'
        else result = date.toISOString()
      }
    }
  }
  const custom = Array.isArray(raw.customAudience) ? raw.customAudience : []
  if (custom.length > 100 || custom.some(value => !relationId(value))) errors[path] = 'Choose valid people for this audience.'
  return { value: result, audience, customAudience: custom.map(relationId).filter((id): id is string => Boolean(id)).slice(0, 100) }
}

function cleanFields(value: unknown, definitions: DetailDefinition[], prefix: string, errors: Record<string, string>): DetailMap {
  const raw = object(value)
  for (const key of Object.keys(raw)) if (!definitions.some(definition => definition.key === key)) errors[`${prefix}${key}`] = 'This field is not supported.'
  return Object.fromEntries(definitions.map(definition => [definition.key, cleanDetail(raw[definition.key], definition, `${prefix}${definition.key}`, errors)]))
}

function cleanEntries(value: unknown, definitions: DetailDefinition[], prefix: string, errors: Record<string, string>) {
  if (value !== undefined && !Array.isArray(value)) errors[prefix] = 'Check these entries.'
  const entries = Array.isArray(value) ? value : []
  if (entries.length > 20) errors[prefix] = 'Use no more than 20 entries.'
  return entries.slice(0, 20).map((entry, index) => {
    const raw = object(entry)
    return { ...(typeof raw.id === 'string' && raw.id.length < 160 ? { id: raw.id } : {}), fields: cleanFields(raw.fields, definitions, `${prefix}.${index}.`, errors) }
  })
}

function cleanImage(value: unknown, name: string, errors: Record<string, string>) {
  const raw = object(value)
  const detail = cleanDetail({ ...raw, value: '' }, { key: name, label: name, kind: 'text', placeholder: '' }, name, errors)
  const crop = object(raw.crop)
  const position: CropPosition = { x: 50, y: 50, zoom: 1, rotation: 0 }
  for (const key of ['x', 'y', 'zoom'] as const) {
    const min = key === 'zoom' ? 1 : 0
    const max = key === 'zoom' ? 3 : 100
    if (crop[key] !== undefined && (typeof crop[key] !== 'number' || !Number.isFinite(crop[key]) || crop[key] < min || crop[key] > max)) errors[name] = 'Check the image crop.'
    else if (typeof crop[key] === 'number') position[key] = crop[key]
  }
  if (crop.rotation !== undefined && ![0, 90, 180, 270].includes(Number(crop.rotation))) errors[name] = 'Choose a valid image rotation.'
  else if (typeof crop.rotation === 'number') position.rotation = crop.rotation as CropPosition['rotation']
  for (const key of ['mediaId', 'sourceId']) if (raw[key] != null && !relationId(raw[key])) errors[name] = 'Choose a valid uploaded image.'
  return { value: relationId(raw.mediaId), audience: detail.audience, customAudience: detail.customAudience, source: relationId(raw.sourceId), crop: position }
}

export function validateProfileInput(value: unknown) {
  const raw = object(value)
  const errors: Record<string, string> = {}
  const allowed = ['cloudId', 'legacyId', 'kind', 'displayName', 'username', 'category', 'fields', 'work', 'education', 'otherLinks', 'photo', 'cover', 'updatedAt']
  if (Object.keys(raw).some(key => !allowed.includes(key))) errors.form = 'An unsupported profile field was submitted.'
  const displayName = typeof raw.displayName === 'string' ? raw.displayName.trim() : ''
  const username = typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : ''
  if (!displayName || displayName.length > 80) errors.displayName = 'Enter a display name of up to 80 characters.'
  if (!/^[a-z][a-z0-9._]{2,19}$/.test(username) || ['admin', 'help', 'nmellow', 'support'].includes(username)) errors.username = 'Use 3–20 characters, starting with a letter.'
  const kind = raw.kind
  if (!['Personal', 'Creator', 'Business'].includes(String(kind))) errors.form = 'Choose a valid profile.'
  const legacyId = typeof raw.legacyId === 'string' ? raw.legacyId.trim() : ''
  if (!legacyId || legacyId.length > 160) errors.form = 'This profile could not be identified.'
  const details = cleanFields(raw.fields, personalFields, '', errors)
  const work = cleanEntries(raw.work, workFields, 'work', errors)
  const education = cleanEntries(raw.education, educationFields, 'education', errors)
  const otherLinks = cleanEntries(raw.otherLinks, linkFields, 'otherLinks', errors)
  const photo = cleanImage(raw.photo, 'photo', errors)
  const cover = cleanImage(raw.cover, 'cover', errors)
  if (Object.keys(errors).length) throw new ProfileInputError(errors)
  return {
    cloudId: relationId(raw.cloudId), updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    data: {
      legacyId, kind, displayName, username,
      category: typeof raw.category === 'string' ? raw.category.trim().slice(0, 200) : '',
      details, work, education, otherLinks,
      photo: { value: photo.value, audience: photo.audience, customAudience: photo.customAudience },
      cover: { value: cover.value, audience: cover.audience, customAudience: cover.customAudience },
      photoSource: photo.source, coverSource: cover.source,
      photoCrop: photo.crop, coverCrop: cover.crop,
    },
  }
}

const readDetail = (value: unknown, definition: DetailDefinition): Detail => {
  const raw = object(value)
  return {
    value: typeof raw.value === 'string' || Array.isArray(raw.value) ? raw.value as string | string[] : emptyDetail(definition).value,
    audience: audienceOptions.some(option => option.value === raw.audience) ? raw.audience as Audience : emptyDetail(definition).audience,
    customAudience: Array.isArray(raw.customAudience) ? raw.customAudience.map(relationId).filter((id): id is string => Boolean(id)) : [],
  }
}
function readEntries(value: unknown, definitions: DetailDefinition[]): DetailEntry[] {
  return Array.isArray(value) ? value.map(entry => {
    const raw = object(entry), fields = object(raw.fields)
    return { id: typeof raw.id === 'string' ? raw.id : undefined, fields: Object.fromEntries(definitions.map(def => [def.key, readDetail(fields[def.key], def)])) }
  }) : []
}
function readImage(value: unknown, source: unknown, position: unknown): ImageDraft {
  const raw = object(value), image = object(raw.value), original = object(source), crop = object(position)
  return {
    ...emptyImage(), mediaId: relationId(raw.value), sourceId: relationId(source),
    url: typeof image.url === 'string' ? image.url : '',
    sourceUrl: typeof original.url === 'string' ? original.url : typeof image.url === 'string' ? image.url : '',
    audience: audienceOptions.some(option => option.value === raw.audience) ? raw.audience as Audience : 'only-me',
    customAudience: Array.isArray(raw.customAudience) ? raw.customAudience.map(relationId).filter((id): id is string => Boolean(id)) : [],
    crop: { x: typeof crop.x === 'number' ? crop.x : 50, y: typeof crop.y === 'number' ? crop.y : 50, zoom: typeof crop.zoom === 'number' ? crop.zoom : 1, rotation: [0, 90, 180, 270].includes(Number(crop.rotation)) ? crop.rotation as CropPosition['rotation'] : 0 },
  }
}
export function serializeProfile(doc: Profile): EditableProfile {
  const details = object(doc.details)
  return {
    cloudId: doc.id, legacyId: doc.legacyId || doc.id, kind: doc.kind,
    displayName: doc.displayName, username: doc.username, category: doc.category || '',
    fields: Object.fromEntries(personalFields.map(def => [def.key, readDetail(details[def.key], def)])),
    work: readEntries(doc.work, workFields), education: readEntries(doc.education, educationFields), otherLinks: readEntries(doc.otherLinks, linkFields),
    photo: readImage(doc.photo, doc.photoSource, doc.photoCrop), cover: readImage(doc.cover, doc.coverSource, doc.coverCrop),
    updatedAt: doc.updatedAt,
  }
}
