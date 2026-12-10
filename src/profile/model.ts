import type { Media } from '@/payload-types'

export type RecordId = Media['id']
export type Audience = 'everyone' | 'followers' | 'connections' | 'only-me' | 'custom'
export type Detail = { value: string | string[] | null; audience: Audience; customAudience: RecordId[] }
export type DetailKind = 'text' | 'textarea' | 'tags' | 'country' | 'date' | 'religion' | 'gender' | 'pronouns' | 'languages' | 'timezone' | 'url' | 'email' | 'tel'
export type DetailDefinition = { key: string; label: string; kind: DetailKind; placeholder: string; private?: boolean; wide?: boolean; maxLength?: number }
export type ProfileSectionId = 'about' | 'basic' | 'location' | 'work' | 'education' | 'contact' | 'interests'
export type DetailMap = Record<string, Detail>
export type DetailEntry = { id?: string; fields: DetailMap }
export type CropPosition = { x: number; y: number; zoom: number; rotation: 0 | 90 | 180 | 270 }
export type ProfileImage = { value: RecordId | null; audience: Audience; customAudience: RecordId[] }
export type ImageDraft = { url: string; sourceUrl: string; mediaId: RecordId | null; sourceId: RecordId | null; crop: CropPosition; audience: Audience; customAudience: RecordId[] }
export type EditableProfile = {
  cloudId?: RecordId
  legacyId: string
  kind: 'Personal' | 'Creator' | 'Business'
  displayName: string
  username: string
  category?: string
  fields: DetailMap
  work: DetailEntry[]
  education: DetailEntry[]
  otherLinks: DetailEntry[]
  photo: ImageDraft
  cover: ImageDraft
  updatedAt?: string
}

export const audienceOptions: { value: Audience; label: string; description: string }[] = [
  { value: 'everyone', label: 'Everyone', description: 'Anyone visiting your profile' },
  { value: 'followers', label: 'Followers', description: 'People who follow you' },
  { value: 'connections', label: 'Connections', description: 'Your accepted connections' },
  { value: 'only-me', label: 'Only Me', description: 'Visible only to you' },
  { value: 'custom', label: 'Custom', description: 'Only the people you choose' },
]

export const aboutFields: DetailDefinition[] = [
  { key: 'bio', label: 'Bio', kind: 'textarea', placeholder: 'A little about who you are and what matters to you.', wide: true, maxLength: 1000 },
  { key: 'personalMotto', label: 'Personal Motto', kind: 'text', placeholder: 'A few words you live by' },
  { key: 'currentFocus', label: 'Current Focus', kind: 'text', placeholder: 'What has your attention right now?' },
  { key: 'currentlyLearning', label: 'Currently Learning', kind: 'text', placeholder: 'Something you’re curious about' },
  { key: 'languages', label: 'Languages', kind: 'languages', placeholder: 'Search or add languages' },
]
export const basicFields: DetailDefinition[] = [
  { key: 'fullName', label: 'Full Name', kind: 'text', placeholder: 'Your full name', private: true },
  { key: 'nickname', label: 'Nickname', kind: 'text', placeholder: 'What your friends call you' },
  { key: 'dateOfBirth', label: 'Date of Birth', kind: 'date', placeholder: '', private: true },
  { key: 'gender', label: 'Gender', kind: 'gender', placeholder: 'Choose or describe your gender', private: true },
  { key: 'pronouns', label: 'Pronouns', kind: 'pronouns', placeholder: 'Choose or add your pronouns', private: true },
  { key: 'religion', label: 'Religion', kind: 'religion', placeholder: 'Search religions and beliefs', private: true },
  { key: 'nationality', label: 'Nationality', kind: 'country', placeholder: 'Search countries and territories', private: true },
  { key: 'occupation', label: 'Occupation', kind: 'text', placeholder: 'What you do or how you spend your days' },
]
export const locationFields: DetailDefinition[] = [
  { key: 'country', label: 'Country', kind: 'country', placeholder: 'Search countries and territories', private: true },
  { key: 'currentCity', label: 'Current City', kind: 'text', placeholder: 'Where you’re based', private: true },
  { key: 'hometown', label: 'Hometown', kind: 'text', placeholder: 'Where your story began', private: true },
  { key: 'placesLived', label: 'Places Lived', kind: 'tags', placeholder: 'Add a city or place', private: true },
  { key: 'timeZone', label: 'Time Zone', kind: 'timezone', placeholder: 'Search time zones', private: true, wide: true },
]
export const workFields: DetailDefinition[] = [
  { key: 'currentPosition', label: 'Current Position', kind: 'text', placeholder: 'Your role or position' },
  { key: 'company', label: 'Company/Organization', kind: 'text', placeholder: 'Where you work or contribute' },
  { key: 'previousExperience', label: 'Previous Experience', kind: 'textarea', placeholder: 'The work and experiences that shaped you', wide: true },
  { key: 'skills', label: 'Skills & Expertise', kind: 'tags', placeholder: 'Add a skill or area of expertise', wide: true },
  { key: 'achievements', label: 'Achievements', kind: 'tags', placeholder: 'Add an achievement' },
  { key: 'projects', label: 'Projects', kind: 'tags', placeholder: 'Add a project' },
]
export const educationFields: DetailDefinition[] = [
  { key: 'institution', label: 'Institution', kind: 'text', placeholder: 'School, university, or learning community', wide: true },
  { key: 'degree', label: 'Degree/Qualification', kind: 'text', placeholder: 'Degree, certificate, or qualification' },
  { key: 'fieldOfStudy', label: 'Field of Study', kind: 'text', placeholder: 'What you studied or explored' },
]
export const contactFields: DetailDefinition[] = [
  { key: 'website', label: 'Website', kind: 'url', placeholder: 'https://yourwebsite.com' },
  { key: 'portfolio', label: 'Portfolio', kind: 'url', placeholder: 'https://yourwork.com' },
  { key: 'publicContactEmail', label: 'Public Contact Email', kind: 'email', placeholder: 'An email you choose to share', private: true },
  { key: 'phone', label: 'Phone', kind: 'tel', placeholder: '+1 555 123 4567', private: true },
  { key: 'linkedin', label: 'LinkedIn', kind: 'url', placeholder: 'https://linkedin.com/in/yourname' },
  { key: 'instagram', label: 'Instagram', kind: 'url', placeholder: 'https://instagram.com/yourname' },
  { key: 'facebook', label: 'Facebook', kind: 'url', placeholder: 'https://facebook.com/yourname' },
  { key: 'youtube', label: 'YouTube', kind: 'url', placeholder: 'https://youtube.com/@yourchannel' },
  { key: 'github', label: 'GitHub', kind: 'url', placeholder: 'https://github.com/yourname' },
]
export const linkFields: DetailDefinition[] = [
  { key: 'label', label: 'Link Name', kind: 'text', placeholder: 'What would you like to call this link?' },
  { key: 'url', label: 'Link', kind: 'url', placeholder: 'https://' },
]
export const interestFields: DetailDefinition[] = [
  { key: 'interests', label: 'Interests', kind: 'tags', placeholder: 'Add a topic you care about', wide: true },
  { key: 'hobbies', label: 'Hobbies', kind: 'tags', placeholder: 'What do you enjoy doing?' },
  { key: 'favoriteBooks', label: 'Favorite Books', kind: 'tags', placeholder: 'Add a book or author' },
  { key: 'moviesTv', label: 'Movies/TV Shows', kind: 'tags', placeholder: 'Add a film or show' },
  { key: 'music', label: 'Music', kind: 'tags', placeholder: 'Artists, albums, or genres' },
  { key: 'games', label: 'Games', kind: 'tags', placeholder: 'Add a game you enjoy' },
  { key: 'quotes', label: 'Quotes', kind: 'tags', placeholder: 'Words worth keeping close', wide: true },
  { key: 'causes', label: 'Causes & Activities', kind: 'tags', placeholder: 'What you support or take part in', wide: true },
]
export const personalFields = [...aboutFields, ...basicFields, ...locationFields, ...contactFields, ...interestFields]
export const profileSections: { id: ProfileSectionId; title: string; description: string; icon: 'user' | 'info' | 'globe' | 'briefcase' | 'file' | 'link' | 'heart'; fields: DetailDefinition[] }[] = [
  { id: 'about', title: 'About Me', description: 'A few things that make you, you.', icon: 'user', fields: aboutFields },
  { id: 'basic', title: 'Basic Info', description: 'Share the details you feel comfortable sharing.', icon: 'info', fields: basicFields },
  { id: 'location', title: 'Location', description: 'The places that are part of your story.', icon: 'globe', fields: locationFields },
  { id: 'work', title: 'Work Experience', description: 'What you do, make, and contribute.', icon: 'briefcase', fields: workFields },
  { id: 'education', title: 'Education', description: 'Learning comes in many forms.', icon: 'file', fields: educationFields },
  { id: 'contact', title: 'Contact', description: 'Give people a thoughtful way to reach you.', icon: 'link', fields: contactFields },
  { id: 'interests', title: 'Interests', description: 'Find your people through the things you love.', icon: 'heart', fields: interestFields },
]

export function emptyDetail(definition: Pick<DetailDefinition, 'kind' | 'private'>): Detail {
  return { value: definition.kind === 'tags' || definition.kind === 'languages' ? [] : '', audience: definition.private ? 'only-me' : 'everyone', customAudience: [] }
}
export function createEntry(definitions: DetailDefinition[]): DetailEntry {
  return { fields: Object.fromEntries(definitions.map(field => [field.key, emptyDetail(field)])) }
}
export function emptyImage(): ImageDraft {
  return { url: '', sourceUrl: '', mediaId: null, sourceId: null, crop: { x: 50, y: 50, zoom: 1, rotation: 0 }, audience: 'everyone', customAudience: [] }
}
export function detailText(detail?: Partial<Detail> | null): string {
  return typeof detail?.value === 'string' ? detail.value : ''
}
export function relationId(value: unknown): RecordId | null {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string') return value.id
  return null
}
