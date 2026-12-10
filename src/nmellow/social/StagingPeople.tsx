'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { NmButton } from '../design-system/nm-Button'
import { NmInput, NmSelect } from '../design-system/nm-Input'
import { NmCard, NmPage } from '../design-system/nm-Layout'
import { AccountNotice, sessionNeedsRefresh, StagingHeading, useAccountOperation } from './accountUi'
import { SocialAccountError } from './accountClient'
import { createPeopleClient, type Connection, type ConnectionState, type Person } from './peopleClient'
import { createSocialProfileClient, type SocialProfile } from './profileClient'
import { StagingAvatar } from './StagingProfileEditor'

type Mode = 'Discover' | 'Follows' | 'Connections'
type Page<T> = { items: T[]; next: string | null }
type Results = (
  | { mode: 'Discover'; page: Page<Person> }
  | { mode: 'Follows'; page: Page<SocialProfile> }
  | { mode: 'Connections'; page: Page<Connection> }
) & { active: SocialProfile | null }

const modes: Mode[] = ['Discover', 'Follows', 'Connections']
const states: Record<ConnectionState, string> = {
  received: 'Incoming requests', sent: 'Sent requests', connected: 'Connected',
}
const stateLabel: Record<ConnectionState, string> = {
  received: 'Incoming request', sent: 'Request sent', connected: 'Connected',
}

function PersonRow({ profile, publicId, children }: {
  profile: Pick<SocialProfile, 'username' | 'kind' | 'displayName' | 'photoUrl'> | null
  publicId: string
  children?: ReactNode
}) {
  return <li className="flex flex-wrap items-center justify-between gap-(--space-4) border-b border-nm-line py-(--space-6) last:border-b-0">
    <div className="flex min-w-0 items-center gap-(--space-4)">
      {profile && <StagingAvatar profile={profile} />}
      <div className="min-w-0 break-words">
        <strong className="text-nm-ink">{profile?.displayName ?? 'Profile not public'}</strong>
        <p className="text-sm text-nm-muted">{profile ? `@${profile.username} · ${profile.kind}` : publicId}</p>
      </div>
    </div>
    {children && <div className="flex flex-wrap items-center gap-(--space-4)">{children}</div>}
  </li>
}

export function StagingPeople({ memberId, onProfiles, onInvalidSession }: {
  memberId: string; onProfiles: () => void; onInvalidSession: () => void
}) {
  const people = useMemo(() => createPeopleClient(memberId), [memberId])
  const profiles = useMemo(() => createSocialProfileClient(memberId), [memberId])
  const [mode, setMode] = useState<Mode>('Discover')
  const [draft, setDraft] = useState('')
  const [q, setQuery] = useState('')
  const [direction, setDirection] = useState<'following' | 'followers'>('following')
  const [state, setState] = useState<ConnectionState>('received')
  const [history, setHistory] = useState<string[]>([])
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<Results | null>(null)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState('')
  const operation = useAccountOperation(onInvalidSession)
  const after = history.at(-1)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load(): Promise<Results> {
      const active = mode === 'Connections' ? null : (await profiles.owned(undefined, signal)).activeProfile
      if (mode === 'Discover') return { mode, active, page: await people.discover(q, active?.id, after, signal) }
      if (mode === 'Connections') return { mode, active, page: await people.connections(state, after, signal) }
      return { mode, active, page: active ? await people.follows(active.id, direction, after, signal) : { items: [], next: null } }
    }
    load().then(value => {
      if (!signal.aborted) setResult(value)
    }).catch(error => {
      if (signal.aborted) return
      if (sessionNeedsRefresh(error)) onInvalidSession()
      else setProblem(error instanceof SocialAccountError ? error.message : 'Could not load people. Try again.')
    })
    return () => controller.abort()
  }, [people, profiles, mode, q, direction, state, after, revision, onInvalidSession])

  function refresh(message = '') {
    operation.clear()
    setResult(null)
    setProblem('')
    setNotice(message)
    setRevision(value => value + 1)
  }
  function change(next: () => void) {
    next()
    setHistory([])
    refresh()
  }
  function save(action: () => Promise<string>) {
    void operation.run(async () => refresh(await action()))
  }
  function follow(actor: string, profile: SocialProfile, following: boolean) {
    save(async () => {
      await people.setFollow(actor, profile.id, following)
      return following ? `Now following @${profile.username}.` : `Unfollowed @${profile.username}.`
    })
  }

  const busy = operation.busy
  const active = result?.active
  const loading = !result && !problem
  return <NmPage layout="single" className="grid w-full min-w-0 gap-(--space-12)">
    <StagingHeading title="People" description="Find public profiles, manage follows, and respond to connection requests."
      actions={<NmButton variant="outline" disabled={busy} onClick={onProfiles}>Your profiles</NmButton>} />
    <NmCard className="grid gap-(--space-6)">
      <nav aria-label="People sections" className="nm-tab-group flex flex-wrap gap-(--space-3)">
        {modes.map(item => <NmButton key={item} aria-pressed={mode === item} variant={mode === item ? 'primary' : 'ghost'}
          disabled={busy} onClick={() => change(() => setMode(item))}>{item}</NmButton>)}
      </nav>
      {mode === 'Discover' ? <form role="search" aria-label="Search people" className="grid justify-items-center gap-(--space-4)" onSubmit={event => {
        event.preventDefault()
        if (!busy) change(() => setQuery(draft.trim()))
      }}>
        <label className="nm-field">
          <span>Name or username</span>
          <NmInput type="search" maxLength={80} value={draft} disabled={busy} onChange={event => setDraft(event.target.value)} />
        </label>
        <div className="flex flex-wrap gap-(--space-4)">
          <NmButton type="submit" disabled={busy}>Search</NmButton>
          {(draft || q) && <NmButton variant="ghost" disabled={busy} onClick={() => change(() => { setDraft(''); setQuery('') })}>Clear search</NmButton>}
        </div>
      </form> : mode === 'Follows' ? <label className="nm-field">
        <span>Follow list</span>
        <NmSelect value={direction} disabled={busy} onChange={event => {
          const value = event.target.value === 'followers' ? 'followers' : 'following'
          change(() => setDirection(value))
        }}>
          <option value="following">Following</option><option value="followers">Followers</option>
        </NmSelect>
      </label> : <label className="nm-field">
        <span>Connection list</span>
        <NmSelect value={state} disabled={busy} onChange={event => {
          const value = event.target.value
          if (value === 'received' || value === 'sent' || value === 'connected') change(() => setState(value))
        }}>
          <option value="received">{states.received}</option><option value="sent">{states.sent}</option>
          <option value="connected">{states.connected}</option>
        </NmSelect>
      </label>}
      {result && mode !== 'Connections' && <p className="text-sm text-nm-muted">
        {active ? <>Follows are for <strong>@{active.username}</strong>. Connections belong to your account.</>
          : 'Create a profile to follow people. You need at least one public profile to send a connection request.'}
      </p>}
      {result && q && mode === 'Discover' && <p className="text-sm text-nm-muted">Results for “{q}”</p>}
    </NmCard>
    <AccountNotice error={problem || operation.error?.message} status={notice} />
    <section aria-label={`${mode} results`} aria-busy={loading || busy} className="grid gap-(--space-4)">
      {loading && <p role="status" className="text-sm text-nm-muted">Loading people…</p>}
      {result && !result.page.items.length && <NmCard className="text-sm text-nm-muted">
        {after ? 'No more results on this page.' : result.mode === 'Discover' ? 'No discoverable profiles match this search.'
          : result.mode === 'Connections' ? `No ${states[state].toLowerCase()}${state === 'connected' ? ' accounts' : ''} yet.`
            : !active ? 'Choose an active profile to see follows.' : direction === 'following' ? 'You aren’t following any visible profiles yet.' : 'No visible followers yet.'}
      </NmCard>}
      {Boolean(result?.page.items.length) && <ul>
        {result?.mode === 'Discover' && result.page.items.map(({ profile, following, canConnect, connection }) =>
          <PersonRow key={profile.id} profile={profile} publicId={profile.publicId}>
            {active && <NmButton size="sm" variant={following ? 'outline' : 'primary'} disabled={busy}
              aria-label={`${following ? 'Unfollow' : 'Follow'} @${profile.username}`}
              onClick={() => follow(active.id, profile, !following)}>{following ? 'Unfollow' : 'Follow'}</NmButton>}
            {connection && <span className="text-sm text-nm-muted">{stateLabel[connection]}</span>}
            {canConnect && <NmButton size="sm" variant="outline" disabled={busy} aria-label={`Connect with @${profile.username}`}
              onClick={() => save(async () => {
                const next = await people.connect(profile.publicId)
                return `${stateLabel[next]} · @${profile.username}`
              })}>Connect</NmButton>}
          </PersonRow>)}
        {result?.mode === 'Follows' && result.page.items.map(profile =>
          <PersonRow key={profile.id} profile={profile} publicId={profile.publicId}>
            {active && direction === 'following' && <NmButton size="sm" variant="outline" disabled={busy} aria-label={`Unfollow @${profile.username}`}
              onClick={() => follow(active.id, profile, false)}>Unfollow</NmButton>}
          </PersonRow>)}
        {result?.mode === 'Connections' && result.page.items.map(({ publicId, direction: relationship, profile }) => {
          const name = profile ? `@${profile.username}` : publicId
          const label = relationship === 'received' ? 'Decline' : relationship === 'sent' ? 'Cancel request' : 'Remove connection'
          return <PersonRow key={publicId} profile={profile && { ...profile, photoUrl: null }} publicId={publicId}>
            {relationship === 'received' && <NmButton size="sm" disabled={busy} aria-label={`Accept request from ${name}`}
              onClick={() => save(async () => { await people.accept(publicId); return `Connected with ${name}.` })}>Accept</NmButton>}
            <NmButton size="sm" variant="outline" disabled={busy} aria-label={`${label}: ${name}`}
              onClick={() => save(async () => { await people.remove(publicId, relationship); return `${label === 'Decline' ? 'Request declined' : label === 'Cancel request' ? 'Request canceled' : 'Connection removed'} · ${name}` })}>{label}</NmButton>
          </PersonRow>
        })}
      </ul>}
      {(result || problem) && <div className="flex flex-wrap gap-(--space-4)">
        <NmButton variant="outline" disabled={busy} onClick={() => refresh()}>{problem ? 'Retry' : 'Refresh'}</NmButton>
        {after && <NmButton variant="outline" disabled={busy} onClick={() => { setHistory(history.slice(0, -1)); refresh() }}>Previous page</NmButton>}
        {result?.page.next && <NmButton variant="outline" disabled={busy} onClick={() => {
          const next = result.page.next
          if (next) { setHistory([...history, next]); refresh() }
        }}>Next page</NmButton>}
      </div>}
    </section>
  </NmPage>
}
