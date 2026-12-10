'use client'

import { NmInput, NmSelect } from '@/nmellow/design-system/nm-Input'
import { NmAuthButton } from '@/nmellow/design-system/nm-AuthButton'
import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '@/nmellow/icons'
import { securityConfig } from './config'
import { mockSecurityService } from './mockAdapter'
import {
  SecurityServiceError, type SecurityChallenge, type SecurityOverview,
  type SecuritySession, type TwoFactorMethod, type VerificationChannel,
} from './model'
import type { SecurityVerificationService } from './service'

type Dialog =
  | { kind: 'recover' }
  | { kind: 'password' }
  | { kind: 'contacts' }
  | { kind: 'two-factor' }
  | { kind: 'verify'; channel: VerificationChannel }
  | { kind: 'identity' }
  | { kind: 'session'; session: SecuritySession }
  | { kind: 'logout-all' }
  | { kind: 'history'; id: string }

const statusLabel = (status: string) => status.replace('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase())
const formatDate = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function SecurityVerificationPanel({ service = mockSecurityService }: { service?: SecurityVerificationService }) {
  const [overview, setOverview] = useState<SecurityOverview | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [challenge, setChallenge] = useState<SecurityChallenge | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [channel, setChannel] = useState<VerificationChannel>('email')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [twoFactorMethod, setTwoFactorMethod] = useState<TwoFactorMethod>('authenticator')
  const [documentType, setDocumentType] = useState<'Passport' | 'Driver license' | 'National identity card'>('Passport')
  const [confirmationName, setConfirmationName] = useState('')

  useEffect(() => {
    let current = true
    service.getOverview().then(value => {
      if (!current) return
      setOverview(value)
      setEmail(value.recovery.email)
      setPhone(value.recovery.phone)
    }).catch(() => current && setError('Security settings could not be loaded.'))
    return () => { current = false }
  }, [service])

  const close = () => {
    if (busy) return
    setDialog(null); setChallenge(null); setError(''); setNotice(''); setCode('')
    setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setConfirmationName('')
  }

  const execute = async (operation: () => Promise<SecurityOverview>, message: string, closeAfter = true) => {
    setBusy(true); setError(''); setNotice('')
    try {
      setOverview(await operation())
      setNotice(message)
      if (closeAfter) window.setTimeout(close, 650)
    } catch (caught) {
      setError(caught instanceof SecurityServiceError ? caught.message : 'This action could not be completed in the local test state.')
    } finally {
      setBusy(false)
    }
  }

  const updateAlerts = async (key: keyof SecurityOverview['alerts'], value: boolean) => {
    if (!overview) return
    const next = { ...overview.alerts, [key]: value }
    setOverview({ ...overview, alerts: next })
    try {
      setOverview(await service.updateAlerts(next))
      setNotice('Alert preferences saved in this browser.')
    } catch {
      setOverview(overview)
      setNotice('')
      setError('Alert preferences could not be saved.')
    }
  }

  const submitDialog = async (event: FormEvent) => {
    event.preventDefault()
    if (!dialog || !overview) return
    if (dialog.kind === 'recover') {
      setBusy(true); setError('')
      try {
        setChallenge(await service.requestPasswordRecovery(channel))
        setNotice('A password-recovery challenge was prepared locally. No email or SMS was sent.')
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Could not prepare recovery.')
      } finally { setBusy(false) }
    }
    if (dialog.kind === 'password') {
      if (newPassword !== confirmPassword) return setError('The new passwords do not match.')
      await execute(() => service.changePassword({ currentPassword, newPassword }), 'Password state updated locally. No server credential changed.', false)
    }
    if (dialog.kind === 'contacts') {
      await execute(() => service.updateRecoveryContacts({ email, phone }), 'Recovery contacts saved locally.', false)
    }
    if (dialog.kind === 'verify') {
      if (!challenge) {
        setBusy(true); setError('')
        try {
          setChallenge(await service.requestVerification(dialog.channel))
          setOverview(await service.getOverview())
          setNotice('A verification challenge was prepared locally. No message was sent.')
        } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not prepare verification.') }
        finally { setBusy(false) }
      } else {
        await execute(() => service.confirmVerification({ challengeId: challenge.id, code }), `${statusLabel(dialog.channel)} marked verified in local test state.`, false)
      }
    }
    if (dialog.kind === 'two-factor') {
      if (overview.twoFactor.enabled) {
        await execute(() => service.disableTwoFactor(), 'Two-factor authentication disabled in local test state.', false)
      } else if (!challenge) {
        setBusy(true); setError('')
        try {
          setChallenge(await service.beginTwoFactor(twoFactorMethod))
          setNotice('A local 2FA setup challenge is ready. No authenticator or SMS provider was contacted.')
        } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not prepare 2FA.') }
        finally { setBusy(false) }
      } else {
        await execute(() => service.confirmTwoFactor({ challengeId: challenge.id, code }), 'Two-factor authentication enabled in local test state.', false)
      }
    }
    if (dialog.kind === 'identity') {
      await execute(() => service.submitIdentityVerification({ documentType, confirmationName }), 'Identity review is pending locally. No document or identity data was transmitted.', false)
    }
    if (dialog.kind === 'session') {
      await execute(() => service.signOutSession(dialog.session.id), `${dialog.session.device} was signed out in local test state.`)
    }
    if (dialog.kind === 'logout-all') {
      await execute(() => service.signOutOtherSessions(), 'All other sessions were signed out in local test state.')
    }
  }

  if (!overview) return <section className="security-loading" role="status"><span /><p>{error || 'Loading security settings…'}</p></section>

  const activeSessions = overview.sessions.filter(session => session.status === 'active')
  const ConfirmAction = dialog && ['recover', 'password', 'verify', 'two-factor'].includes(dialog.kind) ? NmAuthButton : 'button'
  const dialogTitle = dialog?.kind === 'recover' ? 'Recover password'
    : dialog?.kind === 'password' ? 'Change password'
      : dialog?.kind === 'contacts' ? 'Recovery contacts'
        : dialog?.kind === 'two-factor' ? 'Two-factor authentication'
          : dialog?.kind === 'verify' ? `Verify ${dialog.channel}`
            : dialog?.kind === 'identity' ? 'Identity verification'
              : dialog?.kind === 'session' ? `Sign out ${dialog.session.device}?`
                : dialog?.kind === 'logout-all' ? 'Sign out all other sessions?'
                  : 'Login details'

  return <div className="security-verification-panel">
    {(notice || error) && <div className={`security-page-status ${error ? 'error' : ''}`} role="status"><Icon name={error ? 'alert' : 'check'} size={16} /><span>{error || notice}</span><button onClick={() => { setNotice(''); setError('') }} aria-label="Dismiss status"><Icon name="close" size={13} /></button></div>}

    <section className="security-card">
      <header><div><span>PASSWORD &amp; RECOVERY</span><h2>Account access</h2><p>Test password and recovery flows without changing a real account credential.</p></div></header>
      <div className="security-setting-row"><span><strong>Password</strong><small>Last changed {formatDate(overview.passwordChangedAt)}</small></span><div><button onClick={() => setDialog({ kind: 'recover' })}>Recover</button><button className="primary" onClick={() => setDialog({ kind: 'password' })}>Change password</button></div></div>
      <div className="security-setting-row"><span><strong>Recovery email</strong><small>{overview.recovery.email || 'Not added'} · {overview.recovery.emailVerified ? 'Verified' : 'Not verified'}</small></span><button onClick={() => setDialog({ kind: 'contacts' })}>Manage</button></div>
      <div className="security-setting-row"><span><strong>Recovery phone</strong><small>{overview.recovery.phone || 'Not added'} · {overview.recovery.phoneVerified ? 'Verified' : 'Not verified'}</small></span><button onClick={() => setDialog({ kind: 'contacts' })}>Manage</button></div>
    </section>

    <section className="security-card">
      <header><div><span>VERIFICATION</span><h2>Identity and sign-in protection</h2><p>Verification changes below apply only to this browser’s test state.</p></div></header>
      <div className="security-verification-grid">
        <article><Icon name="mail" size={19} /><div><strong>Email</strong><small>{overview.recovery.email || 'No email configured'}</small></div><b className={overview.verification.email}>{statusLabel(overview.verification.email)}</b><button disabled={overview.verification.email === 'verified'} onClick={() => setDialog({ kind: 'verify', channel: 'email' })}>{overview.verification.email === 'verified' ? 'Verified' : 'Verify'}</button></article>
        <article><Icon name="phone" size={19} /><div><strong>Phone</strong><small>{overview.recovery.phone || 'No phone configured'}</small></div><b className={overview.verification.phone}>{statusLabel(overview.verification.phone)}</b><button disabled={overview.verification.phone === 'verified'} onClick={() => setDialog({ kind: 'verify', channel: 'phone' })}>{overview.verification.phone === 'verified' ? 'Verified' : 'Verify'}</button></article>
        <article><Icon name="shield" size={19} /><div><strong>Identity</strong><small>{overview.verification.identityReference || 'No review started'}</small></div><b className={overview.verification.identity}>{statusLabel(overview.verification.identity)}</b><button onClick={() => setDialog({ kind: 'identity' })}>{overview.verification.identity === 'pending' ? 'View status' : 'Start'}</button></article>
        <article><Icon name="lock" size={19} /><div><strong>Two-factor authentication</strong><small>{overview.twoFactor.enabled ? `${statusLabel(overview.twoFactor.method || '')} · ${overview.twoFactor.backupCodesRemaining} backup codes` : 'Not enabled'}</small></div><b className={overview.twoFactor.enabled ? 'verified' : 'unverified'}>{overview.twoFactor.enabled ? 'Enabled' : 'Off'}</b><button onClick={() => setDialog({ kind: 'two-factor' })}>{overview.twoFactor.enabled ? 'Manage' : 'Set up'}</button></article>
      </div>
    </section>

    <section className="security-card">
      <header><div><span>SECURITY ALERTS</span><h2>Alert preferences</h2><p>These controls persist automatically in this browser.</p></div></header>
      <label className="security-toggle-row"><span><strong>Login alerts</strong><small>Notify when a new sign-in is recorded by a connected service.</small></span><input type="checkbox" checked={overview.alerts.loginAlerts} onChange={event => void updateAlerts('loginAlerts', event.target.checked)} /></label>
      <label className="security-toggle-row"><span><strong>Suspicious activity alerts</strong><small>Prioritize unusual-device and blocked-attempt alerts.</small></span><input type="checkbox" checked={overview.alerts.suspiciousActivityAlerts} onChange={event => void updateAlerts('suspiciousActivityAlerts', event.target.checked)} /></label>
    </section>

    <section className="security-card">
      <header><div><span>SESSIONS</span><h2>Devices and sessions</h2><p>Review active sessions and test remote sign-out behavior.</p></div><button disabled={activeSessions.length < 2} onClick={() => setDialog({ kind: 'logout-all' })}>Sign out other sessions</button></header>
      <div className="security-session-list">{overview.sessions.map(session => <article className={session.status === 'signed_out' ? 'signed-out' : ''} key={session.id}><span><Icon name={session.current ? 'briefcase' : 'phone'} size={19} /></span><div><strong>{session.device}{session.current && <b>Current</b>}</strong><small>{session.browser} · {session.location}</small><small>{session.ip} · Last active {formatDate(session.lastActiveAt)}</small></div><em>{session.status === 'active' ? 'Active' : 'Signed out'}</em><button disabled={session.current || session.status === 'signed_out'} onClick={() => setDialog({ kind: 'session', session })}>{session.current ? 'This device' : session.status === 'signed_out' ? 'Signed out' : 'Sign out'}</button></article>)}</div>
    </section>

    <section className="security-card">
      <header><div><span>LOGIN HISTORY</span><h2>Recent account access</h2><p>Sample entries illustrate the shape expected from a future session API.</p></div></header>
      <div className="security-history-list">{overview.loginHistory.map(entry => <article key={entry.id}><i className={entry.result} /><div><strong>{entry.device}</strong><small>{formatDate(entry.occurredAt)} · {entry.location} · {entry.ip}</small></div><b className={entry.result}>{statusLabel(entry.result)}</b><button onClick={() => setDialog({ kind: 'history', id: entry.id })}>Details</button></article>)}</div>
    </section>

    {dialog && <div className="modal-backdrop security-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close() }}><section className="security-dialog" role="dialog" aria-modal="true" aria-labelledby="security-dialog-title"><header><div><span>SECURITY &amp; VERIFICATION</span><h2 id="security-dialog-title">{dialogTitle}</h2></div><button onClick={close} disabled={busy} aria-label={`Close ${dialogTitle}`}><Icon name="close" size={17} /></button></header>
      <form onSubmit={submitDialog}>
        {dialog.kind === 'recover' && <><p>Choose where a real recovery service would send instructions. This test creates only a local challenge.</p><div className="security-choice-grid">{(['email', 'phone'] as VerificationChannel[]).map(value => <label className={channel === value ? 'selected' : ''} key={value}><input type="radio" name="recovery-channel" checked={channel === value} onChange={() => setChannel(value)} /><span><strong>{statusLabel(value)}</strong><small>{value === 'email' ? overview.recovery.email : overview.recovery.phone}</small></span></label>)}</div>{challenge && <div className="security-local-challenge"><strong>Local challenge ready</strong><span>Destination: {challenge.destination}</span><small>No external message was sent.</small></div>}</>}
        {dialog.kind === 'password' && <><p>This validates a password change locally. It does not alter the account’s real authentication credential.</p><label className="security-field"><span>Current password</span><NmInput type="password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} autoComplete="current-password" /></label><label className="security-field"><span>New password</span><NmInput type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} autoComplete="new-password" /></label><label className="security-field"><span>Confirm new password</span><NmInput type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" /></label><small className="security-helper">Use 10+ characters with uppercase, lowercase, a number, and a symbol.</small></>}
        {dialog.kind === 'contacts' && <><p>Recovery contacts are stored only in this browser until a real account service is connected.</p><label className="security-field"><span>Recovery email</span><NmInput type="email" value={email} onChange={event => setEmail(event.target.value)} /></label><label className="security-field"><span>Recovery phone</span><NmInput type="tel" value={phone} onChange={event => setPhone(event.target.value)} /></label></>}
        {dialog.kind === 'verify' && <><p>No email or SMS is sent. Request a local challenge, then use the visible test code.</p>{challenge ? <><div className="security-local-challenge"><strong>Local test code</strong><b>{securityConfig.challengeCode}</b><small>Expires locally in 10 minutes.</small></div><label className="security-field"><span>Six-digit code</span><NmInput inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label></> : <div className="security-local-challenge"><strong>Ready to prepare verification</strong><span>{dialog.channel === 'email' ? overview.recovery.email : overview.recovery.phone}</span><small>No message will be sent.</small></div>}</>}
        {dialog.kind === 'two-factor' && <>{overview.twoFactor.enabled ? <><p>Disabling this test state does not affect a real account or authenticator.</p><div className="security-local-challenge"><strong>Currently enabled</strong><span>{statusLabel(overview.twoFactor.method || '')}</span><small>{overview.twoFactor.backupCodesRemaining} local backup codes remaining</small></div></> : <><p>Choose a test method. No authenticator secret is registered and no SMS is sent.</p>{!challenge ? <div className="security-choice-grid">{(['authenticator', 'sms'] as TwoFactorMethod[]).map(value => <label className={twoFactorMethod === value ? 'selected' : ''} key={value}><input type="radio" name="two-factor-method" checked={twoFactorMethod === value} onChange={() => setTwoFactorMethod(value)} /><span><strong>{statusLabel(value)}</strong><small>{value === 'authenticator' ? 'Local setup challenge' : overview.recovery.phone || 'Phone required'}</small></span></label>)}</div> : <><div className="security-local-challenge"><strong>Local test code</strong><b>{securityConfig.challengeCode}</b><small>No provider was contacted.</small></div><label className="security-field"><span>Six-digit code</span><NmInput inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label></>}</>}</>}
        {dialog.kind === 'identity' && <><p>This form records a pending test state only. Do not enter a document number or upload identity documents.</p><label className="security-field"><span>Document type</span><NmSelect value={documentType} onChange={event => setDocumentType(event.target.value as typeof documentType)}><option>Passport</option><option>Driver license</option><option>National identity card</option></NmSelect></label><label className="security-field"><span>Name shown on document</span><NmInput value={confirmationName} onChange={event => setConfirmationName(event.target.value)} /></label>{overview.verification.identity === 'pending' && <div className="security-local-challenge"><strong>Pending local review</strong><span>{overview.verification.identityReference}</span><small>No identity check was submitted.</small></div>}</>}
        {(dialog.kind === 'session' || dialog.kind === 'logout-all') && <p>{dialog.kind === 'session' ? `This will mark ${dialog.session.device} signed out in local test state. No server session will be revoked.` : 'This will mark every other device signed out locally. No server sessions will be revoked.'}</p>}
        {dialog.kind === 'history' && (() => { const entry = overview.loginHistory.find(item => item.id === dialog.id); return entry ? <div className="security-history-detail"><span><small>Result</small><strong>{statusLabel(entry.result)}</strong></span><span><small>When</small><strong>{formatDate(entry.occurredAt)}</strong></span><span><small>Device</small><strong>{entry.device}</strong></span><span><small>Location</small><strong>{entry.location}</strong></span><span><small>IP address</small><strong>{entry.ip}</strong></span></div> : <p>This entry is no longer available.</p> })()}
        {error && <div className="security-dialog-message error" role="alert">{error}</div>}
        {notice && <div className="security-dialog-message" role="status">{notice}</div>}
        <footer><button type="button" onClick={close} disabled={busy}>{dialog.kind === 'history' ? 'Close' : 'Cancel'}</button>{dialog.kind !== 'history' && <ConfirmAction className="primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? 'Working…' : dialog.kind === 'recover' ? challenge ? 'Prepare again' : 'Prepare recovery' : dialog.kind === 'verify' ? challenge ? 'Verify locally' : 'Prepare code' : dialog.kind === 'two-factor' ? overview.twoFactor.enabled ? 'Disable locally' : challenge ? 'Enable locally' : 'Continue' : dialog.kind === 'identity' ? overview.verification.identity === 'pending' ? 'Submit another local review' : 'Start local review' : dialog.kind === 'logout-all' || dialog.kind === 'session' ? 'Confirm local sign-out' : 'Save locally'}</ConfirmAction>}</footer>
      </form>
    </section></div>}
  </div>
}
