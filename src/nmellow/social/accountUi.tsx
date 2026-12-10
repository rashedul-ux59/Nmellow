import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import { passwordRange, SocialAccountError } from './accountClient'

export const passwordHelp = `Use ${passwordRange.min}–${passwordRange.max} characters.`
export const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
export const validNewPassword = (value: string) => value.length >= passwordRange.min && value.length <= passwordRange.max

export function AccountNotice({ error, status }: { error?: string; status?: string }) {
  if (error) return <div className="form-alert" role="alert"><Icon name="alert" size={16} /><span>{error}</span></div>
  return status
    ? <div className="success-notice" role="status"><Icon name="check" size={16} /><span>{status}</span></div>
    : null
}

export function StagingHeading({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-(--space-8)">
    <div className="min-w-0">
      <p className="auth-eyebrow">CLOUDFLARE STAGING</p>
      <h1 className="mt-(--space-4) break-words font-nm-display text-3xl font-semibold text-nm-ink">{title}</h1>
      <p className="mt-(--space-3) text-sm text-nm-muted">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap gap-(--space-4)">{actions}</div>}
  </header>
}

export function sessionNeedsRefresh(error: unknown) {
  return error instanceof SocialAccountError && ['SIGN_IN_REQUIRED', 'SESSION_CHANGED'].includes(error.code)
}

export function useAccountOperation(onInvalidSession?: () => void) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<SocialAccountError | null>(null)
  async function run(operation: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      await operation()
    } catch (caught) {
      const failure = caught instanceof SocialAccountError
        ? caught : new SocialAccountError('The request could not be completed. Try again.', 'REQUEST_FAILED')
      if (onInvalidSession && sessionNeedsRefresh(failure)) onInvalidSession()
      else setError(failure)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const reject = (message: string) => setError(new SocialAccountError(message, 'INVALID_INPUT'))
  return { busy, error, clear: () => setError(null), reject, run }
}
