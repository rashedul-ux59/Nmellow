'use client'

import { NmInput } from '@/nmellow/design-system/nm-Input'
import { NmAuthButton } from '@/nmellow/design-system/nm-AuthButton'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '@/nmellow/icons'
import { ProfileRequestError, profileRequest, rememberAppAccount } from './client'
import { Button, controlClass, Dialog } from './ui'

export function ProfileAccountDialog({ name, onClose, onSuccess }: { name: string; onClose: () => void; onSuccess: () => void }) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const alive = useRef(true)
  const request = useRef<AbortController | null>(null)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; request.current?.abort() }
  }, [])
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    request.current = new AbortController()
    try {
      const result = await profileRequest<{ user: { id: string; email: string; name?: string } }>('/api/app-auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: mode, email, password, name, remember: true }), signal: request.current.signal,
      })
      if (!alive.current) return
      rememberAppAccount(result.user)
      onSuccess()
    } catch (error) {
      if (alive.current) setError(error instanceof Error ? error.message : 'Sign-in could not be completed.')
    } finally { if (alive.current) setBusy(false) }
  }
  return <Dialog title="Save to your account" description="Sign in or create an account to save this profile securely. Your draft will stay right here." onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><NmAuthButton type="submit" form="profile-account-form" loading={busy}>{busy ? 'Connecting…' : mode === 'sign-in' ? 'Sign In & Save' : 'Create Account & Save'}</NmAuthButton></>}>
    <div className="nm-tab-group mb-5 flex gap-2 rounded-nm-md bg-nm-soft p-1"><button type="button" aria-pressed={mode === 'sign-in'} onClick={() => { setMode('sign-in'); setError('') }} className={`flex-1 rounded-nm-sm px-4 py-2.5 text-sm ${mode === 'sign-in' ? 'bg-nm-surface text-nm-teal shadow-sm' : 'text-nm-muted'}`}>Sign In</button><button type="button" aria-pressed={mode === 'sign-up'} onClick={() => { setMode('sign-up'); setError('') }} className={`flex-1 rounded-nm-sm px-4 py-2.5 text-sm ${mode === 'sign-up' ? 'bg-nm-surface text-nm-teal shadow-sm' : 'text-nm-muted'}`}>Create Account</button></div>
    <form id="profile-account-form" className="space-y-4" onSubmit={submit}>
      <label className="nm-field block text-sm font-medium text-nm-body" htmlFor="profile-account-email">Email address<NmInput id="profile-account-email" data-dialog-autofocus className={`${controlClass} mt-2`} type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label>
      <label className="nm-field block text-sm font-medium text-nm-body" htmlFor="profile-account-password">Password<span className="relative mt-2 block"><NmInput id="profile-account-password" className={`${controlClass} nm-Input--suffix`} type={visible ? 'text' : 'password'} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} required minLength={8} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} placeholder={mode === 'sign-up' ? 'Create a secure password' : 'Your password'} /><button type="button" aria-pressed={visible} aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)} className="absolute right-3 top-3"><Icon name={visible ? 'eyeOff' : 'eye'} size={19} /></button></span></label>
      {mode === 'sign-up' && <p className="text-xs text-nm-muted">Use at least 8 characters. Your account is separate from Payload Admin.</p>}
      {error && <p role="alert" className="rounded-nm-md bg-nm-danger-bg p-3 text-sm text-nm-danger">{error}</p>}
    </form>
    <p className="mb-0 mt-5 flex items-start gap-2 text-xs leading-relaxed text-nm-muted"><span className="mt-0.5"><Icon name="lock" size={14} /></span>Your sign-in email is never added to your public contact details.</p>
  </Dialog>
}
