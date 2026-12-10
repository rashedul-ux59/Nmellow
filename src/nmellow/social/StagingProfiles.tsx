'use client'

import { useEffect, useMemo, useState } from 'react'
import { Dialog } from '@/profile/ui'
import { AuthShell } from '../AuthExperience'
import { NmButton } from '../design-system/nm-Button'
import { NmCard, NmPage } from '../design-system/nm-Layout'
import { Icon } from '../icons'
import type { ProfileKind } from '../profileStore'
import { AccountNotice, sessionNeedsRefresh, StagingHeading, useAccountOperation } from './accountUi'
import { SocialAccountError, socialAccount } from './accountClient'
import { createSocialProfileClient, type OwnedProfiles, type SocialProfile } from './profileClient'
import { StagingAvatar, StagingProfileEditor } from './StagingProfileEditor'

const choices = {
  Personal: { icon: 'user', description: 'Connect, share, and join conversations as yourself.' },
  Creator: { icon: 'sparkle', description: 'Build an audience around your work and ideas.' },
  Business: { icon: 'briefcase', description: 'Represent a company, organization, shop, or service.' },
} as const

type ProfileView = { status: 'loading' } | { status: 'error'; message: string } | { status: 'loaded'; data: OwnedProfiles }
type Edit = { kind: ProfileKind; profile?: SocialProfile }

export function StagingProfiles({ memberId, onSecurity, onPeople, onSignOut, onInvalidSession }: {
  memberId: string; onSecurity: () => void; onPeople: () => void; onSignOut: (message?: string) => void; onInvalidSession: () => void
}) {
  const client = useMemo(() => createSocialProfileClient(memberId), [memberId])
  const [view, setView] = useState<ProfileView>({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [adding, setAdding] = useState(false)
  const [editor, setEditor] = useState<Edit | null>(null)
  const [confirm, setConfirm] = useState<SocialProfile | null>(null)
  const [notice, setNotice] = useState('')
  const operation = useAccountOperation(onInvalidSession)

  useEffect(() => {
    const load = new AbortController()
    client.owned(undefined, load.signal).then(data => {
      if (!load.signal.aborted) setView({ status: 'loaded', data })
    }).catch(error => {
      if (load.signal.aborted) return
      if (sessionNeedsRefresh(error)) onInvalidSession()
      else setView({ status: 'error', message: error instanceof SocialAccountError ? error.message : 'Could not load your profiles.' })
    })
    return () => load.abort()
  }, [client, revision, onInvalidSession])

  const data = view.status === 'loaded' ? view.data : null
  const active = data?.activeProfile
  const profiles = data && active ? [active, ...data.profiles.filter(item => item.id !== active.id)] : []
  const choosing = Boolean(data && (adding || !profiles.length))
  const disabled = operation.busy || confirm !== null

  function refresh(message = '') {
    setNotice(message)
    setView({ status: 'loading' })
    setRevision(previous => previous + 1)
  }

  function loadMore() {
    const after = data?.next
    if (!after) return
    void operation.run(async () => {
      const next = await client.owned(after)
      setView(current => {
        if (current.status !== 'loaded') return current
        const merged = new Map(current.data.profiles.map(profile => [profile.id, profile]))
        for (const profile of next.profiles) merged.set(profile.id, profile)
        return { status: 'loaded', data: { ...next, profiles: [...merged.values()] } }
      })
    })
  }

  function signOut() {
    void operation.run(async () => {
      await socialAccount.signOut()
      onSignOut('You signed out of nmellow staging.')
    })
  }

  return <AuthShell compact><NmPage layout="single" className="grid w-full min-w-0 gap-(--space-12)">
    {editor ? <StagingProfileEditor key={editor.profile?.id ?? editor.kind} {...editor} client={client} onInvalidSession={onInvalidSession}
      onClose={() => { setEditor(null); setAdding(false); refresh() }}
      onSaved={message => { setEditor(null); setAdding(false); refresh(message) }}
    /> : <>
      <StagingHeading title={choosing ? 'Choose your profile type' : 'Your profiles'}
        description={choosing
          ? 'Start with one identity. Each profile has its own unique username, details, and privacy.'
          : 'Manage your staging identities and choose which profile to use. Your existing nmellow account is unchanged.'}
        actions={<>
          <NmButton variant="outline" disabled={disabled} onClick={onPeople}>People</NmButton>
          <NmButton variant="outline" disabled={disabled} onClick={onSecurity}>Security &amp; Verification</NmButton>
          <NmButton variant="outline" disabled={disabled} onClick={signOut}>Sign out</NmButton>
        </>} />
      <AccountNotice error={view.status === 'error' ? view.message : confirm ? undefined : operation.error?.message} status={notice} />
      {view.status === 'loading' && <NmCard className="text-sm text-nm-muted" role="status">Loading profiles…</NmCard>}
      {view.status === 'error' && <NmButton className="justify-self-start" onClick={() => refresh()}>Retry profiles</NmButton>}
      {choosing && data && <>
        {!profiles.length && <p className="text-sm text-nm-muted">You don’t have any staging profiles yet.</p>}
        <div className="grid grid-cols-1 gap-(--space-6) sm:grid-cols-3" aria-label="Available profile types">
          {data.canCreate.map(kind => <NmCard key={kind} className="flex min-w-0 flex-col gap-(--space-8)">
            <Icon name={choices[kind].icon} size={24} className="text-nm-teal" />
            <div className="flex-1">
              <strong className="font-nm-display text-lg text-nm-ink">{kind}</strong>
              <p className="mt-(--space-2) text-sm text-nm-muted">{choices[kind].description}</p>
            </div>
            <NmButton variant="outline" disabled={disabled} onClick={() => setEditor({ kind })}>Choose {kind}</NmButton>
          </NmCard>)}
        </div>
        {adding && <NmButton variant="outline" disabled={disabled} className="justify-self-start" onClick={() => setAdding(false)}>Back to profiles</NmButton>}
      </>}
      {data && !choosing && <>
        <NmCard className="flex flex-wrap items-center justify-between gap-(--space-6)">
          <div>
            <strong className="font-nm-display text-lg text-nm-ink">Profiles &amp; identities</strong>
            <p className="mt-(--space-2) text-sm text-nm-muted">Each account can have one Personal, one Creator, and multiple Business profiles.</p>
          </div>
          <NmButton variant="primary" disabled={disabled} onClick={() => { operation.clear(); setNotice(''); setAdding(true) }}>
            <Icon name="plus" size={16} />Add a profile
          </NmButton>
        </NmCard>
        <div className="managed-profile-list" aria-label="Your staging profiles" aria-busy={operation.busy}>
          {profiles.map(profile => {
            const current = profile.id === active?.id
            const src = profile.photoUrl ? `${profile.photoUrl}?v=${revision}` : null
            return <article className={current ? 'selected' : ''} key={profile.id} aria-label={`@${profile.username}`}>
              <StagingAvatar profile={profile} src={src} />
              <div>
                <strong className="break-words">{profile.displayName}</strong>
                <small className="break-words">@{profile.username} · {profile.kind} · {profile.visibility === 'public' ? 'Public' : 'Private'}</small>
                {profile.bio && <p>{profile.bio}</p>}
              </div>
              {current && <span className="managed-profile-state">Active</span>}
              <div className="managed-profile-actions flex-wrap">
                {!current && <NmButton size="sm" variant="outline" disabled={disabled} aria-label={`Activate @${profile.username}`} onClick={() => {
                  void operation.run(async () => { await client.activate(profile.id); refresh(`Switched to @${profile.username}.`) })
                }}>Activate</NmButton>}
                <NmButton size="sm" variant="outline" disabled={disabled} aria-label={`Edit @${profile.username}`} onClick={() => setEditor({ kind: profile.kind, profile })}>Edit</NmButton>
                {profile.kind !== 'Personal' && <NmButton size="sm" variant="destructive" className="destructive" disabled={disabled}
                  aria-label={`Delete @${profile.username}`} onClick={() => { operation.clear(); setConfirm(profile) }}>Delete profile</NmButton>}
              </div>
            </article>
          })}
        </div>
        <div className="flex flex-wrap gap-(--space-4)">
          <NmButton variant="outline" disabled={disabled} onClick={() => { operation.clear(); refresh() }}>Refresh profiles</NmButton>
          {data.next && <NmButton variant="outline" loading={operation.busy} disabled={confirm !== null} onClick={loadMore}>Load more profiles</NmButton>}
        </div>
      </>}
    </>}
    {confirm && <Dialog title={`Delete @${confirm.username}?`}
      description="This permanently removes this staging profile, its images, posts, and profile activity. It does not delete your account or existing nmellow records."
      onClose={() => { if (!operation.busy) setConfirm(null) }}
      footer={<>
        <NmButton variant="outline" disabled={operation.busy} onClick={() => setConfirm(null)}>Cancel</NmButton>
        <NmButton variant="destructive" loading={operation.busy} onClick={() => {
          void operation.run(async () => { await client.remove(confirm.id); setConfirm(null); refresh(`@${confirm.username} was deleted.`) })
        }}>Delete profile</NmButton>
      </>}>
      <AccountNotice error={operation.error?.message} />
    </Dialog>}
  </NmPage></AuthShell>
}
