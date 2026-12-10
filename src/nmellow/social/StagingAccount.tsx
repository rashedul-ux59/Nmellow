'use client'

import { Component, useCallback, useEffect, useState, type ReactNode } from 'react'
import { AuthCard, AuthShell, SplitAuthShell } from '../AuthExperience'
import { NmAuthButton } from '../design-system/nm-AuthButton'
import { AccountNotice } from './accountUi'
import { socialAccount, type Account, type StagingAccount as StagingAccess } from './accountClient'
import { StagingPeople } from './StagingPeople'
import { StagingProfiles } from './StagingProfiles'
import { StagingSecurity } from './StagingSecurity'
import { StagingSignIn } from './StagingSignIn'

function StagingUnavailable({ retry, children }: { retry: () => void; children?: ReactNode }) {
  return <SplitAuthShell><AuthCard eyebrow="CLOUDFLARE STAGING" title="Account staging is unavailable"
    subtitle="This address needs a same-origin Worker and a staging Turnstile widget. No demo sign-in is used here.">
    <div className="auth-form">
      <NmAuthButton onClick={retry}>Try again</NmAuthButton>
      {children}
    </div>
  </AuthCard></SplitAuthShell>
}

class StagingBoundary extends Component<{ children: ReactNode }, { failed: boolean; busy?: boolean; signOutError?: string }> {
  state = { failed: false, busy: false, signOutError: '' }
  static getDerivedStateFromError() { return { failed: true } }

  signOut = async () => {
    this.setState({ busy: true, signOutError: '' })
    try {
      await socialAccount.signOut()
      this.setState({ failed: false, busy: false })
    } catch {
      this.setState({ busy: false, signOutError: 'Could not sign out. Try again.' })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <StagingUnavailable retry={() => this.setState({ failed: false })}>
      <NmAuthButton variant="secondary" loading={this.state.busy} onClick={this.signOut}>Sign out and retry</NmAuthButton>
      <AccountNotice error={this.state.signOutError} />
    </StagingUnavailable>
  }
}

function Workspace() {
  const [access, setAccess] = useState<StagingAccess | null>(null)
  const [problem, setProblem] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState('')
  const account = access?.account

  useEffect(() => {
    const load = new AbortController()
    socialAccount.staging(load.signal).then(value => {
      if (!load.signal.aborted) setAccess(value)
    }).catch(() => {
      if (!load.signal.aborted) setProblem(true)
    })
    return () => load.abort()
  }, [attempt])

  const onAccount = useCallback((next: Account) => {
    setAccess(value => value && { ...value, account: next })
    setNotice('')
  }, [])
  const onSignOut = useCallback((message = 'Your session ended. Sign in again to continue.') => {
    setAccess(value => value && { ...value, account: null })
    setNotice(message)
  }, [])
  const refreshAccess = useCallback(() => {
    setAccess(null)
    setProblem(false)
    setAttempt(value => value + 1)
  }, [])
  const onInvalidSession = useCallback(() => {
    setNotice('Your session ended or changed. Sign in again to continue.')
    refreshAccess()
  }, [refreshAccess])

  useEffect(() => {
    if (!account) return
    let current: AbortController | undefined
    const recheck = () => {
      if (document.visibilityState !== 'visible') return
      current?.abort()
      const read = new AbortController()
      current = read
      socialAccount.getAccount(read.signal).then(next => {
        if (read.signal.aborted || next?.publicId === account.publicId) return
        setAccess(value => value?.account === account ? { ...value, account: next } : value)
      }).catch(() => {
        // Protected actions still require a live Worker session; retry on the
        // next foreground event rather than signing out on a network error.
      })
    }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('pageshow', recheck)
    return () => {
      current?.abort()
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('pageshow', recheck)
    }
  }, [account])

  if (problem) return <StagingUnavailable retry={refreshAccess} />
  if (!access) return <div className="session-loading" role="status"><span />Checking account staging…</div>
  return account
    ? <SignedIn key={account.publicId} account={account} onAccount={onAccount} onSignOut={onSignOut} onInvalidSession={onInvalidSession} />
    : <StagingSignIn siteKey={access.siteKey} notice={notice} onSignIn={onAccount} />
}

function SignedIn({ account, onAccount, onSignOut, onInvalidSession }: {
  account: Account; onAccount: (next: Account) => void; onSignOut: (notice?: string) => void; onInvalidSession: () => void
}) {
  const [section, setSection] = useState<'profiles' | 'security' | 'people'>('profiles')
  if (section === 'security')
    return <StagingSecurity account={account} onAccount={onAccount} onSignOut={onSignOut} onProfiles={() => setSection('profiles')} />
  if (section === 'people')
    return <AuthShell compact><StagingPeople memberId={account.publicId} onProfiles={() => setSection('profiles')}
      onInvalidSession={onInvalidSession} /></AuthShell>
  return <StagingProfiles memberId={account.publicId} onSecurity={() => setSection('security')} onPeople={() => setSection('people')}
    onSignOut={onSignOut} onInvalidSession={onInvalidSession} />
}

export default function StagingAccount() {
  return <StagingBoundary><Workspace /></StagingBoundary>
}
