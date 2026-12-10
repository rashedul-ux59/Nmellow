'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Dialog, DiscardChangesDialog } from '@/profile/ui'
import { AssetImage } from '../AssetImage'
import { MiniProfileIcon } from '../MiniProfileIcon'
import { NmAuthButton } from '../design-system/nm-AuthButton'
import { NmButton } from '../design-system/nm-Button'
import { NmInput, NmSelect, NmTextarea } from '../design-system/nm-Input'
import { NmCard, NmForm } from '../design-system/nm-Layout'
import { Icon } from '../icons'
import type { ProfileKind } from '../profileStore'
import { AccountNotice, StagingHeading, useAccountOperation } from './accountUi'
import {
  profileImageTypes, profileLimits, validProfileLink, validProfileUsername,
  type ProfileDetails, type ProfileImageSlot, type SocialProfile, type SocialProfileClient,
} from './profileClient'

export function StagingAvatar({ profile, src = profile.photoUrl, size = 'md' }: {
  profile: Pick<SocialProfile, 'kind' | 'displayName' | 'photoUrl'>; src?: string | null; size?: 'md' | 'xl'
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const kind = profile.kind === 'Personal' ? 'user' : profile.kind === 'Creator' ? 'creator' : 'business'
  const initials = profile.displayName.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase()
  return <MiniProfileIcon entityType={kind} name={profile.displayName} initials={initials} size={size} className="avatar clay">
    {src && failedSrc !== src ? <AssetImage src={src} alt="" width={128} height={128} className="h-full w-full object-cover" onError={() => setFailedSrc(src)} /> : null}
  </MiniProfileIcon>
}

const presets = {
  photo: { label: 'Profile photo', field: 'photoUrl' },
  cover: { label: 'Cover image', field: 'coverUrl' },
} as const
const slots = ['photo', 'cover'] as const
const emptyDetails: ProfileDetails = {
  displayName: '', username: '', bio: '', category: '', links: [], visibility: 'private', discoverable: false,
}

function details(profile?: SocialProfile): ProfileDetails {
  if (!profile) return emptyDetails
  const { displayName, username, bio, category, links, visibility, discoverable } = profile
  return { displayName, username, bio, category, links, visibility, discoverable }
}

export function StagingProfileEditor({ kind, profile, client, onSaved, onClose, onInvalidSession }: {
  kind: ProfileKind; profile?: SocialProfile; client: SocialProfileClient
  onSaved: (name: string) => void; onClose: () => void; onInvalidSession: () => void
}) {
  const [baseline] = useState(() => details(profile))
  const [draft, setDraft] = useState(baseline)
  const [discard, setDiscard] = useState(false)
  const [images, setImages] = useState(() => ({ photoUrl: profile?.photoUrl ?? null, coverUrl: profile?.coverUrl ?? null }))
  const [mediaRevision, setMediaRevision] = useState(0)
  const [failedCover, setFailedCover] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<ProfileImageSlot | null>(null)
  const [mediaStatus, setMediaStatus] = useState('')
  const photoInput = useRef<HTMLInputElement>(null)
  const coverInput = useRef<HTMLInputElement>(null)
  const usernameInput = useRef<HTMLInputElement>(null)
  const save = useAccountOperation(onInvalidSession)
  const media = useAccountOperation(onInvalidSession)
  const dirty = JSON.stringify(baseline) !== JSON.stringify(draft)
  const busy = save.busy || media.busy
  const maxBio = Math.max(160, baseline.bio.length)
  const title = profile ? `Edit ${profile.displayName}` : `Set up your ${kind.toLowerCase()} profile`
  const photoSrc = images.photoUrl ? `${images.photoUrl}?v=${mediaRevision}` : null
  const coverSrc = images.coverUrl ? `${images.coverUrl}?v=${mediaRevision}` : null

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function setField<K extends keyof ProfileDetails>(key: K, value: ProfileDetails[K]) {
    save.clear()
    setDraft(current => ({ ...current, [key]: value }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const next: ProfileDetails = {
      ...draft, displayName: draft.displayName.trim(), username: draft.username.trim().toLowerCase(),
      bio: draft.bio.trim(), category: draft.category.trim(),
      links: draft.links.map(link => ({ label: link.label.trim(), url: link.url.trim() })),
    }
    if (!next.displayName) return save.reject('Enter a display name.')
    if (!validProfileUsername(next.username)) {
      usernameInput.current?.focus()
      return save.reject('Choose a non-reserved username of 3–20 characters, starting with a letter.')
    }
    if (!profile && (!next.bio || (kind !== 'Personal' && !next.category))) return save.reject('Complete the required profile fields.')
    if (next.links.some(link => !link.label || !validProfileLink(link.url)))
      return save.reject('Each link needs a label and an HTTP or HTTPS URL without credentials.')
    const changed = (Object.keys(next) as (keyof ProfileDetails)[]).filter(key =>
      JSON.stringify(next[key]) !== JSON.stringify(baseline[key]))
    if (profile && !changed.length) return onClose()
    void save.run(async () => {
      const persisted = profile
        ? await client.update(profile.id, Object.fromEntries(changed.map(key => [key, next[key]])))
        : await client.create(kind, next)
      onSaved(`${persisted.displayName} ${profile ? 'was saved' : 'was created'}.`)
    })
  }

  function saveImage(slot: ProfileImageSlot, file: File | null) {
    if (!profile || busy) return
    const { label, field } = presets[slot]
    setMediaStatus('')
    if (file === null) setConfirmRemove(null)
    void media.run(async () => {
      const url = await client.saveImage(profile.id, slot, file)
      setImages(current => ({ ...current, [field]: url }))
      setMediaRevision(value => value + 1)
      setMediaStatus(`${label} ${file ? 'saved' : 'removed'}.`)
    })
  }

  return <>
    <StagingHeading title={title}
      description={profile ? 'Update the information and visibility of this staging profile.' : 'Choose a display name and a unique username. New profiles start out private.'} />
    {profile && <NmCard size="large" className="grid min-w-0 gap-(--space-8)" aria-label="Profile images">
      <div className="cover-image-container flex items-center justify-center rounded-nm-md bg-nm-soft">
        {coverSrc && failedCover !== coverSrc
          ? <AssetImage src={coverSrc} alt={`Cover for ${profile.displayName}`} width={1200} height={600} onError={() => setFailedCover(coverSrc)} />
          : <Icon name="image" size={32} className="text-nm-muted" />}
      </div>
      <div className="flex flex-wrap items-center gap-(--space-8)">
        <StagingAvatar profile={profile} src={photoSrc} size="xl" />
        <div className="min-w-0">
          <strong className="text-sm text-nm-ink">Profile photo and cover</strong>
          <p className="text-sm text-nm-muted">JPEG, PNG, or WebP up to 5 MB. Image changes save immediately.</p>
        </div>
      </div>
      {failedCover && failedCover === coverSrc && <div className="flex flex-wrap items-center gap-(--space-4)">
        <span className="text-sm text-nm-muted" role="status">The cover preview could not be loaded.</span>
        <NmButton variant="outline" size="sm" disabled={busy} onClick={() => { setFailedCover(null); setMediaRevision(value => value + 1) }}>Retry preview</NmButton>
      </div>}
      <div className="flex flex-wrap gap-(--space-8)" aria-busy={media.busy}>
        {slots.map(slot => {
          const input = slot === 'photo' ? photoInput : coverInput
          const { label, field } = presets[slot]
          return <div key={slot} className="flex flex-wrap gap-(--space-4)">
            <NmInput ref={input} type="file" accept={profileImageTypes.join(',')} className="sr-only" tabIndex={-1} aria-label={label} disabled={busy}
              onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) saveImage(slot, file) }} />
            <NmButton variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
              {images[field] ? 'Replace' : 'Upload'} {slot}
            </NmButton>
            {images[field] && <NmButton variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmRemove(slot)}>Remove {slot}</NmButton>}
          </div>
        })}
      </div>
      {media.busy && <p className="text-sm text-nm-muted" role="status">Saving profile image…</p>}
      <AccountNotice error={media.error?.message} status={mediaStatus} />
    </NmCard>}
    <NmForm className="grid w-full gap-(--space-10) rounded-nm-md border border-nm-line bg-nm-surface" onSubmit={submit} aria-label={`${kind} profile details`}>
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-(--space-10) border-0 p-0">
        <div className="nm-field-grid">
          <label className="auth-field"><span>{kind === 'Business' ? 'Business name' : 'Display name'}</span><div>
            <NmInput required maxLength={profileLimits.name} value={draft.displayName} onChange={event => setField('displayName', event.target.value)} />
          </div></label>
          <label className="auth-field"><span>Username</span><div>
            <NmInput ref={usernameInput} required maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck={false}
              invalid={save.error?.code === 'USERNAME_TAKEN'} value={draft.username} onChange={event => setField('username', event.target.value)} />
          </div><small>3–20 characters, starting with a letter. Availability is checked when you save.</small></label>
        </div>
        <div className="nm-field-grid">
          <label className="auth-field"><span>{kind === 'Business' ? 'Business description' : 'Short bio'} <em>{draft.bio.length}/{maxBio}</em></span><div>
            <NmTextarea required={!profile} maxLength={maxBio} value={draft.bio} onChange={event => setField('bio', event.target.value)} />
          </div></label>
          {kind !== 'Personal' && <label className="auth-field"><span>{kind} category</span><div>
            <NmInput required={!profile} maxLength={profileLimits.category} value={draft.category} onChange={event => setField('category', event.target.value)} />
          </div></label>}
        </div>
        <div className="nm-field-grid">
          <label className="auth-field"><span>Profile visibility</span><div>
            <NmSelect value={draft.visibility} onChange={event => setField('visibility', event.target.value === 'public' ? 'public' : 'private')}>
              <option value="private">Private</option><option value="public">Public</option>
            </NmSelect>
          </div><small>{draft.visibility === 'private' ? 'Only you can see this profile and its images.' : 'People can view this profile and its images.'}</small></label>
          <label className="auth-field"><span>People search</span><div>
            <NmSelect value={draft.visibility === 'public' && draft.discoverable ? 'shown' : 'hidden'} disabled={draft.visibility === 'private'}
              onChange={event => setField('discoverable', event.target.value === 'shown')}>
              <option value="hidden">Hidden from search</option><option value="shown">Discoverable</option>
            </NmSelect>
          </div><small>Only public, discoverable profiles appear in people search.</small></label>
        </div>
        <fieldset className="m-0 grid min-w-0 gap-(--space-8) border-0 p-0">
          <legend className="mb-(--space-4) text-sm font-semibold text-nm-ink">Links <span className="font-normal text-nm-muted">(optional)</span></legend>
          {draft.links.map((link, index) => <div key={index} className="grid gap-(--space-4) rounded-nm-md border border-nm-line p-(--space-6)">
            <div className="nm-field-grid">
              <label className="auth-field"><span>Link {index + 1} label</span><div>
                <NmInput required maxLength={profileLimits.label} value={link.label} onChange={event =>
                  setField('links', draft.links.map((entry, i) => i === index ? { ...entry, label: event.target.value } : entry))} />
              </div></label>
              <label className="auth-field"><span>Link {index + 1} URL</span><div>
                <NmInput required type="url" maxLength={profileLimits.url} placeholder="https://" value={link.url} onChange={event =>
                  setField('links', draft.links.map((entry, i) => i === index ? { ...entry, url: event.target.value } : entry))} />
              </div></label>
            </div>
            <NmButton className="justify-self-end" size="sm" variant="ghost" onClick={() => setField('links', draft.links.filter((_, i) => i !== index))}>
              Remove link {index + 1}
            </NmButton>
          </div>)}
          {draft.links.length < profileLimits.links && <NmButton size="sm" variant="outline" className="justify-self-start" onClick={() => setField('links', [...draft.links, { label: '', url: '' }])}>
            <Icon name="plus" size={16} />Add a link
          </NmButton>}
        </fieldset>
      </fieldset>
      <AccountNotice error={save.error?.message} />
      <div className="nm-form-actions flex flex-wrap justify-end gap-(--space-4)">
        <NmButton variant="outline" size="lg" disabled={busy} onClick={() => dirty ? setDiscard(true) : onClose()}>Cancel</NmButton>
        <NmAuthButton type="submit" disabled={media.busy} loading={save.busy}>{profile ? 'Save profile' : 'Create profile'}</NmAuthButton>
      </div>
    </NmForm>
    {discard && <DiscardChangesDialog onKeep={() => setDiscard(false)} onDiscard={onClose} />}
    {confirmRemove && <Dialog title={`Remove ${confirmRemove}?`} description="This updates your saved profile immediately." onClose={() => setConfirmRemove(null)}
      footer={<><NmButton variant="outline" onClick={() => setConfirmRemove(null)}>Cancel</NmButton>
        <NmButton variant="destructive" onClick={() => saveImage(confirmRemove, null)}>Remove {confirmRemove}</NmButton></>}>
      <p className="text-sm text-nm-muted">You can upload a replacement at any time.</p>
    </Dialog>}
  </>
}
