'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { AuthShell, TextField } from '../AuthExperience'
import { NmButton } from '../design-system/nm-Button'
import { NmCard, NmForm, NmPage } from '../design-system/nm-Layout'
import { Icon } from '../icons'
import { AccountNotice, passwordHelp, StagingHeading, useAccountOperation, validNewPassword } from './accountUi'
import { passwordRange, SocialAccountError, socialAccount, type Account, type AccountSession } from './accountClient'

const fmt = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
function browserName(agent: string | null) {
  if (!agent) return 'Browser session'
  if (/\b(Edg|EdgiOS|EdgA)\//.test(agent)) return 'Edge session'
  if (/\b(Firefox|FxiOS)\//.test(agent)) return 'Firefox session'
  if (/\b(Chrome|CriOS)\//.test(agent)) return 'Chrome session'
  if (/\bSafari\//.test(agent)) return 'Safari session'
  return 'Browser session'
}

type SignOut = (notice?: string) => void
type Sessions = { kind: 'loading' } | { kind: 'loaded'; rows: AccountSession[] } | { kind: 'error'; error: SocialAccountError }

function SessionsCard({ revision, accountBusy, onSignOut, onReauth }: {
  revision: number; accountBusy: boolean; onSignOut: SignOut; onReauth: () => void
}) {
  const [view, setView] = useState<Sessions>({ kind: 'loading' })
  const [reload, setReload] = useState(0)
  const [confirm, setConfirm] = useState<AccountSession | 'others' | null>(null)
  const [notice, setNotice] = useState('')
  const operation = useAccountOperation(onSignOut)

  useEffect(() => {
    const work = new AbortController()
    setView({ kind: 'loading' })
    socialAccount.sessions(work.signal).then(rows => {
      if (!work.signal.aborted) setView({ kind: 'loaded', rows })
    }).catch(caught => {
      if (work.signal.aborted) return
      const error = caught instanceof SocialAccountError ? caught : new SocialAccountError('Could not load sessions. Try again.', 'REQUEST_FAILED')
      if (error.code === 'SIGN_IN_REQUIRED') onSignOut('Your session ended. Sign in again to continue.')
      else setView({ kind: 'error', error })
    })
    return () => work.abort()
  }, [revision, reload, onSignOut])

  const rows = view.kind === 'loaded' ? view.rows : []
  const error = operation.error ?? (view.kind === 'error' ? view.error : null)
  const needsReauth = error?.code === 'REAUTH_REQUIRED'
  const disabled = accountBusy || operation.busy || needsReauth || confirm !== null
  const revoke = () => {
    if (!confirm) return
    setNotice('')
    void operation.run(async () => {
      if (confirm === 'others') await socialAccount.revokeOtherSessions()
      else await socialAccount.revokeSession(confirm.id)
      setConfirm(null)
      setNotice(confirm === 'others' ? 'Other sessions signed out.' : 'Session signed out.')
      setReload(value => value + 1)
    })
  }

  return <NmCard size="large" className="grid min-w-0 gap-(--space-8)" aria-labelledby="staging-sessions-title">
    <header>
      <h2 id="staging-sessions-title" className="font-nm-display text-xl font-semibold text-nm-ink">Devices and sessions</h2>
      <p className="mt-(--space-2) text-sm text-nm-muted">For your protection, session controls require a sign-in from the last five minutes.</p>
    </header>
    <AccountNotice error={error?.message} status={notice} />
    {view.kind === 'loading' && <p role="status" className="text-sm text-nm-muted">Loading sessions…</p>}
    {view.kind === 'loaded' && !rows.length && <p className="text-sm text-nm-muted">No active sessions to show.</p>}
    {!needsReauth && rows.length > 0 && <ul className="divide-y divide-nm-line border-y border-nm-line">
      {rows.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-(--space-6) py-(--space-6)">
        <div className="flex min-w-0 items-start gap-(--space-5)">
          <Icon name="history" size={20} className="mt-(--space-2) shrink-0 text-nm-teal" />
          <div className="min-w-0">
            <strong className="text-sm text-nm-ink">{item.current ? 'This session' : browserName(item.userAgent)}</strong>
            <p className="text-xs text-nm-muted">Signed in <time dateTime={item.createdAt}>{fmt(item.createdAt)}</time></p>
            <p className="text-xs text-nm-muted">Expires <time dateTime={item.expiresAt}>{fmt(item.expiresAt)}</time></p>
          </div>
        </div>
        {!item.current && <NmButton size="sm" variant="outline" disabled={disabled} onClick={() => {
          operation.clear()
          setNotice('')
          setConfirm(item)
        }} aria-label={`Sign out ${browserName(item.userAgent)} from ${fmt(item.createdAt)}`}>Sign out</NmButton>}
      </li>)}
    </ul>}
    {confirm && !needsReauth && <div className="grid gap-(--space-5) rounded-nm-md bg-nm-soft p-(--space-8)" role="group" aria-label="Confirm session sign-out">
      <p className="text-sm text-nm-body">{confirm === 'others'
        ? 'Sign out all other sessions? This session will stay signed in.'
        : `Sign out the session started ${fmt(confirm.createdAt)}?`}</p>
      <div className="flex flex-wrap gap-(--space-4)">
        <NmButton variant="outline" disabled={operation.busy} onClick={() => { setConfirm(null); operation.clear() }}>Cancel</NmButton>
        <NmButton variant="destructive" disabled={accountBusy} loading={operation.busy} onClick={revoke}>Confirm sign-out</NmButton>
      </div>
    </div>}
    <div className="flex flex-wrap gap-(--space-4)">
      {needsReauth ? <NmButton variant="primary" loading={accountBusy} onClick={onReauth}>Sign in again</NmButton> : <>
        <NmButton variant="outline" disabled={view.kind === 'loading' || operation.busy} onClick={() => {
          setConfirm(null)
          operation.clear()
          setNotice('')
          setReload(value => value + 1)
        }}>Refresh sessions</NmButton>
        {rows.some(item => !item.current) && <NmButton variant="secondary" disabled={disabled} onClick={() => {
          operation.clear()
          setNotice('')
          setConfirm('others')
        }}>Sign out other sessions</NmButton>}
      </>}
    </div>
  </NmCard>
}

export function StagingSecurity({ account, onAccount, onSignOut, onProfiles }: {
  account: Account; onAccount: (next: Account) => void; onSignOut: SignOut; onProfiles: () => void
}) {
  const [editing, setEditing] = useState<'password' | 'delete' | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmDelete, setConfirmDelete] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const operation = useAccountOperation(onSignOut)

  function edit(next: typeof editing) {
    setEditing(next)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setConfirmDelete('')
    setNotice('')
    operation.clear()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    if (account.hasPassword && (!currentPassword || currentPassword.length > passwordRange.max))
      return operation.reject('Enter your current password.')
    if (editing === 'delete' && confirmDelete !== 'DELETE') return operation.reject('Type DELETE to confirm.')
    if (editing === 'password' && (!validNewPassword(newPassword) || newPassword !== confirmPassword))
      return operation.reject(!validNewPassword(newPassword) ? passwordHelp : 'The passwords do not match.')
    if (editing === 'password' && currentPassword === newPassword) return operation.reject('Choose a different password.')
    void operation.run(async () => {
      if (editing === 'delete') {
        await socialAccount.deleteAccount(currentPassword, confirmDelete)
        onSignOut('Your staging account was deleted.')
        return
      }
      if (account.hasPassword) await socialAccount.changePassword(currentPassword, newPassword)
      else await socialAccount.setPassword(newPassword)
      // The cookie (including rotation, if any) is authoritative, not form state.
      const updated = await socialAccount.getAccount()
      if (!updated) {
        onSignOut('Password saved. Sign in again to continue.')
        return
      }
      onAccount(updated)
      edit(null)
      setNotice(account.hasPassword ? 'Password changed. Other sessions were signed out.' : 'Password set.')
      setRevision(value => value + 1)
    })
  }

  function signOut(reauthenticate = false) {
    void operation.run(async () => {
      await socialAccount.signOut()
      onSignOut(reauthenticate ? 'Sign in again to manage your sessions.' : 'You signed out of nmellow staging.')
    })
  }
  const setPassword = !account.hasPassword

  return <AuthShell compact><NmPage layout="single" className="grid w-full min-w-0 gap-(--space-12)">
    <StagingHeading title="Security & Verification"
      description="Manage access to your staging account. This does not change your existing nmellow account."
      actions={<>
        <NmButton variant="outline" disabled={operation.busy || editing !== null} onClick={onProfiles}>Your profiles</NmButton>
        <NmButton variant="outline" disabled={operation.busy} onClick={() => signOut()}>Sign out</NmButton>
      </>} />
    <NmCard size="large" className="grid gap-(--space-8)" aria-labelledby="staging-access-title">
      <div>
        <h2 id="staging-access-title" className="font-nm-display text-xl font-semibold text-nm-ink">Account access</h2>
        <dl className="mt-(--space-8) grid gap-(--space-6)">
          <div><dt className="text-sm text-nm-muted">Verified email</dt><dd className="break-all text-nm-ink">{account.email}</dd></div>
          <div><dt className="text-sm text-nm-muted">Permanent member ID</dt><dd className="break-all font-semibold text-nm-ink">{account.publicId}</dd></div>
        </dl>
      </div>
      <AccountNotice error={operation.error?.message} status={notice} />
      {!editing && <div className="flex flex-wrap gap-(--space-4)">
        <NmButton variant="primary" disabled={operation.busy} onClick={() => edit('password')}>{setPassword ? 'Set a password' : 'Change password'}</NmButton>
        {account.hasPassword && <NmButton variant="outline" disabled={operation.busy} onClick={() => edit('delete')}>Delete staging account</NmButton>}
      </div>}
      {editing && <NmForm onSubmit={submit} className="w-full rounded-nm-md border border-nm-line bg-nm-page">
        <fieldset disabled={operation.busy} className="m-0 grid min-w-0 gap-(--space-10) border-0 p-0">
          <legend className="mb-(--space-5) font-nm-display text-lg font-semibold text-nm-ink">
            {editing === 'delete' ? 'Delete staging account' : setPassword ? 'Set a password' : 'Change password'}
          </legend>
          {editing === 'delete' && <p className="text-sm text-nm-body">This permanently deletes this account and its staging records. It signs out all sessions and does not delete your existing Payload records.</p>}
          {editing === 'password' && account.hasPassword && <p className="text-sm text-nm-body">Changing your password signs out other sessions and renews this one.</p>}
          {account.hasPassword && <TextField label="Current password" type="password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />}
          {editing === 'password' ? <>
            <TextField label="New password" type="password" value={newPassword} onChange={setNewPassword} hint={passwordHelp} autoComplete="new-password" />
            <TextField label="Confirm new password" type="password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />
          </> : <TextField label="Type DELETE to confirm" value={confirmDelete} onChange={setConfirmDelete} autoComplete="off" />}
        </fieldset>
        <div className="mt-(--space-10) flex flex-wrap gap-(--space-4)">
          <NmButton variant="outline" disabled={operation.busy} onClick={() => edit(null)}>Cancel</NmButton>
          <NmButton type="submit" variant={editing === 'delete' ? 'destructive' : 'primary'} loading={operation.busy}>
            {editing === 'delete' ? 'Permanently delete' : 'Save password'}
          </NmButton>
        </div>
      </NmForm>}
      {setPassword && <p className="text-sm text-nm-muted">Set a password before deleting this account. If setup asks you to sign in again, use a fresh email code.</p>}
    </NmCard>
    <SessionsCard revision={revision} accountBusy={operation.busy} onSignOut={onSignOut} onReauth={() => signOut(true)} />
  </NmPage></AuthShell>
}
