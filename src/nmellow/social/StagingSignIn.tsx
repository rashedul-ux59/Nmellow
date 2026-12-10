'use client'

import Script from 'next/script'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AuthCard, SplitAuthShell, TextField } from '../AuthExperience'
import { NmAuthButton } from '../design-system/nm-AuthButton'
import { NmInput } from '../design-system/nm-Input'
import { AccountNotice, passwordHelp, useAccountOperation, validEmail, validNewPassword } from './accountUi'
import { passwordRange, SocialAccountError, socialAccount, type Account, type ChallengeAction } from './accountClient'
import { freshChallenge, type Turnstile } from './turnstile'

type Flow = 'password' | 'email' | 'recovery'
type Step = 'details' | 'code' | 'reset-done'
const getTurnstile = () => (window as Window & { turnstile?: Turnstile }).turnstile
const turnstileFailure = () =>
  new SocialAccountError('The security check didn’t finish. Try again; if it still fails, check that Turnstile is allowed in this browser.', 'TURNSTILE_UNAVAILABLE')

export function StagingSignIn({ siteKey, notice, onSignIn }: {
  siteKey: string; notice: string; onSignIn: (account: Account) => void
}) {
  const [flow, setFlow] = useState<Flow>('password')
  const [step, setStep] = useState<Step>('details')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [remember, setRemember] = useState(true)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [script, setScript] = useState<'loading' | 'ready' | 'failed'>('loading')
  const widget = useRef<HTMLDivElement>(null)
  const challenge = useRef<AbortController | null>(null)
  const operation = useAccountOperation()

  useEffect(() => () => challenge.current?.abort(), [])
  useEffect(() => {
    if (script !== 'loading') return
    const timer = window.setTimeout(() => setScript('failed'), 15_000)
    return () => window.clearTimeout(timer)
  }, [script])
  useEffect(() => {
    if (step !== 'code' || !resendAt) return
    const tick = () => setSeconds(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [step, resendAt])

  function switchFlow(next: Flow) {
    setFlow(next)
    setStep('details')
    setCode('')
    setPassword('')
    setConfirm('')
    setResendAt(0)
    operation.clear()
  }

  async function token(action: ChallengeAction) {
    const api = getTurnstile()
    if (script !== 'ready' || !api || !widget.current) throw turnstileFailure()
    const attempt = new AbortController()
    challenge.current = attempt
    try {
      const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
      return await freshChallenge(api, widget.current, siteKey, action, theme, attempt.signal)
    } catch {
      throw turnstileFailure()
    } finally {
      challenge.current = null
    }
  }

  async function sendCode(purpose: 'email' | 'recovery') {
    const destination = email.trim().toLowerCase()
    await socialAccount.startCode(purpose, destination, await token(`${purpose}_start`))
    setEmail(destination)
    setCode('')
    setStep('code')
    setSeconds(60)
    setResendAt(Date.now() + 60_000)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (!validEmail(address)) return operation.reject('Enter a valid email address.')
    if (flow === 'password' && (!password || password.length > passwordRange.max))
      return operation.reject('Enter your password.')
    if (flow === 'email' && name.trim().length > 80) return operation.reject('Enter a name of 80 characters or fewer.')
    if (step === 'code' && !/^\d{6}$/.test(code)) return operation.reject('Enter the complete six-digit code.')
    if (flow === 'recovery' && step === 'code' && (!validNewPassword(password) || password !== confirm))
      return operation.reject(!validNewPassword(password) ? passwordHelp : 'The passwords do not match.')
    void operation.run(async () => {
      if (flow === 'password') {
        onSignIn(await socialAccount.signIn({ email: address, password, remember, challenge: await token('password_login') }))
      } else if (step === 'details') {
        await sendCode(flow)
      } else if (flow === 'email') {
        onSignIn(await socialAccount.verifyEmail({ email: address, name: name.trim() || undefined, code, challenge: await token('email_complete') }))
      } else {
        await socialAccount.recover({ email: address, code, password, challenge: await token('recovery_complete') })
        setPassword('')
        setConfirm('')
        setCode('')
        setStep('reset-done')
      }
    })
  }

  const title = step === 'reset-done' ? 'Password updated'
    : step === 'code' ? flow === 'email' ? 'Verify your email' : 'Reset your password'
      : flow === 'email' ? 'Continue with email' : flow === 'recovery' ? 'Recover your account' : 'Welcome back'
  const subtitle = step === 'reset-done' ? 'Sign in with your new password. Your previous sessions were signed out.'
    : step === 'code' ? `A code was requested for ${email}. Enter it when it arrives.`
      : flow === 'email' ? 'Confirm your email to create a staging account or sign in to an existing one.'
        : flow === 'recovery' ? 'Request a six-digit recovery code for your verified email.'
          : 'Sign in to nmellow staging. Use a test inbox and a password you don’t use elsewhere.'
  const submitLabel = flow === 'password' ? 'Sign in' : step === 'details' ? 'Request email code'
    : flow === 'email' ? 'Verify email' : 'Reset password'
  const canRequest = script === 'ready' && !operation.busy

  return <SplitAuthShell>
    <AuthCard eyebrow="CLOUDFLARE STAGING" title={title} subtitle={subtitle}>
      {step === 'reset-done' ? <NmAuthButton onClick={() => switchFlow('password')}>Continue to sign in</NmAuthButton> : <>
        <Script
          id="nmellow-staging-turnstile"
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => {
            const api = getTurnstile()
            if (api) api.ready(() => setScript('ready'))
            else setScript('failed')
          }}
          onError={() => setScript('failed')}
        />
        <form className="auth-form" onSubmit={submit}>
          <AccountNotice error={operation.error?.message} status={flow === 'password' ? notice : undefined} />
          <fieldset disabled={operation.busy} className="auth-form m-0 min-w-0 border-0 p-0">
            {flow === 'email' && step === 'details' && <TextField label="Name for a new account (optional)" value={name} onChange={setName} autoComplete="name" />}
            {step === 'details' && <TextField label="Email address" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" />}
            {step === 'code' && <label className="auth-field"><span>Six-digit code</span><div>
              <NmInput value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
            </div></label>}
            {flow === 'password' && <>
              <TextField label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Enter your password" />
              <div className="form-options"><label><NmInput type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />Remember me</label></div>
            </>}
            {flow === 'recovery' && step === 'code' && <>
              <TextField label="New password" type="password" value={password} onChange={setPassword} hint={passwordHelp} autoComplete="new-password" />
              <TextField label="Confirm new password" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            </>}
          </fieldset>
          <div ref={widget} className="min-w-0" />
          {script === 'loading' && <p className="text-sm text-nm-muted" role="status">Loading the security check…</p>}
          {script === 'failed' && <>
            <AccountNotice error="Could not load the security check. Allow Turnstile, then reload this page." />
            <NmAuthButton variant="secondary" onClick={() => window.location.reload()}>Reload security check</NmAuthButton>
          </>}
          <NmAuthButton type="submit" disabled={!canRequest} loading={operation.busy}>{operation.busy ? 'Working…' : submitLabel}</NmAuthButton>
          {step === 'code' && flow !== 'password' && <>
            <NmAuthButton variant="secondary" disabled={!canRequest || seconds > 0} onClick={() => void operation.run(() => sendCode(flow))}>
              {seconds ? `Resend in ${seconds}s` : 'Resend code'}
            </NmAuthButton>
            <NmAuthButton variant="ghost" disabled={operation.busy} onClick={() => switchFlow(flow)}>Use a different email</NmAuthButton>
          </>}
        </form>
        {flow === 'password' ? <div className="mt-(--space-4) flex flex-col">
          <NmAuthButton variant="ghost" disabled={operation.busy} onClick={() => switchFlow('email')}>Create an account or use an email code</NmAuthButton>
          <NmAuthButton variant="ghost" disabled={operation.busy} onClick={() => switchFlow('recovery')}>Forgot password?</NmAuthButton>
        </div> : <NmAuthButton className="mt-(--space-4)" variant="ghost" disabled={operation.busy} onClick={() => switchFlow('password')}>Back to sign in</NmAuthButton>}
      </>}
    </AuthCard>
  </SplitAuthShell>
}
