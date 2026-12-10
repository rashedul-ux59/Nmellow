import { NmInput, NmSelect } from '@/nmellow/design-system/nm-Input'
import { NmAuthButton as AuthButton } from '@/nmellow/design-system/nm-AuthButton'
import { TopicChip } from '@/nmellow/design-system/nm-TopicChip'
import { AssetImage } from './AssetImage'
import { MiniProfileIcon } from './MiniProfileIcon'
import { updateAppUrl } from './navigation'
import { SearchBox } from './SearchBox'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Icon } from './icons'
const logo = '/nmellow/images/Logo_For_Light.png'
const logoForDark = '/nmellow/images/Logo_For_Dark.png'
const brandIcon = '/nmellow/images/Icon_For_Light.png'
import { ProfileEditor } from './ProfileEditor'
import { loadProfiles, profileInitials, saveProfiles, type ProfileKind, type UserProfile } from './profileStore'
import {
  AuthApiError,
  changeVerificationEmail,
  demoCredentials,
  demoVerificationCode,
  duplicateEmailMessage,
  getSession,
  isDemoAuth,
  markPersonalProfileComplete,
  requestPasswordReset,
  requirePersonalProfileSetup,
  resendVerification,
  resetPassword,
  signIn,
  signUp,
  startSocialAuth,
  verifyEmail,
  type SocialProvider,
} from './authClient'

const authImage = 'https://images.unsplash.com/photo-1635314078844-055a9041c781?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=88&w=1800'

type Screen =
  | 'welcome' | 'signup' | 'verify' | 'verified' | 'signin' | 'forgot' | 'email-sent'
  | 'reset' | 'reset-success' | 'profile-type' | 'profile' | 'interests' | 'follow'
  | 'safe-viewing' | 'notifications' | 'complete'
type Tone = 'navy' | 'teal' | 'clay' | 'plum' | 'gold'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^\d{6,14}$/

function apiError(error: unknown, fallback: string) {
  return error instanceof AuthApiError ? error : new AuthApiError(fallback)
}

function Avatar({ initials, tone = 'navy', large = false }: { initials: string; tone?: Tone; large?: boolean }) {
  return <MiniProfileIcon entityType="user" size={large ? 'md' : 'context'} className={`auth-avatar ${tone}${large ? ' large' : ''}`}>{initials}</MiniProfileIcon>
}

export function TextField({ label, value, onChange, placeholder, type = 'text', error, success, hint, autoComplete, readOnly = false }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; error?: string; success?: string; hint?: string; autoComplete?: string; readOnly?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const password = type === 'password'
  return <label className={`auth-field ${error ? 'invalid' : ''} ${success ? 'valid' : ''}`}>
    <span>{label}</span>
    <div><NmInput type={password && visible ? 'text' : type} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={!!error} readOnly={readOnly} />{password && <button type="button" aria-pressed={visible} aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}><Icon name={visible ? 'eyeOff' : 'eye'} size={17} /></button>}{success && !password && <i><Icon name="check" size={13} /></i>}</div>
    {(error || success || hint) && <small className={error ? 'error' : success ? 'success' : ''}>{error || success || hint}</small>}
  </label>
}

export function AuthShell({ children, step, total = 7, onBack, compact = false }: { children: ReactNode; step?: number; total?: number; onBack?: () => void; compact?: boolean }) {
  return <div className={`auth-shell ${compact ? 'compact' : ''}`}>
    <header className="auth-topbar"><AssetImage src={logo} alt="nmellow" /><span>Connect. Think. Share.</span>{onBack && <button onClick={onBack}><Icon name="chevronLeft" size={16} />Back</button>}</header>
    {step && <div className="onboarding-progress" aria-label={`Step ${step} of ${total}`}><span style={{ width: `${(step / total) * 100}%` }} /></div>}
    <main>{children}</main>
    <footer><span>© 2025 nmellow</span><nav><button disabled title="About page is not included">About</button><button disabled title="Privacy page is not included">Privacy</button><button disabled title="Terms page is not included">Terms</button><button disabled title="Help page is not included">Help</button></nav></footer>
  </div>
}

export function AuthCard({ eyebrow, title, subtitle, children, wide = false }: { eyebrow?: string; title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return <section className={`auth-card ${wide ? 'wide' : ''}`}>{eyebrow && <span className="auth-eyebrow">{eyebrow}</span>}<h1>{title}</h1>{subtitle && <p className="auth-subtitle">{subtitle}</p>}{children}</section>
}

export function SplitAuthShell({ children }: { children: ReactNode }) {
  return <div className="auth-split-shell">
    <aside className="auth-image-panel" style={{ backgroundImage: `url(${authImage})` }}>
      <div className="auth-image-shade" />
      <AssetImage src={logoForDark} alt="nmellow" loading="eager" />
      <h1>Your space.<br />Your people.</h1>
    </aside>
    <main className="auth-form-panel">
      <AssetImage className="auth-mobile-logo" src={logo} alt="nmellow" />
      <div className="auth-form-panel-inner">{children}</div>
      <footer><button disabled title="Privacy page is not included">Privacy</button><span>·</span><button disabled title="Terms page is not included">Terms</button><span>·</span><button disabled title="Help page is not included">Help</button></footer>
    </main>
  </div>
}

function Welcome({ go, onAuthenticated }: { go: (screen: Screen) => void; onAuthenticated: () => void }) {
  return <div className="auth-welcome">
    <header><AssetImage src={logo} alt="nmellow" /><nav><button disabled title="About page is not included">About</button><button disabled title="Safety page is not included">Safety</button><button disabled title="Help page is not included">Help</button></nav></header>
    <main>
      <section className="welcome-story">
        <span>THOUGHTFUL SOCIAL, BY DESIGN</span>
        <h1>A calmer place for<br />what matters.</h1>
        <p>Follow ideas, people, and communities that add something meaningful to your day.</p>
        <div className="feed-preview">
          <div className="preview-top"><span>For You</span><i>Thoughtfully selected</i></div>
          <article><Avatar initials="MC" tone="plum" /><div><strong>Maya Chen</strong><small>Design researcher · 32m</small><p>What if the best technology helped us return to what matters, instead of asking for more attention?</p><span>#SlowTechnology</span></div></article>
          <article><Avatar initials="JL" tone="teal" /><div><strong>Jonas Lind</strong><small>Urban observer · 1h</small><p>Some of the most important parts of a city are the ones with no commercial purpose.</p></div></article>
        </div>
      </section>
      <section className="entry-panel">
        <span className="entry-icon"><AssetImage src={brandIcon} alt="" /></span>
        <h2>Welcome to nmellow.</h2>
        <p>Create a feed that feels useful, human, and entirely your own.</p>
        <AuthButton onClick={() => go('signup')}>Create account <Icon name="chevronRight" size={16} /></AuthButton>
        <AuthButton variant="secondary" onClick={() => go('signin')}>Sign in</AuthButton>
        <button className="explore-link" onClick={onAuthenticated}>Continue exploring</button>
        <div className="entry-note"><Icon name="shield" size={15} /><span>Your attention belongs to you. nmellow gives you clear control over your feed and safety preferences.</span></div>
      </section>
    </main>
    <footer><span>Connect. Think. Share.</span><nav><button disabled title="About page is not included">About</button><button disabled title="Privacy page is not included">Privacy</button><button disabled title="Terms page is not included">Terms</button><button disabled title="Help page is not included">Help</button></nav></footer>
  </div>
}

type VerificationDetails = { email: string; challengeId: string; name?: string }

function Signup({ go, onVerificationCreated, onAuthenticated, externalError = '' }: { go: (screen: Screen) => void; onVerificationCreated: (details: VerificationDetails) => void; onAuthenticated: () => void; externalError?: string }) {
  const [form, setForm] = useState({ name: '', countryCode: '+1', phoneNumber: '', email: '', password: '', confirm: '' })
  const [terms, setTerms] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(externalError)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const emailValid = emailPattern.test(form.email)
  const phoneValid = phonePattern.test(form.phoneNumber.replace(/\D/g, ''))
  const requirements = [form.password.length >= 8, /[A-Z]/.test(form.password), /[0-9]/.test(form.password)]
  const strong = requirements.filter(Boolean).length
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError('')
    setServerErrors({})
    if (!form.name.trim() || !phoneValid || !emailValid || strong < 3 || form.password !== form.confirm || !terms) {
      setError('Please review the fields marked below.')
      return
    }
    setLoading(true)
    try {
      const result = await signUp({
        name: form.name.trim(),
        countryCode: form.countryCode,
        phoneNumber: form.phoneNumber.replace(/\D/g, ''),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      })
      onVerificationCreated({ email: form.email.trim().toLowerCase(), challengeId: result.challengeId, name: form.name.trim() })
      if ('accountReady' in result && result.accountReady) onAuthenticated()
      else go('verify')
    } catch (caught) {
      const failure = apiError(caught, 'We could not create your account. Please try again.')
      if (failure.code === 'account_exists' || failure.status === 409 || failure.message === duplicateEmailMessage) {
        setDuplicateOpen(true)
        setError('')
        setServerErrors({})
      } else {
        setError(failure.message)
        setServerErrors(failure.fieldErrors)
      }
    } finally {
      setLoading(false)
    }
  }
  return <SplitAuthShell><AuthCard title="Create your account" subtitle="Join nmellow.">
    <form onSubmit={submit} className="auth-form">
      {error && <div className="form-alert"><Icon name="alert" size={17} /><span><strong>We couldn’t create your account</strong>{error}</span></div>}
      <TextField label="Full name" value={form.name} onChange={name => setForm({ ...form, name })} placeholder="Your full name" autoComplete="name" error={serverErrors.name || (submitted && !form.name.trim() ? 'Enter your full name.' : undefined)} />
      <div className="phone-field">
        <label><span>Country code</span><NmSelect aria-label="Country code" value={form.countryCode} onChange={event => setForm({ ...form, countryCode: event.target.value })}><option value="+1">+1</option><option value="+44">+44</option><option value="+61">+61</option><option value="+880">+880</option><option value="+91">+91</option><option value="+92">+92</option><option value="+971">+971</option></NmSelect></label>
        <TextField label="Phone number" value={form.phoneNumber} onChange={phoneNumber => setForm({ ...form, phoneNumber })} placeholder="555 123 4567" type="tel" autoComplete="tel-national" error={serverErrors.phoneNumber || (submitted && !phoneValid ? 'Enter a valid phone number using 6–14 digits.' : undefined)} />
      </div>
      <TextField label="Email address" value={form.email} onChange={email => { setForm({ ...form, email }); setError(''); setServerErrors(current => ({ ...current, email: '' })) }} placeholder="you@example.com" type="email" autoComplete="email" error={serverErrors.email || (submitted && !emailValid ? 'Enter a valid email address.' : undefined)} />
      <TextField label="Password" value={form.password} onChange={password => setForm({ ...form, password })} placeholder="Create a secure password" type="password" autoComplete="new-password" error={serverErrors.password || (submitted && strong < 3 ? 'Your password does not meet all requirements.' : undefined)} />
      {form.password && <div className="password-strength"><div><span className={strong >= 1 ? 'on' : ''} /><span className={strong >= 2 ? 'on' : ''} /><span className={strong >= 3 ? 'on' : ''} /></div><strong>{strong < 2 ? 'Weak' : strong < 3 ? 'Medium' : 'Strong'} password</strong><ul><li className={requirements[0] ? 'met' : ''}><Icon name={requirements[0] ? 'check' : 'circle'} size={12} state={requirements[0] ? 'active' : 'auto'} />At least 8 characters</li><li className={requirements[1] ? 'met' : ''}><Icon name={requirements[1] ? 'check' : 'circle'} size={12} state={requirements[1] ? 'active' : 'auto'} />One uppercase letter</li><li className={requirements[2] ? 'met' : ''}><Icon name={requirements[2] ? 'check' : 'circle'} size={12} state={requirements[2] ? 'active' : 'auto'} />One number</li></ul></div>}
      <TextField label="Confirm password" value={form.confirm} onChange={confirm => setForm({ ...form, confirm })} placeholder="Repeat your password" type="password" autoComplete="new-password" error={submitted && form.password !== form.confirm ? 'Passwords do not match.' : undefined} />
      <label className={`auth-checkbox ${submitted && !terms ? 'invalid' : ''}`}><input type="checkbox" checked={terms} onChange={event => setTerms(event.target.checked)} /><span>I agree to the <button type="button" disabled title="Terms page is not included">Terms of Service</button> and <button type="button" disabled title="Privacy page is not included">Privacy Policy</button>.</span></label>
      {submitted && !terms && <small className="checkbox-error">Accept the Terms of Service and Privacy Policy to continue.</small>}
      <div className="auth-submit"><AuthButton type="submit" loading={loading}>{loading ? 'Creating account...' : 'Create account'}</AuthButton></div>
      <SocialButtons mode="sign-up" onError={setError} onAuthenticated={onAuthenticated} />
      <p className="auth-switch">Already have an account? <button type="button" onClick={() => go('signin')}>Sign in</button></p>
    </form>
    {duplicateOpen && <div className="modal-backdrop"><section className="duplicate-account-dialog" role="dialog" aria-modal="true" aria-labelledby="duplicate-account-title" aria-describedby="duplicate-account-message"><span className="auth-symbol"><Icon name="user" size={24} /></span><h2 id="duplicate-account-title">Account already registered</h2><p id="duplicate-account-message">{duplicateEmailMessage}</p><div><AuthButton onClick={() => { setDuplicateOpen(false); go('signin') }}>Log In</AuthButton><AuthButton variant="secondary" onClick={() => { setDuplicateOpen(false); window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.auth-form input[type="email"]')?.focus()) }}>Use Another Email</AuthButton></div></section></div>}
  </AuthCard></SplitAuthShell>
}

function SocialButtons({ mode, onError, onAuthenticated }: { mode: 'sign-in' | 'sign-up'; onError: (message: string) => void; onAuthenticated: () => void }) {
  const [loading, setLoading] = useState<SocialProvider | null>(null)
  const begin = async (provider: SocialProvider) => {
    setLoading(provider)
    onError('')
    try {
      const result = await startSocialAuth(provider, mode)
      if (result.demo) onAuthenticated()
    } catch (caught) {
      onError(apiError(caught, `Could not start ${provider} authentication.`).message)
    } finally {
      setLoading(null)
    }
  }
  return <div className="social-auth"><span>OR</span><div><button type="button" disabled={loading !== null} onClick={() => begin('google')}>{loading === 'google' && <Icon name="spinner" size={13} state="inactive" tone="inherit" className="button-spinner" />}<b className="google-mark"><Icon name="google" size={12} tone="inherit" /></b>{loading === 'google' ? 'Continuing...' : 'Continue with Google'}</button><button type="button" disabled={loading !== null} onClick={() => begin('apple')}>{loading === 'apple' && <Icon name="spinner" size={13} state="inactive" tone="inherit" className="button-spinner" />}<b className="apple-mark"><Icon name="apple" size={12} tone="inherit" /></b>{loading === 'apple' ? 'Continuing...' : 'Continue with Apple'}</button></div></div>
}

function Signin({ go, onAuthenticated, externalError = '' }: { go: (screen: Screen) => void; onAuthenticated: () => void; externalError?: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState(externalError)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [credentialsFilled, setCredentialsFilled] = useState(false)
  const useDemoAccount = () => {
    setEmail(demoCredentials.email)
    setPassword(demoCredentials.password)
    setError('')
    setFieldErrors({})
    setCredentialsFilled(true)
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!emailPattern.test(email)) nextErrors.email = 'Enter a valid email address.'
    if (!password) nextErrors.password = 'Enter your password.'
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      setError('Enter a valid email address and password.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await signIn(email.trim().toLowerCase(), password, remember)
      onAuthenticated()
    } catch (caught) {
      const failure = apiError(caught, 'We could not sign you in. Please try again.')
      setError(failure.message)
      setFieldErrors(failure.fieldErrors)
    } finally {
      setLoading(false)
    }
  }
  return <SplitAuthShell><AuthCard title="Welcome back" subtitle="Sign in to nmellow.">
    <form onSubmit={submit} className="auth-form">
      {error && <div className="form-alert"><Icon name="alert" size={17} /><span><strong>We couldn’t sign you in</strong>{error}</span></div>}
      {isDemoAuth && <div className="demo-credentials"><span><strong>{demoCredentials.email}</strong><small>{demoCredentials.password}</small></span><button type="button" onClick={useDemoAccount}>{credentialsFilled ? 'Account ready' : 'Use demo account'}</button></div>}
      <TextField label="Email address" value={email} onChange={value => { setEmail(value); setCredentialsFilled(false); setError(''); setFieldErrors(current => ({ ...current, email: '' })) }} placeholder="you@example.com" type="email" autoComplete="email" error={fieldErrors.email} />
      <TextField label="Password" value={password} onChange={value => { setPassword(value); setCredentialsFilled(false); setError(''); setFieldErrors(current => ({ ...current, password: '' })) }} placeholder="Enter your password" type="password" autoComplete="current-password" error={fieldErrors.password} />
      <div className="form-options"><label><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />Remember me</label><button type="button" onClick={() => go('forgot')}>Forgot password?</button></div>
      <div className="auth-submit"><AuthButton type="submit" loading={loading}>{loading ? 'Signing in...' : 'Sign in'}</AuthButton></div>
      <SocialButtons mode="sign-in" onError={setError} onAuthenticated={onAuthenticated} />
      <p className="auth-switch">Don&apos;t have an account? <button type="button" onClick={() => go('signup')}>Sign up</button></p>
    </form>
  </AuthCard></SplitAuthShell>
}

function Verification({ go, details, onDetailsChange }: { go: (screen: Screen) => void; details: VerificationDetails; onDetailsChange: (details: VerificationDetails) => void }) {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [seconds, setSeconds] = useState(isDemoAuth ? 5 : 30)
  const [notice, setNotice] = useState(isDemoAuth ? `Verification code ready: ${demoVerificationCode}` : 'Verification code sent.')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [changingEmail, setChangingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState(details.email)
  const inputs = useRef<Array<HTMLInputElement | null>>([])
  useEffect(() => {
    if (seconds <= 0) return
    const timer = window.setTimeout(() => setSeconds(value => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])
  const updateDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1)
    setDigits(current => current.map((item, itemIndex) => itemIndex === index ? digit : item))
    setError('')
    if (digit && index < 5) inputs.current[index + 1]?.focus()
  }
  const submitCode = async (event: FormEvent) => {
    event.preventDefault()
    const code = digits.join('')
    if (code.length !== 6) {
      setError('Enter the complete six-digit code.')
      return
    }
    setLoading(true)
    try {
      await verifyEmail(details.challengeId, code)
      go('verified')
    } catch (caught) {
      setError(apiError(caught, 'We could not verify that code. Please try again.').message)
    } finally {
      setLoading(false)
    }
  }
  const resend = async () => {
    setError('')
    setNotice('')
    setResending(true)
    try {
      await resendVerification(details.challengeId)
      setDigits(['', '', '', '', '', ''])
      setSeconds(isDemoAuth ? 5 : 30)
      setNotice(isDemoAuth ? `A fresh code is ready: ${demoVerificationCode}` : 'A fresh verification code has been sent.')
    } catch (caught) {
      setError(apiError(caught, 'We could not resend the code. Please try again.').message)
    } finally {
      setResending(false)
    }
  }
  const changeEmail = async (event: FormEvent) => {
    event.preventDefault()
    if (!emailPattern.test(newEmail)) {
      setError('Enter a valid email address.')
      return
    }
    setLoading(true)
    try {
      const result = await changeVerificationEmail(details.challengeId, newEmail.trim().toLowerCase())
      onDetailsChange({ email: newEmail.trim().toLowerCase(), challengeId: result.challengeId })
      setChangingEmail(false)
      setDigits(['', '', '', '', '', ''])
      setSeconds(isDemoAuth ? 5 : 30)
      setError('')
      setNotice(isDemoAuth ? `Email updated. Use code ${demoVerificationCode}.` : 'Email updated. A new verification code has been sent.')
    } catch (caught) {
      setError(apiError(caught, 'We could not update your email. Please try again.').message)
    } finally {
      setLoading(false)
    }
  }
  return <AuthShell compact><AuthCard eyebrow="VERIFY YOUR EMAIL" title="Verify your email" subtitle={isDemoAuth ? `Enter the six-digit code for ${details.email || 'your email address'}.` : `We sent a six-digit code to ${details.email || 'your email address'}.`}>
    <div className="auth-symbol"><Icon name="mail" size={25} /></div>
    {notice && <div className="success-notice"><Icon name="check" size={15} />{notice}</div>}
    {error && <div className="form-alert"><Icon name="alert" size={17} /><span><strong>Verification failed</strong>{error}</span></div>}
    <form className="verification-form" onSubmit={submitCode}>
      <div className="code-inputs" aria-label="Six-digit verification code">{digits.map((digit, index) => <input key={index} ref={element => { inputs.current[index] = element }} value={digit} onChange={event => updateDigit(index, event.target.value)} onPaste={event => { const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6); if (pasted.length > 1) { event.preventDefault(); setDigits(Array.from({ length: 6 }, (_, digitIndex) => pasted[digitIndex] || '')); inputs.current[Math.min(pasted.length, 6) - 1]?.focus(); setError('') } }} onKeyDown={event => { if (event.key === 'Backspace' && !digit && index > 0) inputs.current[index - 1]?.focus() }} inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${index + 1}`} />)}</div>
      <AuthButton type="submit" loading={loading}>{loading ? 'Verifying...' : 'Verify email'}</AuthButton>
    </form>
    <AuthButton variant="secondary" disabled={seconds > 0} loading={resending} onClick={resend}>{resending ? 'Resending...' : seconds > 0 ? `Resend available in ${seconds}s` : 'Resend verification code'}</AuthButton>
    <div className="stacked-links"><button onClick={() => { setNewEmail(details.email); setError(''); setChangingEmail(true) }}>Change email address</button><button onClick={() => go('signup')}>Back to sign up</button></div>
    {changingEmail && <div className="modal-backdrop"><section className="email-change-dialog" role="dialog" aria-modal="true" aria-labelledby="change-email-title"><button className="dialog-close" onClick={() => setChangingEmail(false)} aria-label="Close"><Icon name="close" size={17} /></button><h2 id="change-email-title">Change email address</h2><p>We’ll restart verification and send a new code only to this address.</p><form className="auth-form" onSubmit={changeEmail}>{error && <div className="form-alert"><Icon name="alert" size={17} /><span>{error}</span></div>}<TextField label="Email address" value={newEmail} onChange={value => { setNewEmail(value); setError('') }} type="email" autoComplete="email" placeholder="you@example.com" error={error && !emailPattern.test(newEmail) ? error : undefined} /><AuthButton type="submit" loading={loading}>{loading ? 'Updating...' : 'Update and resend code'}</AuthButton></form></section></div>}
  </AuthCard></AuthShell>
}

function StatusScreen({ kind, go }: { kind: 'verified' | 'reset-success'; go: (screen: Screen) => void }) {
  const verified = kind === 'verified'
  return <AuthShell compact><AuthCard eyebrow={verified ? 'EMAIL VERIFIED' : 'PASSWORD UPDATED'} title={verified ? 'Welcome to nmellow.' : 'Your password is secure.'} subtitle={verified ? 'Your email is verified. Let’s make your experience feel like yours.' : 'Your password has been reset successfully. You can now sign in.'}>
    <div className="auth-symbol success"><Icon name="check" size={27} /></div>
    <AuthButton onClick={() => go(verified ? 'profile-type' : 'signin')}>{verified ? 'Choose profile type' : 'Continue to sign in'} <Icon name="chevronRight" size={15} /></AuthButton>
    {!verified && <p className="security-note"><Icon name="shield" size={14} />If you didn’t make this change, contact nmellow support.</p>}
  </AuthCard></AuthShell>
}

function PasswordRecovery({ screen, go, resetToken, onResetRequested }: { screen: 'forgot' | 'email-sent' | 'reset'; go: (screen: Screen) => void; resetToken: string; onResetRequested: (token: string) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  if (screen === 'email-sent') return <AuthShell compact><AuthCard eyebrow={isDemoAuth ? 'RESET READY' : 'RESET LINK SENT'} title={isDemoAuth ? 'Continue your password reset' : 'Check your email'} subtitle={isDemoAuth ? `Your reset request for ${email} is ready.` : `We sent password reset instructions to ${email}.`}><div className="auth-symbol"><Icon name="mail" size={25} /></div><p className="center-note">{isDemoAuth ? 'Continue below to choose a new password.' : 'The link expires in 30 minutes. If it isn’t in your inbox, check your spam folder.'}</p>{isDemoAuth && <AuthButton onClick={() => go('reset')}>Continue reset</AuthButton>}<AuthButton variant="secondary" onClick={() => go('forgot')}>Change email</AuthButton><div className="stacked-links"><button onClick={() => go('signin')}>Back to sign in</button></div></AuthCard></AuthShell>
  if (screen === 'reset') {
    const checks = password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password)
    const submitReset = async (event: FormEvent) => {
      event.preventDefault()
      if (!checks) { setError('Use at least 8 characters, one uppercase letter, and one number.'); return }
      if (password !== confirm) { setError('Passwords do not match.'); return }
      if (!resetToken) { setError('This password reset link is missing or expired. Request a new one.'); return }
      setLoading(true)
      try {
        await resetPassword(resetToken, password)
        go('reset-success')
      } catch (caught) {
        setError(apiError(caught, 'We could not reset your password. Please try again.').message)
      } finally {
        setLoading(false)
      }
    }
    return <AuthShell compact><AuthCard eyebrow="CREATE A NEW PASSWORD" title="Reset your password" subtitle="Choose a secure password you haven’t used before."><form className="auth-form" onSubmit={submitReset}>{error && <div className="form-alert"><Icon name="alert" size={17} /><span><strong>Password reset failed</strong>{error}</span></div>}<TextField label="New password" value={password} onChange={value => { setPassword(value); setError('') }} type="password" autoComplete="new-password" placeholder="Create a secure password" error={error && !checks ? error : undefined} /><TextField label="Confirm new password" value={confirm} onChange={value => { setConfirm(value); setError('') }} type="password" autoComplete="new-password" placeholder="Repeat your password" error={error && checks && password !== confirm ? 'Passwords do not match.' : undefined} /><AuthButton type="submit" loading={loading}>{loading ? 'Resetting password...' : 'Reset password'}</AuthButton></form></AuthCard></AuthShell>
  }
  const submitRequest = async (event: FormEvent) => {
    event.preventDefault()
    if (!emailPattern.test(email)) { setError('Enter the email address used for your account.'); return }
    setLoading(true)
    try {
      const result = await requestPasswordReset(email.trim().toLowerCase())
      onResetRequested(result.resetToken || '')
      go('email-sent')
    } catch (caught) {
      setError(apiError(caught, 'We could not send reset instructions. Please try again.').message)
    } finally {
      setLoading(false)
    }
  }
  return <AuthShell compact><AuthCard eyebrow="ACCOUNT RECOVERY" title="Forgot your password?" subtitle={isDemoAuth ? 'Enter the email associated with your account to continue.' : 'Enter the email associated with your account. We’ll send instructions to reset your password.'}><form className="auth-form" onSubmit={submitRequest}>{error && <div className="form-alert"><Icon name="alert" size={17} /><span><strong>Reset request failed</strong>{error}</span></div>}<TextField label="Email address" value={email} onChange={value => { setEmail(value); setError('') }} type="email" autoComplete="email" placeholder="you@example.com" error={error && !emailPattern.test(email) ? error : undefined} /><AuthButton type="submit" loading={loading}>{loading ? 'Sending...' : isDemoAuth ? 'Continue' : 'Send reset link'}</AuthButton><AuthButton variant="ghost" onClick={() => go('signin')}><Icon name="chevronLeft" size={14} /> Back to sign in</AuthButton></form></AuthCard></AuthShell>
}

function OnboardingFrame({ step, title, subtitle, children, onBack, onContinue, continueLabel = 'Continue', canContinue = true, onSkip }: {
  step: number; title: string; subtitle: string; children: ReactNode; onBack: () => void; onContinue: () => void; continueLabel?: string; canContinue?: boolean; onSkip?: () => void
}) {
  return <AuthShell step={step} onBack={onBack}><section className="onboarding-panel"><header><span>STEP {step} OF 7</span><h1>{title}</h1><p>{subtitle}</p></header>{children}<footer className="onboarding-actions">{onSkip && <button onClick={onSkip}>Skip for now</button>}<AuthButton onClick={onContinue} disabled={!canContinue}>{continueLabel} <Icon name="chevronRight" size={15} /></AuthButton></footer></section></AuthShell>
}

function InitialProfileSetup({ kind, profiles, name, onSave, go }: { kind: ProfileKind; profiles: UserProfile[]; name?: string; onSave: (profile: UserProfile) => void; go: (screen: Screen) => void }) {
  const initial: UserProfile = { id: kind === 'Personal' ? 'personal' : `${kind.toLowerCase()}-${Date.now()}`, kind, displayName: name || '', username: '', bio: '', identityStatus: 'not_started', paymentStatus: 'not_started', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), userId: `usr_nm_${Date.now().toString(36).toUpperCase()}` }
  return <AuthShell step={2} onBack={() => go('profile-type')}><section className="onboarding-panel"><header><span>STEP 2 OF 7</span><h1>Set up your {kind.toLowerCase()} profile</h1><p>Add the profile details people will see. Identity document verification stays optional and separate.</p></header><ProfileEditor kind={kind} profiles={profiles} initial={initial} submitLabel="Save and continue" onSave={profile => { onSave(profile); markPersonalProfileComplete(); go('interests') }} /></section></AuthShell>
}

const profileTypeOptions: { kind: ProfileKind; icon: 'user' | 'sparkle' | 'briefcase'; description: string }[] = [
  { kind: 'Personal', icon: 'user', description: 'Connect, share, and join conversations as yourself.' },
  { kind: 'Creator', icon: 'sparkle', description: 'Build an audience around your work and ideas.' },
  { kind: 'Business', icon: 'briefcase', description: 'Represent a company, organization, shop, or service.' },
]

function ProfileTypeSelection({ selected, onSelect, go }: { selected: ProfileKind | null; onSelect: (kind: ProfileKind) => void; go: (screen: Screen) => void }) {
  return <OnboardingFrame step={1} title="Choose your profile type" subtitle="Select one profile type to start. You can manage additional profiles later." onBack={() => go('verified')} onContinue={() => go('profile')} canContinue={selected !== null}>
    <div className="profile-type-grid" role="radiogroup" aria-label="Profile type">
      {profileTypeOptions.map(option => <button type="button" role="radio" aria-checked={selected === option.kind} className={selected === option.kind ? 'selected' : ''} onClick={() => onSelect(option.kind)} key={option.kind}><span className="type-icon"><Icon name={option.icon} size={22} /></span><i>{selected === option.kind && <Icon name="check" size={11} />}</i><h2>{option.kind}</h2><p>{option.description}</p><small>{option.kind === 'Personal' ? 'Always available' : option.kind === 'Creator' ? 'One creator profile per account' : 'Business profiles stay separate'}</small></button>)}
    </div>
    {!selected && <p className="onboarding-reassurance">Choose exactly one option to continue.</p>}
  </OnboardingFrame>
}

const categories = ['Education', 'Technology', 'Business', 'Design', 'Science', 'Religion', 'News', 'Sports', 'Entertainment', 'Lifestyle', 'Travel', 'Food', 'Health', 'Fashion', 'Environment', 'Other']

function InterestsScreen({ selected, setSelected, go }: { selected: string[]; setSelected: (value: string[]) => void; go: (screen: Screen) => void }) {
  const [search, setSearch] = useState('')
  const filtered = categories.filter(item => item.toLowerCase().includes(search.toLowerCase()))
  return <OnboardingFrame step={3} title="Make your feed yours" subtitle="Choose topics that interest you. These selections shape your starting feed, and you stay in control." onBack={() => go('profile')} onContinue={() => go('follow')} onSkip={() => go('follow')}>
    <div className="interest-toolbar"><SearchBox value={search} onChange={setSearch} label="Search categories" options={categories.map(category => ({ id: category, label: category, value: search, selected: selected.includes(category), onSelect: () => setSelected(selected.includes(category) ? selected.filter(value => value !== category) : [...selected, category]) }))} /><span><strong>{selected.length}</strong> selected</span></div>
    <div className="nm-topic-chip-group">{filtered.map(item => <TopicChip selected={selected.includes(item)} onClick={() => setSelected(selected.includes(item) ? selected.filter(value => value !== item) : [...selected, item])} key={item}>{item}</TopicChip>)}</div>
    <p className="selection-guidance">{selected.length < 3 ? 'Choose a few interests for a more useful starting feed, or skip for now.' : 'Good start. You can tune how often each category appears later.'}</p>
  </OnboardingFrame>
}

function FollowScreen({ go }: { go: (screen: Screen) => void }) {
  const [followed, setFollowed] = useState(['Maya Chen'])
  const [joined, setJoined] = useState(['Product Designers'])
  const people = [['MC', 'Maya Chen', 'Design researcher', 'Creator', 'plum'], ['PN', 'Priya Nair', 'Design systems lead', 'Creator', 'gold'], ['EK', 'Elias Ko', 'Independent researcher', 'Personal', 'teal']]
  const communities = [['PD', 'Product Designers', '24.8k members'], ['TA', 'Technology & AI', '18.2k members'], ['TC', 'Thoughtful Creators', '9.4k members']]
  return <OnboardingFrame step={4} title="Find your community" subtitle="Start with a few thoughtful people and spaces. Following anyone is completely optional." onBack={() => go('interests')} onContinue={() => go('safe-viewing')} onSkip={() => go('safe-viewing')}>
    <div className="discovery-columns"><section><div className="mini-section-heading"><span>SUGGESTED PEOPLE</span><button disabled title="No additional suggestions are available">See more</button></div>{people.map(person => <article key={person[1]}><Avatar initials={person[0]} tone={person[4] as Tone} /><div><strong>{person[1]}</strong><small>{person[3]} · {person[2]}</small></div><button className={followed.includes(person[1]) ? 'selected' : ''} onClick={() => setFollowed(current => current.includes(person[1]) ? current.filter(value => value !== person[1]) : [...current, person[1]])}>{followed.includes(person[1]) ? 'Following' : 'Follow'}</button></article>)}</section>
      <section><div className="mini-section-heading"><span>RECOMMENDED COMMUNITIES</span><button disabled title="No additional suggestions are available">See more</button></div>{communities.map(community => <article key={community[1]}><span className="mini-community">{community[0]}</span><div><strong>{community[1]}</strong><small>{community[2]}</small></div><button className={joined.includes(community[1]) ? 'selected' : ''} onClick={() => setJoined(current => current.includes(community[1]) ? current.filter(value => value !== community[1]) : [...current, community[1]])}>{joined.includes(community[1]) ? 'Joined' : 'Join'}</button></article>)}</section></div>
  </OnboardingFrame>
}

function SafeViewingScreen({ enabled, setEnabled, go }: { enabled: boolean; setEnabled: (value: boolean) => void; go: (screen: Screen) => void }) {
  const [mode, setMode] = useState('Blur sensitive content')
  return <OnboardingFrame step={5} title="Choose how you view content" subtitle="You control how potentially sensitive content appears across your nmellow experience." onBack={() => go('follow')} onContinue={() => go('notifications')} continueLabel={enabled ? 'Enable and continue' : 'Continue'} onSkip={() => go('notifications')}>
    <section className="safe-intro"><span><Icon name="shield" size={22} /></span><div><h2>Halal Mode</h2><p>AI-supported classification can reduce exposure to suggestive or sensitive visual content based on platform policy—not a person’s gender, identity, or appearance.</p></div><label className="auth-switch-control"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} /><i /></label></section>
    <div className="safe-options">{['Show sensitive content', 'Blur sensitive content', 'Hide sensitive content'].map((item, index) => <button className={mode === item ? 'selected' : ''} onClick={() => { setMode(item); setEnabled(true) }} key={item}><div className={`safety-preview preview-${index}`}><span>Neutral media preview</span>{index === 1 && <b><Icon name="eye" size={16} /> Tap to reveal</b>}{index === 2 && <b><Icon name="eyeOff" size={16} /> Content hidden</b>}</div><i>{mode === item && <Icon name="check" size={11} />}</i><strong>{item}</strong><small>{index === 0 ? 'Display permitted content normally.' : index === 1 ? 'Show a warning before you choose to reveal.' : 'Remove sensitive content from your experience.'}</small></button>)}</div>
    <div className="safety-explanation"><Icon name="alert" size={16} /><p><strong>You remain in control.</strong> AI can make classification errors, and you can report them. Prohibited content is handled under platform policy regardless of this preference.</p></div>
  </OnboardingFrame>
}

function NotificationScreen({ go }: { go: (screen: Screen) => void }) {
  const [prefs, setPrefs] = useState<Record<string, boolean>>({ 'New followers': true, Reactions: true, 'Discussions and mentions': true, Messages: true, 'Community activity': false, 'Product announcements': false })
  return <OnboardingFrame step={6} title="Stay connected" subtitle="Choose the updates you’d like to receive. We’ll only ask for browser permission after you continue." onBack={() => go('safe-viewing')} onContinue={() => go('complete')} continueLabel="Enable selected" onSkip={() => go('complete')}>
    <div className="notification-preferences">{Object.entries(prefs).map(([label, value]) => <label key={label}><span className="notification-icon"><Icon name="bell" size={16} /></span><span><strong>{label}</strong><small>{label === 'Product announcements' ? 'Important nmellow updates and new capabilities.' : `Relevant ${label.toLowerCase()} involving your account.`}</small></span><span className="auth-switch-control"><input type="checkbox" checked={value} onChange={event => setPrefs({ ...prefs, [label]: event.target.checked })} /><i /></span></label>)}</div>
    <p className="permission-note">nmellow will never trigger a browser permission request without your action.</p>
  </OnboardingFrame>
}

function CompleteScreen({ profile, interests, safe, onAuthenticated, go }: { profile: UserProfile; interests: string[]; safe: boolean; onAuthenticated: () => void; go: (screen: Screen) => void }) {
  return <AuthShell step={7}><section className="completion-panel"><div className="completion-mark"><Icon name="check" size={27} /></div><span>WELCOME TO NMELLOW</span><h1>You’re all set!</h1><p>Your nmellow experience is ready. Explore your feed, connect with people, and share what matters to you.</p><div className="setup-summary"><Avatar initials={profileInitials(profile)} tone="clay" large /><div><strong>{profile.displayName}</strong><small>{profile.kind} profile · @{profile.username}</small></div><dl><div><dt>Interests</dt><dd>{interests.length ? interests.slice(0, 3).join(', ') : 'Ready to discover'}</dd></div><div><dt>Safe viewing</dt><dd>{safe ? 'Halal Mode enabled' : 'Standard controls'}</dd></div></dl></div><button className="edit-preferences" onClick={() => go('interests')}>Edit preferences</button><AuthButton onClick={onAuthenticated}>Go to my feed <Icon name="chevronRight" size={16} /></AuthButton></section></AuthShell>
}

export function AuthExperience({ onAuthenticated, startWithProfile = false }: { onAuthenticated: () => void; startWithProfile?: boolean }) {
  const [screen, setScreen] = useState<Screen>(startWithProfile ? 'profile-type' : 'signin')
  const [verification, setVerification] = useState<VerificationDetails>({ email: '', challengeId: '' })
  const [socialError, setSocialError] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [profiles, setProfiles] = useState<UserProfile[]>(() => startWithProfile ? loadProfiles() : [])
  const [selectedProfileKind, setSelectedProfileKind] = useState<ProfileKind | null>(null)
  const [interests, setInterests] = useState<string[]>(['Technology', 'Design', 'Environment'])
  const [safeViewing, setSafeViewing] = useState(true)
  const title = screen.replace('-', ' ')
  useEffect(() => { document.title = `nmellow · ${title}`; window.scrollTo({ top: 0, behavior: 'smooth' }) }, [screen, title])
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const passwordResetToken = params.get('reset_token')
    if (passwordResetToken) {
      setResetToken(passwordResetToken)
      setScreen('reset')
      updateAppUrl(window.location.pathname, { replace: true, omit: ['reset_token'] })
      return
    }
    const status = params.get('auth')
    if (!status) return
    updateAppUrl(window.location.pathname, { replace: true, omit: ['auth', 'message'] })
    if (status === 'error') {
      setSocialError(params.get('message') || 'Social authentication was cancelled or could not be completed.')
      return
    }
    if (status === 'success') getSession()
      .then(() => {
        const oauthMode = window.sessionStorage.getItem('nmellow:oauth-mode')
        window.sessionStorage.removeItem('nmellow:oauth-mode')
        if (oauthMode === 'sign-up') {
          requirePersonalProfileSetup()
          setScreen('profile-type')
        }
        else onAuthenticated()
      })
      .catch(caught => setSocialError(apiError(caught, 'We could not confirm your social sign-in session.').message))
  }, [onAuthenticated])
  const go = (next: Screen) => setScreen(next)
  const storeProfile = (profile: UserProfile) => {
    setProfiles(current => {
      const next = saveProfiles([...current.filter(item => item.id !== profile.id && !(profile.kind === 'Personal' && item.kind === 'Personal') && !(profile.kind === 'Creator' && item.kind === 'Creator')), profile])
      return next
    })
  }
  if (screen === 'welcome') return <Welcome go={go} onAuthenticated={onAuthenticated} />
  if (screen === 'signup') return <Signup go={go} onVerificationCreated={setVerification} onAuthenticated={() => go('profile-type')} externalError={socialError} />
  if (screen === 'signin') return <Signin go={go} onAuthenticated={onAuthenticated} externalError={socialError} />
  if (screen === 'verify') return <Verification go={go} details={verification} onDetailsChange={setVerification} />
  if (screen === 'verified' || screen === 'reset-success') return <StatusScreen kind={screen} go={go} />
  if (screen === 'forgot' || screen === 'email-sent' || screen === 'reset') return <PasswordRecovery screen={screen} go={go} resetToken={resetToken} onResetRequested={setResetToken} />
  if (screen === 'profile-type') return <ProfileTypeSelection selected={selectedProfileKind} onSelect={setSelectedProfileKind} go={go} />
  if (screen === 'profile') return selectedProfileKind ? <InitialProfileSetup kind={selectedProfileKind} profiles={profiles} name={verification.name} onSave={storeProfile} go={go} /> : <ProfileTypeSelection selected={null} onSelect={setSelectedProfileKind} go={go} />
  if (screen === 'interests') return <InterestsScreen selected={interests} setSelected={setInterests} go={go} />
  if (screen === 'follow') return <FollowScreen go={go} />
  if (screen === 'safe-viewing') return <SafeViewingScreen enabled={safeViewing} setEnabled={setSafeViewing} go={go} />
  if (screen === 'notifications') return <NotificationScreen go={go} />
  return <CompleteScreen profile={profiles.find(profile => profile.kind === selectedProfileKind) || profiles.find(profile => profile.kind === 'Personal') || profiles[0]} interests={interests} safe={safeViewing} onAuthenticated={onAuthenticated} go={go} />
}
