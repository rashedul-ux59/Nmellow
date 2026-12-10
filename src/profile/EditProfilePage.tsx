'use client'

import { NmTextarea, NmInput } from '@/nmellow/design-system/nm-Input'
import Image from 'next/image'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Icon } from '@/nmellow/icons'
import { profileInitials, type UserProfile } from '@/nmellow/profileStore'
import { topicTaxonomy } from '@/nmellow/topics'
import { AudienceSelector } from './AudienceSelector'
import { ImageCropDialog } from './ImageCropDialog'
import { ProfileAccountDialog } from './ProfileAccountDialog'
import { editableToLegacy, legacyToEditable, ProfileRequestError, profileRequest, uploadProfileImage } from './client'
import {
  createEntry, detailText, educationFields, emptyDetail, emptyImage, linkFields, personalFields,
  profileSections, workFields, type CropPosition, type Detail, type DetailDefinition,
  type DetailEntry, type EditableProfile, type ImageDraft, type ProfileSectionId, type RecordId,
} from './model'
import { countryOptions, genderOptions, languageOptions, pronounOptions, religionOptions, timeZoneOptions } from './options'
import { Button, controlClass, Dialog, DiscardChangesDialog, SearchSelect, TagInput } from './ui'

type Props = { profile: UserProfile; onSave: (profile: UserProfile) => void; onCancel: () => void; onDirtyChange?: (dirty: boolean) => void }
type PendingImage = { file: File; source: File | string }
type CropRequest = { kind: 'photo' | 'cover'; source: string; original: File | string; initial: CropPosition }
type ImageEditResult = { file: File | null; crop: CropPosition; source: File | string | null; removed: boolean }
const fieldId = (path: string) => `profile-field-${path.replace(/\./g, '-')}`
const entry = (fields: DetailDefinition[]): DetailEntry => ({ ...createEntry(fields), id: crypto.randomUUID() })
const withPublicImages = (profile: EditableProfile): EditableProfile => ({
  ...profile,
  photo: { ...profile.photo, audience: 'everyone', customAudience: [] },
  cover: { ...profile.cover, audience: 'everyone', customAudience: [] },
})

export default function EditProfilePage({ profile, onSave, onCancel, onDirtyChange }: Props) {
  const [draft, setDraft] = useState<EditableProfile>(() => withPublicImages(legacyToEditable(profile)))
  const [baseline, setBaseline] = useState(() => JSON.stringify(withPublicImages(legacyToEditable(profile))))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState('')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [activeSection, setActiveSection] = useState<ProfileSectionId>('about')
  const [crop, setCrop] = useState<CropRequest | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [reloadConfirm, setReloadConfirm] = useState(false)
  const [pending, setPending] = useState<Partial<Record<'photo' | 'cover', PendingImage>>>({})
  const objectUrls = useRef(new Set<string>())
  const alive = useRef(true)
  const dirty = JSON.stringify(draft) !== baseline || Object.keys(pending).length > 0
  const closeCrop = useCallback(() => setCrop(null), [])
  const closeAccount = useCallback(() => setAccountOpen(false), [])
  const keepEditing = useCallback(() => { setDiscard(false); setReloadConfirm(false) }, [])

  useEffect(() => {
    alive.current = true
    const controller = new AbortController()
    document.title = 'Edit Profile · nmellow'
    profileRequest<{ profiles: EditableProfile[] }>('/api/profile', { signal: controller.signal })
      .then(result => {
        if (!alive.current) return
        const stored = result.profiles.find(item => item.legacyId === profile.id)
        if (stored) {
          const next = withPublicImages(stored)
          setDraft(next)
          setBaseline(JSON.stringify(next))
        }
      })
      .catch(error => { if (!controller.signal.aborted && error instanceof ProfileRequestError && error.status !== 401) setError('Your saved profile couldn’t be loaded. You can retry without losing any existing data.') })
      .finally(() => { if (alive.current && !controller.signal.aborted) setLoading(false) })
    return () => { alive.current = false; controller.abort(); objectUrls.current.forEach(url => URL.revokeObjectURL(url)) }
  }, [profile.id])
  useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])
  useEffect(() => {
    if (!dirty) return
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty])

  const updateField = (key: string, next: Detail) => {
    setDraft(current => ({ ...current, fields: { ...current.fields, [key]: next } }))
    setSaved(false)
    setErrors(current => { const nextErrors = { ...current }; delete nextErrors[key]; return nextErrors })
  }
  const updateImage = (kind: 'photo' | 'cover', next: ImageDraft) => { setDraft(current => ({ ...current, [kind]: next })); setSaved(false) }
  const newUrl = (file: File) => { const url = URL.createObjectURL(file); objectUrls.current.add(url); return url }
  function openImageEditor(kind: 'photo' | 'cover') {
    const image = draft[kind]
    const source = pending[kind]?.source || image.sourceUrl || image.url
    setCrop({ kind, source: typeof source === 'string' ? source : newUrl(source), original: source || '', initial: image.crop })
  }
  function applyImageEdit(result: ImageEditResult) {
    if (!crop) return
    const kind = crop.kind
    if (result.removed || !result.file || !result.source) {
      removeImage(kind)
      setCrop(null)
      return
    }
    setPending(current => ({ ...current, [kind]: { file: result.file!, source: result.source! } }))
    updateImage(kind, { ...draft[kind], url: newUrl(result.file), crop: result.crop })
    setCrop(null)
  }
  function removeImage(kind: 'photo' | 'cover') {
    updateImage(kind, emptyImage())
    setPending(current => { const next = { ...current }; delete next[kind]; return next })
  }
  function cancel() { if (dirty) setDiscard(true); else onCancel() }
  async function reloadSaved() {
    setReloadConfirm(false); setLoading(true); setError('')
    try {
      const result = await profileRequest<{ profiles: EditableProfile[] }>('/api/profile')
      const stored = result.profiles.find(item => item.legacyId === profile.id)
      if (stored) {
        const next = withPublicImages(stored)
        setDraft(next)
        setBaseline(JSON.stringify(next))
        setPending({})
        setErrors({})
      }
      else setError('There isn’t a saved version for this account yet. Your draft has been kept.')
    } catch (error) { setError(error instanceof Error ? error.message : 'The saved profile could not be loaded.') }
    finally { setLoading(false) }
  }
  async function prepareImage(kind: 'photo' | 'cover') {
    const image = draft[kind]
    const changed = pending[kind]
    if (!changed && (!image.url || image.mediaId)) return { ...image, audience: 'everyone' as const, customAudience: [] }
    const source = changed?.source || image.sourceUrl || image.url
    let sourceId = image.sourceId
    if (source instanceof File) sourceId = (await uploadProfileImage(source)).id
    else if (!sourceId && source) {
      const response = await fetch(source)
      if (!response.ok) throw new Error('This image could not be imported. Please upload it again.')
      const blob = await response.blob()
      sourceId = (await uploadProfileImage(new File([blob], `${kind}-original`, { type: blob.type }))).id
    }
    const file = changed?.file || (source instanceof File ? source : new File([await (await fetch(image.url)).blob()], `${kind}-image`, { type: 'image/webp' }))
    const uploaded = await uploadProfileImage(file)
    return { ...image, mediaId: uploaded.id, sourceId, url: uploaded.url, audience: 'everyone' as const, customAudience: [] }
  }
  async function saveChanges() {
    if (saving || loading) return
    setError(''); setErrors({}); setSaved(false)
    if (!draft.displayName.trim() || !/^[a-z][a-z0-9._]{2,19}$/.test(draft.username)) {
      setErrors({ ...(!draft.displayName.trim() ? { displayName: 'Enter a display name.' } : {}), ...(!/^[a-z][a-z0-9._]{2,19}$/.test(draft.username) ? { username: 'Use 3–20 characters, starting with a letter.' } : {}) })
      document.getElementById(!draft.displayName.trim() ? 'profile-display-name' : 'profile-username')?.focus()
      return
    }
    setSaving(true); setProgress('Saving changes…')
    try {
      await profileRequest('/api/app-auth')
      const [photo, cover] = await Promise.all([prepareImage('photo'), prepareImage('cover')])
      if (Object.keys(pending).length) setProgress('Saving your profile…')
      const result = await profileRequest<{ profile: EditableProfile }>('/api/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...draft, photo, cover }),
      })
      if (!alive.current) return
      setDraft(result.profile); setBaseline(JSON.stringify(result.profile)); setPending({}); setSaved(true)
      onSave(editableToLegacy(result.profile, profile))
    } catch (error) {
      if (!alive.current) return
      if (error instanceof ProfileRequestError && error.status === 401) setAccountOpen(true)
      else {
        setError(error instanceof Error ? error.message : 'Your changes could not be saved.')
        if (error instanceof ProfileRequestError) {
          setErrors(error.fields)
          const sections = profileSections.filter(section => section.fields.some(field => error.fields[field.key]) || Object.keys(error.fields).some(key => key.startsWith(section.id + '.'))).map(section => section.id)
          if (sections[0]) setActiveSection(sections[0])
          const first = Object.keys(error.fields)[0]
          requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus())
        }
      }
    } finally { if (alive.current) { setSaving(false); setProgress('') } }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void saveChanges() }

  function renderDetail(definition: DetailDefinition, value: Detail, update: (next: Detail) => void, path = definition.key) {
    const id = fieldId(path)
    const options = definition.kind === 'country' ? countryOptions : definition.kind === 'timezone' ? timeZoneOptions : definition.kind === 'religion' ? religionOptions : definition.kind === 'gender' ? genderOptions : pronounOptions
    const error = errors[path] || errors[`${path}.value`]
    return <div key={path} className={`min-w-0 ${definition.wide ? 'sm:col-span-2' : ''}`}>
      <div className="mb-2 flex min-h-7 flex-wrap items-center justify-between gap-x-2 gap-y-1"><label htmlFor={id} className="text-sm font-semibold text-nm-body">{definition.label}</label><AudienceSelector label={definition.label} audience={value.audience} customAudience={value.customAudience} onChange={(audience, people) => update({ ...value, audience, customAudience: people })} /></div>
      {definition.kind === 'textarea' ? <div><NmTextarea id={id} value={detailText(value)} rows={definition.key === 'bio' ? 3 : 2} maxLength={definition.maxLength || 2000} placeholder={definition.placeholder} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} onChange={event => update({ ...value, value: event.target.value })} className={`${controlClass} resize-y`} />{definition.key === 'bio' && <div className="mt-1.5 flex justify-between gap-3 text-xs text-nm-muted"><span>Share what feels like you.</span><span>{detailText(value).length}/{definition.maxLength}</span></div>}</div>
        : definition.kind === 'tags' || definition.kind === 'languages' ? <TagInput id={id} label={definition.label} value={Array.isArray(value.value) ? value.value : []} onChange={next => update({ ...value, value: next })} placeholder={definition.placeholder} options={definition.kind === 'languages' ? languageOptions : definition.key === 'interests' ? topicTaxonomy.map(topic => topic.name) : []} />
          : ['country', 'timezone', 'religion', 'gender', 'pronouns'].includes(definition.kind) ? <SearchSelect id={id} label={definition.label} value={detailText(value)} options={options} placeholder={definition.placeholder} onChange={next => update({ ...value, value: next })} allowCustom={definition.kind !== 'timezone' && definition.kind !== 'country'} />
            : <NmInput id={id} value={definition.kind === 'date' ? detailText(value).slice(0, 10) : detailText(value)} type={definition.kind === 'date' ? 'date' : definition.kind === 'email' ? 'email' : definition.kind === 'tel' ? 'tel' : 'text'} inputMode={definition.kind === 'url' ? 'url' : undefined} max={definition.kind === 'date' ? new Date().toISOString().slice(0, 10) : undefined} maxLength={definition.maxLength || 2000} autoComplete={definition.key === 'publicContactEmail' ? 'off' : undefined} placeholder={definition.placeholder} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} onChange={event => update({ ...value, value: event.target.value })} className={controlClass} />}
      {error && <p id={`${id}-error`} className="mb-0 mt-2 text-xs text-nm-danger" role="alert">{error}</p>}
      {definition.key === 'publicContactEmail' && <p className="mb-0 mt-1.5 text-xs leading-relaxed text-nm-muted">Your login email is never filled in here automatically.</p>}
    </div>
  }
  function renderEntries(key: 'work' | 'education' | 'otherLinks', definitions: DetailDefinition[], title: string, action: string) {
    return <div className="space-y-5">
      {draft[key].map((item, index) => <div key={item.id || index} className="rounded-nm-lg border border-nm-line bg-nm-input/40 p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><h3 className="m-0 font-nm-display text-sm font-semibold text-nm-body">{title} {index + 1}</h3><Button variant="quiet" aria-label={`Remove ${title.toLowerCase()} ${index + 1}`} className="!min-h-7 !p-1.5" onClick={() => { setDraft(current => ({ ...current, [key]: current[key].filter((_, position) => position !== index) })); setSaved(false) }}><Icon name="close" size={15} /></Button></div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">{definitions.map(definition => renderDetail(definition, item.fields[definition.key] || emptyDetail(definition), next => {
          setDraft(current => ({ ...current, [key]: current[key].map((row, position) => position === index ? { ...row, fields: { ...row.fields, [definition.key]: next } } : row) })); setSaved(false)
        }, `${key}.${index}.${definition.key}`))}</div>
      </div>)}
      {!draft[key].length && <div className="rounded-nm-lg border border-dashed border-nm-line bg-nm-input/40 px-5 py-7 text-center"><p className="m-0 text-sm text-nm-body">{key === 'work' ? 'Every experience has a place in your story.' : key === 'education' ? 'Add formal education, a course, or a qualification.' : 'A space for any other link you’d like to share.'}</p><p className="mb-0 mt-2 text-xs text-nm-muted">Add as much or as little as you like.</p></div>}
      <Button disabled={draft[key].length >= 20} onClick={() => { setDraft(current => ({ ...current, [key]: [...current[key], entry(definitions)] })); setSaved(false) }}><Icon name="plus" size={16} />{action}</Button>
    </div>
  }
  const activeProfileSection = profileSections.find(section => section.id === activeSection) || profileSections[0]
  return <div className="nm-Page w-full">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
      <div><button type="button" onClick={cancel} className="mb-3 inline-flex items-center gap-2 bg-transparent p-0 text-xs font-medium text-nm-muted enabled:hover:text-nm-teal"><Icon name="arrowLeft" size={14} />Back to Profile</button><h1 className="m-0 font-nm-display text-3xl font-bold tracking-tight text-nm-ink">Edit Profile</h1><p className="mb-0 mt-2 text-sm leading-relaxed text-nm-muted">A little about you. Shared on your terms.</p></div>
      <div className="flex w-full items-center gap-3 sm:w-auto"><span className="hidden text-xs text-nm-muted sm:inline" role="status">{loading ? 'Loading your profile…' : saving ? progress : saved ? 'All changes saved' : dirty ? 'Unsaved changes' : 'Make yourself at home'}</span><Button variant="primary" form="profile-edit-form" type="submit" className="w-full sm:w-auto" disabled={loading || saving || (!dirty && Boolean(draft.cloudId))}>{saving ? <><Icon name="spinner" size={15} tone="inherit" className="button-spinner" />Saving…</> : 'Save Changes'}</Button></div>
    </div>
    <form id="profile-edit-form" onSubmit={submit} className="nm-form-sections min-w-0">
        {saved && <div role="status" className="mb-5 flex items-center gap-3 rounded-nm-md border border-[var(--accent-border-soft)] bg-nm-mint p-4 text-sm text-nm-teal"><Icon name="check" size={19} state="active" /><span>Your profile has been updated. Your audience choices have been saved, too.</span></div>}
        {error && <div role="alert" className="mb-5 rounded-nm-md border border-[var(--danger-line)] bg-nm-danger-bg p-4 text-sm text-nm-danger"><div className="flex items-start gap-3"><span className="mt-0.5"><Icon name="info" size={18} /></span><p className="m-0 flex-1 leading-relaxed">{error}</p></div>{(errors.conflict || error.includes('couldn’t be loaded')) && <Button className="ml-7 mt-3" onClick={() => { if (dirty) setReloadConfirm(true); else void reloadSaved() }}>Load Saved Version</Button>}</div>}
        <fieldset disabled={loading || saving} className="m-0 min-w-0 space-y-5 border-0 p-0">
          <section aria-label="Profile visuals and account identity" className="overflow-visible rounded-nm-xl border border-nm-line bg-nm-surface shadow-sm">
            <div className="cover-image-container relative aspect-[var(--cover-aspect-ratio)] min-h-20 overflow-hidden rounded-t-nm-xl bg-nm-soft sm:min-h-32">
              {draft.cover.url ? <Image src={draft.cover.url} alt="Your cover image preview" fill sizes="(max-width: 1024px) 100vw, 860px" unoptimized={draft.cover.url.startsWith('blob:') || draft.cover.url.startsWith('data:')} className="object-cover" /> : <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-gradient-to-br from-nm-mint via-nm-soft to-nm-page"><span className="absolute -right-12 -top-32 h-80 w-80 rounded-full border border-[var(--accent-decoration)]" /><span className="absolute -right-4 -top-24 h-64 w-64 rounded-full border border-[var(--accent-decoration)]" /></div>}
              <span className="absolute left-5 top-4 rounded-full bg-nm-surface/85 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-nm-muted backdrop-blur-sm">Profile Preview</span>
              <button type="button" onClick={() => openImageEditor('cover')} aria-label="Edit cover image" className="absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--on-image-line)] bg-[var(--safety-overlay)] text-nm-on-primary shadow-[var(--shadow-soft)] backdrop-blur-sm transition-colors enabled:hover:bg-nm-teal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal-bright)]"><Icon name="camera" size={17} tone="inherit" /></button>
            </div>
            <div className="px-5 pb-6 sm:px-7">
              <div className="relative -mt-12 flex flex-wrap items-end justify-between gap-5">
                <div className="flex min-w-0 items-end gap-4">
                  <div className="relative shrink-0">
                    <div className="relative isolate flex h-[90px] w-[90px] items-center justify-center overflow-hidden rounded-[24px] border-[5px] border-nm-surface bg-[var(--avatar-clay)] text-2xl font-semibold text-nm-on-primary shadow-sm">
                      {draft.photo.url ? <Image src={draft.photo.url} alt="Your profile picture preview" fill sizes="90px" unoptimized={draft.photo.url.startsWith('blob:') || draft.photo.url.startsWith('data:')} className="rounded-[19px] object-cover" /> : profileInitials({ ...profile, displayName: draft.displayName })}
                    </div>
                    <button type="button" onClick={() => openImageEditor('photo')} aria-label="Edit profile picture" className="absolute -bottom-1 -right-1 z-10 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-nm-surface bg-nm-primary text-nm-on-primary shadow-sm transition-colors enabled:hover:bg-nm-teal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal-bright)]"><Icon name="camera" size={14} tone="inherit" /></button>
                  </div>
                  <div className="min-w-0 pb-2"><strong className="block truncate font-nm-display text-lg font-bold text-nm-ink">{draft.displayName || 'Your name'}</strong><span className="mt-0.5 block text-xs text-nm-muted">@{draft.username || 'yourname'}</span></div>
                </div>
                <div className="pb-2 text-xs text-nm-muted">JPG, PNG, or WebP · Up to 5MB</div>
              </div>
              <div className="mt-5 grid gap-5 border-b border-nm-line pb-6 sm:grid-cols-2">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 font-nm-display text-sm font-semibold text-nm-body">Profile Picture</h3><span className="inline-flex items-center gap-1.5 rounded-full bg-nm-soft px-2.5 py-1 text-xs font-medium text-nm-muted"><Icon name="globe" size={13} />Public</span></div>
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 font-nm-display text-sm font-semibold text-nm-body">Cover Image</h3><span className="inline-flex items-center gap-1.5 rounded-full bg-nm-soft px-2.5 py-1 text-xs font-medium text-nm-muted"><Icon name="globe" size={13} />Public</span></div>
              </div>
              <div className="mt-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 font-nm-display text-sm font-semibold text-nm-body">Profile Identity</h3><span className="text-xs text-nm-muted">How people find you on nmellow</span></div>
                <div className="nm-field-grid">
                  <label className="nm-field block text-sm font-semibold text-nm-body" htmlFor="profile-display-name">Display Name <span className="text-nm-muted">*</span><NmInput id="profile-display-name" required maxLength={80} value={draft.displayName} onChange={event => { setDraft(current => ({ ...current, displayName: event.target.value })); setSaved(false) }} className={`${controlClass} mt-2`} placeholder="Your public display name" aria-invalid={Boolean(errors.displayName)} />{errors.displayName && <small className="mt-2 block text-xs text-nm-danger">{errors.displayName}</small>}</label>
                  <label className="nm-field block text-sm font-semibold text-nm-body" htmlFor="profile-username">Username <span className="text-nm-muted">*</span><span className="relative mt-2 block"><span className="absolute left-3.5 top-3 font-normal text-nm-muted">@</span><NmInput id="profile-username" required minLength={3} maxLength={20} value={draft.username} onChange={event => { setDraft(current => ({ ...current, username: event.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '') })); setSaved(false) }} className={`${controlClass} nm-Input--prefix`} placeholder="yourname" autoComplete="username" aria-invalid={Boolean(errors.username)} /></span>{errors.username && <small className="mt-2 block text-xs text-nm-danger">{errors.username}</small>}</label>
                </div>
              </div>
            </div>
          </section>
          <nav className="page-tabs profile-navigation" aria-label="Profile edit sections" role="tablist">{profileSections.map(section => <button type="button" role="tab" aria-selected={activeSection === section.id} aria-controls={`profile-section-${section.id}`} className={activeSection === section.id ? 'active' : ''} key={section.id} onClick={() => setActiveSection(section.id)}>{section.title}</button>)}</nav>
          <div className="flex items-start gap-2 px-1 text-xs leading-relaxed text-nm-muted"><span className="mt-0.5"><Icon name="lock" size={13} /></span><p className="m-0">Everything below can be left blank. Sensitive details start as <strong className="font-medium text-nm-body">Only Me</strong>.</p></div>
          <section id={`profile-section-${activeProfileSection.id}`} role="tabpanel" className="rounded-nm-xl border border-nm-line bg-nm-surface shadow-sm">
            <header className="flex items-center gap-4 border-b border-nm-line px-5 py-5 sm:px-7 sm:py-6"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-nm-md border border-nm-line bg-nm-input"><Icon name={activeProfileSection.icon} size={19} /></span><span className="min-w-0"><strong className="font-nm-display text-base font-bold text-nm-ink">{activeProfileSection.title}</strong><small className="mt-1 block text-xs leading-relaxed text-nm-muted">{activeProfileSection.description}</small></span></header>
            <div className="px-5 py-6 sm:px-7">
              {activeProfileSection.id === 'work' ? renderEntries('work', workFields, 'Experience', 'Add Experience')
                : activeProfileSection.id === 'education' ? renderEntries('education', educationFields, 'Education', 'Add Education')
                  : <><div className="nm-field-grid">{activeProfileSection.fields.map(definition => renderDetail(definition, draft.fields[definition.key] || emptyDetail(definition), next => updateField(definition.key, next)))}</div>{activeProfileSection.id === 'contact' && <div className="mt-7 border-t border-nm-line pt-6"><h3 className="mb-4 mt-0 font-nm-display text-sm font-semibold text-nm-body">Other Links</h3>{renderEntries('otherLinks', linkFields, 'Link', 'Add Link')}</div>}</>}
            </div>
          </section>
        </fieldset>
        <div className="sticky bottom-[calc(var(--space-32)+env(safe-area-inset-bottom,0px))] z-20 mt-6 flex flex-wrap items-center justify-between gap-4 rounded-nm-lg border border-nm-line bg-nm-surface/95 px-5 py-4 shadow-[var(--shadow-soft)] backdrop-blur-md lg:bottom-4">
          <div className="flex items-center gap-2 text-xs text-nm-muted"><Icon name={saved ? 'check' : 'shield'} size={15} state={saved ? 'active' : 'auto'} /><span role="status">{saving ? progress : saved ? 'Changes saved to your account' : dirty ? 'You have unsaved changes' : 'Your audience choices stay in your control'}</span></div>
          <div className="ml-auto flex w-full items-center gap-3 sm:w-auto"><Button className="flex-1 sm:flex-none" onClick={cancel} disabled={saving}>Cancel</Button><Button className="flex-1 sm:flex-none" variant="primary" type="submit" disabled={loading || saving || (!dirty && Boolean(draft.cloudId))}>{saving ? 'Saving…' : 'Save Changes'}</Button></div>
        </div>
    </form>
    {crop && <ImageCropDialog kind={crop.kind} source={crop.source} original={crop.original} initial={crop.initial} onClose={closeCrop} onSave={applyImageEdit} />}
    {accountOpen && <ProfileAccountDialog name={draft.displayName} onClose={closeAccount} onSuccess={() => { setAccountOpen(false); void saveChanges() }} />}
    {discard && <DiscardChangesDialog onKeep={keepEditing} onDiscard={() => { setDiscard(false); onCancel() }} />}
    {reloadConfirm && <DiscardChangesDialog onKeep={keepEditing} onDiscard={() => void reloadSaved()} />}
  </div>
}
