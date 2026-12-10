import { NmInput, NmTextarea } from '@/nmellow/design-system/nm-Input'
import { NmForm } from '@/nmellow/design-system/nm-Layout'
import { NmAuthButton } from '@/nmellow/design-system/nm-AuthButton'
import { AssetImage } from './AssetImage'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AuthApiError, checkUsernameAvailability, startProfileVerification } from './authClient'
import {
  isUsernameAvailable,
  normalizeUsername,
  profileInitials,
  suggestUsername,
  type ProfileKind,
  type UserProfile,
  type VerificationState,
} from './profileStore'

type Props = {
  kind: ProfileKind
  profiles: UserProfile[]
  initial?: UserProfile
  onSave: (profile: UserProfile) => void
  onCancel?: () => void
  submitLabel?: string
}

const statusLabel: Record<VerificationState, string> = {
  not_started: 'Not started',
  pending: 'Pending review',
  requires_action: 'Action required',
  verified: 'Verified',
}

export function ProfileEditor({ kind, profiles, initial, onSave, onCancel, submitLabel = 'Save profile' }: Props) {
  const [form, setForm] = useState<UserProfile>(initial || {
    id: kind === 'Personal' ? 'personal' : `${kind.toLowerCase()}-${Date.now()}`,
    kind,
    displayName: '',
    username: '',
    bio: '',
    identityStatus: 'not_started',
    paymentStatus: 'not_started',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    userId: `usr_nm_${Date.now().toString(36).toUpperCase()}`,
  })
  const [submitted, setSubmitted] = useState(false)
  const [checking, setChecking] = useState(false)
  const [remotelyAvailable, setRemotelyAvailable] = useState(true)
  const [uploadError, setUploadError] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [verificationLoading, setVerificationLoading] = useState<'identity' | 'payment' | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const coverInput = useRef<HTMLInputElement>(null)
  const usernameValid = /^[a-z][a-z0-9._]{2,19}$/.test(form.username)
  const locallyAvailable = usernameValid && isUsernameAvailable(form.username, profiles, form.id)
  const usernameAvailable = locallyAvailable && remotelyAvailable && !checking
  const categoryRequired = kind !== 'Personal'

  useEffect(() => {
    if (!form.username || !locallyAvailable) {
      setChecking(false)
      setRemotelyAvailable(locallyAvailable)
      return
    }
    setChecking(true)
    const timer = window.setTimeout(() => {
      checkUsernameAvailability(form.username, form.id)
        .then(result => setRemotelyAvailable(result.available))
        .catch(() => setRemotelyAvailable(false))
        .finally(() => setChecking(false))
    }, 220)
    return () => window.clearTimeout(timer)
  }, [form.id, form.username, locallyAvailable])

  const update = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    setForm(current => ({ ...current, [key]: value }))
  }

  const chooseImage = (field: 'photo' | 'cover', file?: File) => {
    if (!file) return
    setUploadError('')
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Images must be 5MB or smaller.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => update(field, String(reader.result))
    reader.onerror = () => setUploadError('We could not preview that image. Try another file.')
    reader.readAsDataURL(file)
  }

  const requestVerification = async (type: 'identity' | 'payment') => {
    setVerificationLoading(type)
    setVerificationMessage('')
    try {
      const result = await startProfileVerification(form.id, type)
      update(type === 'identity' ? 'identityStatus' : 'paymentStatus', result.status)
      if (type === 'identity' && result.status === 'verified') update('identityVerifiedAt', new Date().toISOString())
      setVerificationMessage(result.status === 'pending' ? 'Your information was submitted and is pending review.' : result.status === 'requires_action' ? 'More information is required before verification can continue.' : 'Verification was confirmed by the connected provider.')
    } catch (error) {
      setVerificationMessage(error instanceof AuthApiError ? error.message : 'The verification service could not be reached. No status was changed.')
    } finally {
      setVerificationLoading(null)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (!form.displayName.trim() || !form.bio.trim() || !usernameAvailable || (categoryRequired && !form.category?.trim())) return
    onSave({
      ...form,
      displayName: form.displayName.trim(),
      username: normalizeUsername(form.username),
      bio: form.bio.trim(),
      category: form.category?.trim(),
      occupation: form.occupation?.trim(),
      location: form.location?.trim(),
      website: form.website?.trim(),
      updatedAt: new Date().toISOString(),
    })
  }

  return <NmForm className="profile-editor" onSubmit={submit}>
    <div className="profile-media-editor">
      <div className="profile-cover-preview cover-image-container" style={form.cover ? { backgroundImage: `url(${form.cover})` } : undefined}>
        <button type="button" onClick={() => coverInput.current?.click()}>{form.cover ? 'Change cover' : 'Add cover'}</button>
      </div>
      <button className="profile-photo-preview" type="button" onClick={() => photoInput.current?.click()}>
        {form.photo ? <AssetImage src={form.photo} alt="Profile preview" /> : profileInitials(form)}
        <span>{form.photo ? 'Change' : 'Add photo'}</span>
      </button>
      <input ref={photoInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => chooseImage('photo', event.target.files?.[0])} />
      <input ref={coverInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => chooseImage('cover', event.target.files?.[0])} />
      <small>JPG, PNG, or WebP · Up to 5MB</small>
      {uploadError && <small className="profile-editor-error">{uploadError}</small>}
    </div>
    <div className="profile-editor-fields">
      <label className={`auth-field ${submitted && !form.displayName.trim() ? 'invalid' : ''}`}><span>{kind === 'Business' ? 'Business name' : 'Display name'}</span><div><NmInput value={form.displayName} onChange={event => { const displayName = event.target.value; setForm(current => ({ ...current, displayName, username: current.username || suggestUsername(displayName, profiles, current.id) })) }} placeholder={kind === 'Business' ? 'Business name' : 'Your display name'} /></div>{submitted && !form.displayName.trim() && <small className="error">Enter a display name.</small>}</label>
      <label className={`auth-field ${submitted && !usernameAvailable ? 'invalid' : usernameAvailable ? 'valid' : ''}`}><span>Username</span><div><NmInput value={form.username} onChange={event => update('username', normalizeUsername(event.target.value))} placeholder="Choose a unique username" autoComplete="username" /></div><small className={!form.username || checking ? '' : usernameAvailable ? 'success' : 'error'}>{!form.username ? `Suggested: ${suggestUsername(form.displayName, profiles, form.id)}` : checking ? 'Checking availability…' : usernameAvailable ? 'Username is available.' : usernameValid ? 'That username is already in use.' : 'Use 3–20 characters, starting with a letter.'}</small></label>
      <label className={`auth-field ${submitted && !form.bio.trim() ? 'invalid' : ''}`}><span>{kind === 'Business' ? 'Business description' : kind === 'Creator' ? 'Creator bio' : 'Short bio'} <em>{form.bio.length}/160</em></span><div><NmTextarea maxLength={160} value={form.bio} onChange={event => update('bio', event.target.value)} placeholder="Tell people a little about this profile…" /></div>{submitted && !form.bio.trim() && <small className="error">Add a short bio.</small>}</label>
      {categoryRequired && <label className={`auth-field ${submitted && !form.category?.trim() ? 'invalid' : ''}`}><span>{kind} category</span><div><NmInput value={form.category || ''} onChange={event => update('category', event.target.value)} placeholder={kind === 'Creator' ? 'Design, writing, education…' : 'Retail, services, technology…'} /></div>{submitted && !form.category?.trim() && <small className="error">Add a category.</small>}</label>}
      <div className="field-row"><label className="auth-field"><span>Occupation (optional)</span><div><NmInput value={form.occupation || ''} onChange={event => update('occupation', event.target.value)} placeholder="What you do" /></div></label><label className="auth-field"><span>Location (optional)</span><div><NmInput value={form.location || ''} onChange={event => update('location', event.target.value)} placeholder="City, country" /></div></label></div>
      <label className="auth-field"><span>Website (optional)</span><div><NmInput value={form.website || ''} onChange={event => update('website', event.target.value)} placeholder="https://" type="url" /></div></label>
      {kind !== 'Personal' && <div className="verification-state-grid">
        <section><span>Identity verification</span><strong className={`status-${form.identityStatus}`}>{statusLabel[form.identityStatus]}</strong><button type="button" disabled={verificationLoading !== null || form.identityStatus === 'verified'} onClick={() => requestVerification('identity')}>{verificationLoading === 'identity' ? 'Connecting…' : form.identityStatus === 'requires_action' ? 'Resolve issue' : 'Start verification'}</button></section>
        <section><span>Payments</span><strong className={`status-${form.paymentStatus}`}>{statusLabel[form.paymentStatus]}</strong><button type="button" disabled={verificationLoading !== null || form.paymentStatus === 'verified'} onClick={() => requestVerification('payment')}>{verificationLoading === 'payment' ? 'Connecting…' : form.paymentStatus === 'requires_action' ? 'Resolve issue' : 'Set up payments'}</button></section>
      </div>}
      {verificationMessage && <div className="profile-editor-notice">{verificationMessage}</div>}
      <div className="profile-editor-actions">{onCancel && <button type="button" onClick={onCancel}>Cancel</button>}<NmAuthButton type="submit">{submitLabel}</NmAuthButton></div>
    </div>
  </NmForm>
}
