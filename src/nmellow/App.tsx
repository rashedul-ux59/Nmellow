'use client'

import { NmTextarea, NmSelect, NmInput } from '@/nmellow/design-system/nm-Input'
import { NmCard, NmPage } from '@/nmellow/design-system/nm-Layout'
import EditProfilePage from '@/profile/EditProfilePage'
import { PagesFeature } from '@/page-feature/PagesFeature'
import { CommunityFeature, type CommunityDirectoryProps } from '@/community-feature/CommunityFeature'
import type { Community } from '@/community-feature/model'
import type { PagesEntryProps } from './NmellowClient'
import { DiscardChangesDialog } from '@/profile/ui'
import { editableToLegacy, profileRequest } from '@/profile/client'
import { profileSections, type Detail, type EditableProfile } from '@/profile/model'
import { AssetImage } from './AssetImage'
import { SearchBox, type SearchOption } from './SearchBox'
import { filterSearchOptions } from './searchModel'
import { lazy, Suspense, useEffect, useRef, useState, type ComponentPropsWithRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Icon, renderIcon, type IconName } from './icons'
const littleStepsClassroom = '/nmellow/images/little-steps-classroom.svg'
const nmellowIconDark = '/nmellow/images/nmellow-icon-dark.svg'
const nmellowIconLight = '/nmellow/images/nmellow-icon-light.svg'
import { AuthExperience } from './AuthExperience'
import { CreatePopup } from './CreatePopup'
import { isMediaScreeningConfigured, MediaProtectionNotice, MediaScreeningStatusNotice, ModestyShieldProvider, ShieldedVideo, useMediaProtection } from './ModestyShield'
import { defaultModestyShieldPreferences, normalizeModestyShieldPreferences, type MediaScreeningResult } from './modestyShieldPolicy'
import { ReportPostModal } from './ReportPostModal'
import { AuthApiError, getSession, signOut } from './authClient'
import { ProfileEditor } from './ProfileEditor'
import { SecurityVerificationPanel } from '@/security/SecurityVerificationPanel'
import {
  loadProfiles,
  loadSelectedProfileId,
  profileInitials,
  saveProfiles,
  saveSelectedProfileId,
  type ProfileKind,
  type UserProfile,
} from './profileStore'
import { topicByName, topicDisplayName, topicMatchesSearch, topicNameById, topicTaxonomy, type TopicPreference, type TopicPreferences } from './topics'
import { filterNotifications, initialNotifications, markNotificationsRead, type NotificationActions, type NotificationItem } from './notificationModel'
import { MiniProfileIcon, type MiniProfileEntity } from './MiniProfileIcon'
import { appUrl, pageUrl, updateAppUrl } from './navigation'
import { isSocialStagingEntry } from './social/accountClient'

const StagingAccount = lazy(() => import('./social/StagingAccount'))

type ThemePreference = 'light' | 'dark' | 'system'

function Avatar({ initials, tone = 'navy', size = 'md', entityType = 'user' }: { initials: string; tone?: string; size?: 'sm' | 'md' | 'post' | 'lg' | 'xl'; entityType?: MiniProfileEntity }) {
  if (size === 'xl') return <span className={`avatar ${size} ${tone}`}>{initials}</span>
  return <MiniProfileIcon entityType={entityType} size="context" className={`avatar ${size} ${tone}`}>{initials}</MiniProfileIcon>
}

function ProfileAvatar({ profile, size = 'md' }: { profile: UserProfile; size?: 'sm' | 'md' | 'post' | 'lg' | 'xl' }) {
  if (size === 'xl') return profile.photo ? <span className={`avatar ${size} profile-photo-image`}><AssetImage src={profile.photo} alt="" /></span> : <Avatar initials={profileInitials(profile)} tone="clay" size={size} />
  return <MiniProfileIcon entityType={profile.kind === 'Creator' ? 'creator' : profile.kind === 'Business' ? 'business' : 'user'} size="context" className={`avatar ${size} ${profile.photo ? 'profile-photo-image' : 'clay'}`}>
    {profile.photo ? <AssetImage src={profile.photo} alt="" /> : profileInitials(profile)}
  </MiniProfileIcon>
}

function MobileStatusBar() {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setTime(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  return <div className="mobile-status-bar" aria-label="Mobile status">
    <time dateTime={time.toISOString()}>{time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
    <span className="mobile-status-indicators" aria-label="Illustrative connection and battery indicators">
      <Icon name="signal" size={16} />
      <Icon name="wifi" size={16} />
      <Icon name="battery" size={18} />
    </span>
  </div>
}

const headerNav: { label: string; displayLabel?: string; icon: IconName }[] = [
  { label: 'Home', icon: 'home' },
  { label: 'Explore', displayLabel: 'Discover', icon: 'compass' },
  { label: 'People', icon: 'people' },
  { label: 'Communities', icon: 'communities' },
  { label: 'Messages', icon: 'message' },
]

function HeaderNavGlyph({ item, selected }: { item: (typeof headerNav)[number]; selected: boolean }) {
  return <Icon name={item.icon} size={20} state={selected ? 'active' : 'auto'} />
}

type HeaderMenuAction = 'create' | 'events' | 'pages' | 'ads' | 'memories' | 'saved' | 'activity' | 'analytics' | 'games' | 'orders'

const headerMenuSections: { title: string; items: { label: string; action: HeaderMenuAction; icon: IconName }[] }[] = [
  { title: 'Create & Manage', items: [
    { label: 'Create', action: 'create', icon: 'plus' },
    { label: 'Events', action: 'events', icon: 'calendar' },
    { label: 'Pages', action: 'pages', icon: 'file' },
    { label: 'Ads', action: 'ads', icon: 'megaphone' },
  ] },
  { title: 'Your Activity', items: [
    { label: 'Memories', action: 'memories', icon: 'history' },
    { label: 'Saved', action: 'saved', icon: 'bookmark' },
    { label: 'Your Activity', action: 'activity', icon: 'activity' },
    { label: 'Analytics', action: 'analytics', icon: 'chart' },
  ] },
  { title: 'More', items: [
    { label: 'Play Games', action: 'games', icon: 'game' },
    { label: 'Orders & Payments', action: 'orders', icon: 'creditCard' },
  ] },
]

function HeaderButton({ className = '', ...props }: ComponentPropsWithRef<'button'>) {
  return <button className={`header-button ${className}`.trim()} {...props} />
}

function Header({ active, onSelect, onSignOut, onCreate, onFeedControls, profile, profiles, onSwitchProfile, searchOptions, onSearch, guest = false, notifications, followedBack, onFollowBack, onRead, onOpenNotification }: NotificationActions & { guest?: boolean; searchOptions: SearchOption[]; onSearch: (query: string) => void; active: string; onSelect: (item: string) => void; onSignOut: () => void; onCreate: () => void; onFeedControls: () => void; profile: UserProfile; profiles: UserProfile[]; onSwitchProfile: (id: string) => void }) {
  const [search, setSearch] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileManagerOpen, setProfileManagerOpen] = useState(false)
  const [profileMenuStatus, setProfileMenuStatus] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [appMenuStatus, setAppMenuStatus] = useState('')
  const profileButtonRef = useRef<HTMLButtonElement>(null)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const notificationRef = useRef<HTMLDivElement>(null)
  const notificationButtonRef = useRef<HTMLButtonElement>(null)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [notificationFilter, setNotificationFilter] = useState('All')
  const unreadCount = notifications.filter(item => item.unread).length
  const closeNotifications = () => notificationRef.current?.hidePopover()

  useEffect(() => {
    if (!profileOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setProfileOpen(false)
        setProfileManagerOpen(false)
        setProfileMenuStatus('')
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setProfileOpen(false)
      setProfileManagerOpen(false)
      setProfileMenuStatus('')
      profileButtonRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileOpen])

  useEffect(() => {
    if (!menuOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
        setAppMenuStatus('')
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      setAppMenuStatus('')
      menuButtonRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  const selectFromMenu = (page: string) => {
    onSelect(page)
    setMenuOpen(false)
    setAppMenuStatus('')
  }
  const useAppMenuAction = (action: HeaderMenuAction, label: string) => {
    if (action === 'pages') {
      selectFromMenu('Pages')
      return
    }
    if (action === 'create') {
      onCreate()
      setMenuOpen(false)
      return
    }
    if (action === 'saved') {
      selectFromMenu('Saved')
      return
    }
    if (action === 'analytics' && profile.kind !== 'Personal') {
      selectFromMenu(`${profile.kind} Dashboard`)
      return
    }
    setAppMenuStatus(action === 'analytics' ? 'Analytics are available from Creator and Business profiles.' : `${label} is not available in this preview.`)
  }
  const closeProfileMenu = () => {
    setProfileOpen(false)
    setProfileManagerOpen(false)
    setProfileMenuStatus('')
  }
  const switchFromProfileMenu = (profileId: string) => {
    onSwitchProfile(profileId)
    closeProfileMenu()
  }
  const additionalProfiles = profiles.filter(item => item.id !== profile.id).slice(0, 2)

  return <header className="topbar">
    <div className="topbar-inner">
      <div className="topbar-left">
        <span className="header-brand" aria-label="nmellow">
          <AssetImage className="header-brand-icon light-logo" src={nmellowIconDark} alt="" />
          <AssetImage className="header-brand-icon dark-logo" src={nmellowIconLight} alt="" />
        </span>
        <SearchBox value={search} onChange={setSearch} options={searchOptions} label="Search nmellow" onSubmit={onSearch} clearOnSelect />
      </div>
      <nav className="header-nav" aria-label="Primary">
        {headerNav.map(item => <HeaderButton key={item.label} className={active === item.label ? 'active' : ''} onClick={() => onSelect(item.label)}><HeaderNavGlyph item={item} selected={active === item.label} /><span>{item.displayLabel ?? item.label}</span>{item.label === 'Messages' && <i />}</HeaderButton>)}
      </nav>
      <div className="topbar-right">
        <HeaderButton ref={notificationButtonRef} className={`header-icon-button notification-button${notificationOpen ? ' active' : ''}`} aria-label="Notifications" aria-describedby="notification-unread-count" aria-haspopup="dialog" aria-expanded={notificationOpen} aria-controls="notification-dropdown" onClick={() => {
          if (guest) { onSelect('Notifications'); return }
          setMenuOpen(false); setProfileOpen(false)
          notificationRef.current?.togglePopover()
        }}><Icon name="bell" size={23} />{unreadCount > 0 && !guest && <i className="notification-unread-dot" aria-hidden="true" />}<span className="sr-only" id="notification-unread-count" aria-live="polite">{guest ? '' : `${unreadCount} unread notifications`}</span></HeaderButton>
        {!guest && <div id="notification-dropdown" ref={notificationRef} popover="auto" role="dialog" aria-label="Notifications" className="notification-dropdown flex-col overflow-hidden border border-nm-line bg-nm-surface p-0 text-nm-body" onToggle={event => setNotificationOpen(event.currentTarget.matches(':popover-open'))} onKeyDown={event => {
          if (event.key === 'Escape') { closeNotifications(); notificationButtonRef.current?.focus() }
        }}>
          <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4"><h2 className="font-nm-display text-lg font-semibold text-nm-ink">Notifications</h2><button className="rounded-nm-sm px-2 py-1 text-xs font-medium text-nm-teal" type="button" disabled={!unreadCount} onClick={() => onRead()}>Mark all as read</button></header>
          <div className="notification-dropdown-filters flex shrink-0 gap-2 px-4 py-3" role="group" aria-label="Filter notifications">{['All', 'Unread'].map(filter => <button className="rounded-nm-sm px-3 py-1.5 text-xs font-medium" type="button" aria-pressed={filter === notificationFilter} key={filter} onClick={() => setNotificationFilter(filter)}>{filter}</button>)}</div>
          <div className="notification-dropdown-list flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain px-2 pb-2">
            {filterNotifications(notifications, notificationFilter).slice(0, 7).map(item => <div key={item.id} className={`notification-dropdown-item rounded-nm-md${item.unread ? ' unread' : ''}`}>
              <button type="button" className="notification-dropdown-link flex w-full items-start gap-3 rounded-nm-md p-3 text-left" onClick={() => { closeNotifications(); onOpenNotification(item) }}>
                <Avatar entityType={item.category === 'Communities' ? 'community' : 'user'} initials={item.initials} tone={item.tone} />
                <span className="min-w-0 flex-1 text-xs leading-relaxed"><span><strong className="font-semibold text-nm-ink">{item.sender}</strong> {item.description}</span><time className="mt-1 block text-nm-muted">{item.time}</time></span>
                {item.unread && <i className="mt-2 size-1.5 shrink-0 rounded-full bg-nm-teal" aria-label="Unread" />}
              </button>
              {item.category === 'Follows' && <button type="button" className="notification-follow-back mb-3 ml-16 rounded-nm-sm px-3 py-1.5 text-xs font-semibold text-nm-teal" disabled={followedBack} onClick={() => { onFollowBack(); onRead(item.id) }}>{followedBack ? 'Following' : 'Follow back'}</button>}
            </div>)}
            {!filterNotifications(notifications, notificationFilter).length && <p className="notification-dropdown-empty px-5 py-10 text-center text-sm text-nm-muted">{notificationFilter === 'Unread' ? 'You’re all caught up. No unread notifications.' : 'No notifications yet.'}</p>}
          </div>
          <footer className="shrink-0 border-t border-nm-line p-3"><button className="nm-text-action flex w-full items-center justify-center gap-2 rounded-nm-md bg-nm-mint px-3 py-2.5 text-xs font-semibold text-nm-teal" type="button" onClick={() => { closeNotifications(); onSelect('Notifications') }}>See All Notifications<Icon name="chevron" size={14} /></button></footer>
        </div>}
        <div className="header-menu-wrap" ref={menuRef}>
          <HeaderButton ref={menuButtonRef} className={menuOpen ? 'header-icon-button menu-button active' : 'header-icon-button menu-button'} aria-label="Menu" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => { setProfileOpen(false); setAppMenuStatus(''); setMenuOpen(open => !open) }}><Icon name="menu" size={24} /></HeaderButton>
          {menuOpen && <div className="header-essential-menu popover" role="menu"><header><strong>Explore nmellow</strong><span>APP MENU</span></header>{headerMenuSections.map(section => <section key={section.title}><span className="header-menu-group-label">{section.title}</span><div className="header-menu-grid">{section.items.map(item => <HeaderButton role="menuitem" className={(item.action === 'pages' && active === 'Pages') || (item.action === 'saved' && active === 'Saved') || (item.action === 'analytics' && active.endsWith('Dashboard')) ? 'header-menu-card active' : 'header-menu-card'} onClick={() => useAppMenuAction(item.action, item.label)} key={item.action}><span><Icon name={item.icon} size={18} /></span><strong>{item.label}</strong></HeaderButton>)}</div></section>)}{appMenuStatus && <p className="header-menu-status" role="status">{appMenuStatus}</p>}</div>}
        </div>
        {guest ? <HeaderButton onClick={() => onSelect('Sign In')}>Sign in</HeaderButton> : <div className="profile-menu-wrap" ref={profileMenuRef}>
          <HeaderButton ref={profileButtonRef} className="profile-button" aria-expanded={profileOpen} aria-haspopup="menu" onClick={() => { setMenuOpen(false); setProfileManagerOpen(false); setProfileMenuStatus(''); setProfileOpen(open => !open) }}><ProfileAvatar profile={profile} /><Icon name="chevron" size={14} /></HeaderButton>
          {profileOpen && <div className="profile-account-menu popover" role="menu">{profileManagerOpen ? <><header className="profile-manager-header"><button onClick={() => setProfileManagerOpen(false)} aria-label="Back to profile menu"><Icon name="arrowLeft" size={18} /></button><div><span>PROFILES</span><strong>Choose your identity</strong></div></header><div className="profile-manager-grid">{profiles.map(item => <button role="menuitemradio" aria-checked={item.id === profile.id} className={item.id === profile.id ? 'profile-manager-card selected' : 'profile-manager-card'} onClick={() => switchFromProfileMenu(item.id)} key={item.id}><ProfileAvatar profile={item} /><span><strong>{item.displayName}</strong><small>@{item.username}</small></span><b>{item.kind}</b>{item.id === profile.id && <Icon name="check" size={15} />}</button>)}</div><button className="profile-create-card" role="menuitem" onClick={() => { onSelect('Profile Settings'); closeProfileMenu() }}><span><Icon name="plus" size={19} /></span><div><strong>Create New Profile</strong><small>Add a Creator or Business identity</small></div></button></> : <><header className="profile-account-header"><button className="profile-account-link" role="menuitem" onClick={() => { onSelect('Profile'); closeProfileMenu() }}><strong>{profile.displayName}</strong><span>@{profile.username}</span></button><b>{profile.kind}</b></header><section><span className="profile-menu-label">Other profiles</span>{additionalProfiles.length ? <div className="profile-quick-grid">{additionalProfiles.map(item => <button role="menuitemradio" aria-checked="false" onClick={() => switchFromProfileMenu(item.id)} key={item.id}><ProfileAvatar profile={item} /><strong>{item.displayName}</strong><small>{item.kind}</small></button>)}</div> : <p className="profile-menu-empty">No additional profiles yet.</p>}<button className="profile-see-all" role="menuitem" onClick={() => setProfileManagerOpen(true)}><span><Icon name="people" size={17} /></span><div><strong>See All Profiles</strong><small>Switch identities or create a new profile</small></div><Icon name="chevron" size={15} /></button></section>
            <section className="profile-settings-grid">
              <HeaderButton className="header-menu-card" role="menuitem" onClick={() => { onSelect('Settings'); closeProfileMenu() }}><span><Icon name="settings" size={19} /></span><strong>Settings</strong></HeaderButton>
              <HeaderButton className="header-menu-card" role="menuitem" onClick={() => { onFeedControls(); closeProfileMenu() }}><span><Icon name="sliders" size={19} /></span><strong>Feed Controls</strong></HeaderButton>
              <HeaderButton className="header-menu-card" role="menuitem" onClick={() => setProfileMenuStatus('Help & Support is not available in this preview.')}><span><Icon name="question" size={19} /></span><strong>Help & Support</strong></HeaderButton>
              <HeaderButton className="header-menu-card" role="menuitem" onClick={() => setProfileMenuStatus('Problem reporting requires the support service.')}><span><Icon name="flag" size={19} /></span><strong>Report a Problem</strong></HeaderButton>
            </section>
            {profileMenuStatus && <p className="profile-menu-status" role="status">{profileMenuStatus}</p>}<button className="profile-signout" role="menuitem" onClick={() => { closeProfileMenu(); onSignOut() }}><Icon name="arrowLeft" size={17} /><strong>Sign Out</strong></button></>}</div>}
        </div>}
      </div>
    </div>
  </header>
}

const myCommunities = [
  ['PD', 'Product Designers', '6 new posts', 'moss'],
  ['TC', 'Thoughtful Creators', '2 new discussions', 'blue'],
  ['AI', 'Technology & AI', '8 new posts', 'ocean'],
  ['SB', 'Startup Builders', '4 new discussions', 'gold'],
]

function LeftSidebar({ onSelect, profile }: { onSelect: (item: string) => void; profile: UserProfile }) {
  const [joinedSuggestions, setJoinedSuggestions] = useState<string[]>([])
  const suggestedCommunities = [
    ['PX', 'Product & UX', '12.4K members'],
    ['AB', 'AI Builders', '8.7K members'],
    ['CP', 'Creative Professionals', '6.2K members'],
    ['DS', 'Design Systems', '5.4K members'],
  ]
  const toggleSuggestedCommunity = (community: string) => {
    setJoinedSuggestions(current => current.includes(community) ? current.filter(item => item !== community) : [...current, community])
  }

  return <aside className="left-sidebar">
    <section className="profile-card">
      <div className="profile-cover cover-image-container profile-cover-image">
        <AssetImage src="/nmellow/images/profile-card-cover.svg" alt="Layered sage hills in a calm landscape" width={1600} height={400} />
      </div>
      <div className="profile-details">
        <ProfileAvatar profile={profile} size="xl" />
        <h2>{profile.displayName}</h2>
        <p>{profile.bio}</p>
        <span>{profile.location || `@${profile.username}`}</span>
        <button className="nm-text-action" onClick={() => onSelect('Profile')}>View profile</button>
      </div>
    </section>
    <section className="sidebar-groups">
      <div className="sidebar-heading right-heading"><h2>My Communities</h2><button className="nm-text-action" onClick={() => onSelect('Communities')}>See all</button></div>
      {myCommunities.map(community => <button onClick={() => onSelect('Communities')} key={community[1]}><span className={`community-avatar ${community[3]}`}><Avatar entityType="community" initials={community[0]} /></span><span>{community[1]}<small>{community[2]}</small></span></button>)}

      <div className="sidebar-heading sidebar-section-heading right-heading"><h2>Suggested Communities</h2><button className="nm-text-action" onClick={() => onSelect('Communities')}>See all</button></div>
      <div className="sidebar-suggestions">
        {suggestedCommunities.map(community => <div className="sidebar-suggestion" key={community[1]}>
          <span className="community-avatar suggested"><Avatar entityType="community" initials={community[0]} /></span>
          <button className="suggestion-details" onClick={() => onSelect('Communities')}><strong>{community[1]}</strong><small>{community[2]}</small></button>
          <button className={joinedSuggestions.includes(community[1]) ? 'join-button joined' : 'join-button'} onClick={() => toggleSuggestedCommunity(community[1])}>{joinedSuggestions.includes(community[1]) ? 'Joined' : 'Join'}</button>
        </div>)}
      </div>
      <footer className="sidebar-footer"><span>Connect. Think. Share.</span><div><button disabled title="About page is not included">About</button><button disabled title="Privacy page is not included">Privacy</button><button disabled title="Terms page is not included">Terms</button><button disabled title="Help page is not included">Help</button></div><small>© 2025 nmellow</small></footer>
    </section>
  </aside>
}

type FeedMode = 'Balanced' | 'Topics Only' | 'Discover'
type FeedSort = 'Recommended' | 'Latest' | 'Popular' | 'Trending' | 'Most Discussed' | 'Most Liked' | 'Most Viewed'
type FeedAdvancedPreferences = {
  prioritizeConnections: boolean
  prioritizeFollowed: boolean
  preferredTypes: string[]
  useTopicSignals: boolean
  useEngagementSignals: boolean
  includeOutsideTopics: boolean
  recommendedContent: boolean
  suggestedPosts: boolean
  similarContent: boolean
  personalization: boolean
  contentRelevance: 'Focused' | 'Balanced' | 'Broad'
  hiddenTopics: string[]
}
type FeedPreset = {
  name: string
  mode: FeedMode
  sorting: FeedSort
  topicPreferences: TopicPreferences
  advanced: FeedAdvancedPreferences
}
type SettingsPreferences = Record<string, boolean | string | string[]>

const feedModes: { value: FeedMode; description: string; icon: IconName }[] = [
  { value: 'Balanced', description: 'A personalized, diverse mix from your network, topics, and discovery.', icon: 'sliders' },
  { value: 'Topics Only', description: 'Only posts that match at least one of your selected topics.', icon: 'bookmark' },
  { value: 'Discover', description: 'Eligible public posts across all topics, including interests beyond yours.', icon: 'compass' },
]

const feedSortOptions: { value: FeedSort; icon: IconName }[] = [
  { value: 'Recommended', icon: 'sparkle' },
  { value: 'Latest', icon: 'history' },
  { value: 'Popular', icon: 'chart' },
  { value: 'Trending', icon: 'activity' },
  { value: 'Most Discussed', icon: 'discuss' },
  { value: 'Most Liked', icon: 'heart' },
  { value: 'Most Viewed', icon: 'eye' },
]

const feedContentTypes = ['Post', 'Question', 'Poll', 'Event', 'Showcase', 'Help / Support', 'Fundraiser', 'Announcement']
const defaultAdvancedFeedPreferences = (): FeedAdvancedPreferences => ({
  prioritizeConnections: true,
  prioritizeFollowed: true,
  preferredTypes: [...feedContentTypes],
  useTopicSignals: true,
  useEngagementSignals: true,
  includeOutsideTopics: true,
  recommendedContent: true,
  suggestedPosts: true,
  similarContent: true,
  personalization: true,
  contentRelevance: 'Balanced',
  hiddenTopics: [],
})
const normalizeAdvancedFeedPreferences = (value: unknown): FeedAdvancedPreferences => {
  const defaults = defaultAdvancedFeedPreferences()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults
  const candidate = value as Partial<FeedAdvancedPreferences>
  return {
    prioritizeConnections: typeof candidate.prioritizeConnections === 'boolean' ? candidate.prioritizeConnections : defaults.prioritizeConnections,
    prioritizeFollowed: typeof candidate.prioritizeFollowed === 'boolean' ? candidate.prioritizeFollowed : defaults.prioritizeFollowed,
    preferredTypes: Array.isArray(candidate.preferredTypes) ? candidate.preferredTypes.filter(type => feedContentTypes.includes(type)) : defaults.preferredTypes,
    useTopicSignals: typeof candidate.useTopicSignals === 'boolean' ? candidate.useTopicSignals : defaults.useTopicSignals,
    useEngagementSignals: typeof candidate.useEngagementSignals === 'boolean' ? candidate.useEngagementSignals : defaults.useEngagementSignals,
    includeOutsideTopics: typeof candidate.includeOutsideTopics === 'boolean' ? candidate.includeOutsideTopics : defaults.includeOutsideTopics,
    recommendedContent: typeof candidate.recommendedContent === 'boolean' ? candidate.recommendedContent : defaults.recommendedContent,
    suggestedPosts: typeof candidate.suggestedPosts === 'boolean' ? candidate.suggestedPosts : defaults.suggestedPosts,
    similarContent: typeof candidate.similarContent === 'boolean' ? candidate.similarContent : defaults.similarContent,
    personalization: typeof candidate.personalization === 'boolean' ? candidate.personalization : defaults.personalization,
    contentRelevance: candidate.contentRelevance === 'Focused' || candidate.contentRelevance === 'Broad' ? candidate.contentRelevance : defaults.contentRelevance,
    hiddenTopics: Array.isArray(candidate.hiddenTopics) ? candidate.hiddenTopics.filter(topic => topicByName.has(topic)) : defaults.hiddenTopics,
  }
}
const defaultSettingsPreferences = (): SettingsPreferences => ({
  ...defaultModestyShieldPreferences,
  modestyCoverProfilePictures: false,
  modestyImageBlurMode: 'whole',
  modestyVideoBlurMode: 'scenes',
  profileVisibility: 'Public',
  personalInfoVisibility: 'Only me',
  followersVisibility: 'Connections',
  defaultAudience: 'Public',
  commentAudience: 'Everyone',
  reactionAudience: 'Everyone',
  shareAudience: 'Everyone',
  reshareAudience: 'Everyone',
  mentionAudience: 'Everyone',
  tagAudience: 'Connections',
  followAudience: 'Everyone',
  connectAudience: 'Everyone',
  interactionAudience: 'Everyone',
  tagReview: true,
  discoverByEmail: false,
  discoverByPhone: false,
  searchEngineDiscovery: false,
  activeStatus: true,
  readReceipts: true,
  activityVisibility: false,
  hiddenWords: [],
  sensitiveContent: 'Blur',
  reactionVisibility: 'Everyone',
  allowContentSharing: true,
  loginAlerts: true,
  suspiciousActivityAlerts: true,
  pushNotifications: true,
  inAppNotifications: true,
  emailNotifications: false,
  notifyReactions: true,
  notifyComments: true,
  notifyMentions: true,
  notifyConnections: true,
  notifyShares: true,
  notifyMessages: true,
  notifyMessageRequests: true,
  notifyRecommendations: true,
  notifySuggestedPeople: false,
  notifyTrending: false,
  notifySecurity: true,
  notifyAccount: true,
  notifyProduct: false,
  notificationFrequency: 'Real time',
  digestFrequency: 'Weekly',
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  notificationsPaused: false,
  whoCanMessage: 'Connections',
  whoCanSendMessageRequests: 'Everyone',
  messageRequestFiltering: 'Filtered',
  spamProtection: true,
  groupInvites: 'Connections',
  contactSync: false,
  connectionRequests: 'Everyone',
  unwantedMessageFiltering: true,
  adPersonalization: false,
  activityBasedAds: false,
  adTopics: [],
  sensitiveAdRestrictions: true,
  advertiserActivity: false,
  language: 'English',
  country: 'United States',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  textSize: 'Default',
  reducedMotion: false,
  highContrast: false,
  readabilityMode: false,
  mediaAutoplay: 'Wi-Fi only',
  dataSaver: false,
  dataPersonalization: true,
  locationPermission: false,
  accountStatus: 'Active',
  accountPhone: '',
  accountBirthday: '',
  accountGender: 'Prefer not to say',
  recoveryEmail: '',
  recoveryPhone: '',
  dailyUsageLimit: 'Off',
  breakReminders: false,
  feedSessionReminders: false,
})
const normalizeSettingsPreferences = (value: unknown): SettingsPreferences => {
  const defaults = defaultSettingsPreferences()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults
  const candidate = value as SettingsPreferences
  return {
    ...Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
      const next = candidate[key]
      if (Array.isArray(fallback)) return [key, Array.isArray(next) ? next.filter(item => typeof item === 'string') : fallback]
      return [key, typeof next === typeof fallback ? next : fallback]
    })),
    ...normalizeModestyShieldPreferences(candidate),
    modestyImageBlurMode: candidate.modestyImageBlurMode === 'regions' ? 'regions' : 'whole',
    modestyVideoBlurMode: candidate.modestyVideoBlurMode === 'whole' ? 'whole' : 'scenes',
  }
}

const defaultFeedTopics = ['Technology', 'Design']

const defaultFeedTopicPreferences = (): TopicPreferences => Object.fromEntries(defaultFeedTopics.map(name => [name, { mode: 'all', included: [], excluded: [] } satisfies TopicPreference]))

const normalizeTopicPreferences = (value: unknown): TopicPreferences => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const normalized: TopicPreferences = {}
  Object.entries(value).forEach(([name, candidate]) => {
    const definition = topicByName.get(name)
    if (!definition || !candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return
    const raw = candidate as Partial<TopicPreference>
    const included = Array.isArray(raw.included) ? raw.included.filter(item => typeof item === 'string' && definition.subtopics.includes(item)) : []
    const excluded = Array.isArray(raw.excluded) ? raw.excluded.filter(item => typeof item === 'string' && definition.subtopics.includes(item)) : []
    const selected = raw.mode === 'custom' ? included : definition.subtopics.filter(item => !excluded.includes(item))
    normalized[name] = selected.length === definition.subtopics.length
      ? { mode: 'all', included: [], excluded: [] }
      : { mode: 'custom', included: [...new Set(selected.filter(item => !excluded.includes(item)))], excluded: [] }
  })
  return normalized
}

const migrateLegacyFeedTopics = (value: unknown): TopicPreferences => {
  if (!Array.isArray(value)) return defaultFeedTopicPreferences()
  const aliases: Record<string, string> = {
    'Product Design': 'Design', 'UX/UI Design': 'Design', AI: 'Technology', Startups: 'Business & Entrepreneurship',
    Business: 'Business & Entrepreneurship', 'Health & Wellness': 'Health & Medicine', Productivity: 'Personal Development',
    Lifestyle: 'Home & Living', Culture: 'Society & Social Issues', Environment: 'Nature & Environment', 'Personal Growth': 'Personal Development',
  }
  const names = [...new Set(value.map(item => typeof item === 'string' ? aliases[item] || item : '').filter(name => topicByName.has(name)))]
  return names.length ? Object.fromEntries(names.map(name => [name, { mode: 'all', included: [], excluded: [] } satisfies TopicPreference])) : defaultFeedTopicPreferences()
}

const effectiveTopicNames = (preferences: TopicPreferences) => Object.entries(preferences).flatMap(([name, preference]) => {
  const definition = topicByName.get(name)
  if (!definition) return []
  if (preference.mode === 'all') return [name, ...definition.subtopics.filter(subtopic => !preference.excluded.includes(subtopic))]
  return preference.included.filter(subtopic => !preference.excluded.includes(subtopic))
})

function FeedHeader({ onCustomize, sorting, onSortingChange }: { onCustomize: () => void; sorting: FeedSort; onSortingChange: (sorting: FeedSort) => void }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])
  return <div className="feed-header">
    <div className="feed-select-wrap" ref={menuRef}>
      <button className="feed-select" aria-label={`Sort feed: ${sorting}`} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}><span>{sorting}</span><Icon name="chevron" size={16} /></button>
      {open && <div className="feed-menu popover" role="menu" aria-label="Sort feed">{feedSortOptions.map(option => <button role="menuitemradio" aria-checked={option.value === sorting} className={option.value === sorting ? 'selected' : ''} key={option.value} onClick={() => { onSortingChange(option.value); setOpen(false) }}><Icon name={option.icon} size={16} /><span>{option.value}</span>{option.value === sorting && <Icon name="check" size={15} />}</button>)}</div>}
    </div>
    <div className="feed-header-actions">
      <button className="customize-button" onClick={onCustomize} aria-label="Feed Controls"><Icon name="sliders" size={16} /><span>Feed Controls</span></button>
    </div>
  </div>
}

export type PostData = {
  id: string;
  entityType?: MiniProfileEntity;
  initials: string; tone: string; name: string; meta: string; time: string; text: ReactNode;
  category?: string; tags?: string[]; image?: string; imageAlt?: string; verified?: boolean; stats: [number, number, number];
  likes?: number; views?: number
  type?: 'Post' | 'Question' | 'Poll' | 'Event' | 'Showcase' | 'Help / Support' | 'Fundraiser' | 'Announcement'; pollOptions?: string[]; pollVotes?: number[]; pollEnds?: string; attachment?: string;
  topicIds?: string[]; topicLabels?: string[]; hideStats?: boolean; searchText?: string
  audience?: string
  owned?: boolean
  mediaType?: 'photo' | 'video'
  videoSrc?: string
  imageScreening?: MediaScreeningResult
  videoScreening?: MediaScreeningResult
  featured?: boolean
  trendScore?: number
  imageLabel?: string
  imageTitle?: string
  fundraiser?: {
    hasTarget: boolean
    targetAmount?: number
    targetPublic: boolean
    raisedAmount?: number
    raisedAmountConfirmed?: boolean
    raisedPublic: boolean
    currency: string
    currencySymbol?: string
    verificationStatus: 'verified' | 'pending' | 'not_verified'
    paymentEligible: boolean
    demoOnly?: boolean
    durationMode: 'ongoing' | 'end_date'
    endDate?: string
    transparency?: {
      recipient?: { displayName?: string; type?: 'individual' | 'family' | 'nonprofit' | 'organization'; typeLabel?: string; status?: string; disclosureApproved: boolean; verified: boolean }
      organizer?: { displayName: string; relationship?: string; disclosureApproved: boolean; sameAsRecipient: boolean }
      purposeOfFunds?: { summary: string; allocationLabel?: string; allocations?: { label: string; percent: number }[]; disclosureApproved: boolean }
      verificationSummary?: string
      paymentDestination?: { displayName?: string; status?: string; disclosureApproved: boolean; verified: boolean }
    }
  }
}

type ReactionType = 'Like' | 'Love' | 'Helpful' | 'Insightful' | 'Funny'
type FollowProps = { followed: string[]; onToggleFollow: (name: string) => void }
type RelationshipProps = FollowProps & {
  connections: string[];
  followers: string[];
  requests: string[];
  pendingConnections: string[];
  hiddenPeople: string[];
  onConnect: (name: string) => void;
  onHide: (name: string) => void;
  onRespondRequest: (name: string, accept: boolean) => void;
}

const currentUserName = 'Alex Morgan'

const reactionOptions: { type: ReactionType; icon: IconName; className: string }[] = [
  { type: 'Like', icon: 'thumb', className: 'reaction-like' },
  { type: 'Love', icon: 'heart', className: 'reaction-love' },
  { type: 'Helpful', icon: 'bulb', className: 'reaction-helpful' },
  { type: 'Insightful', icon: 'sparkle', className: 'reaction-insightful' },
  { type: 'Funny', icon: 'smile', className: 'reaction-funny' },
]

const postMenuItems: { label: string; icon: IconName; muted?: boolean }[] = [
  { label: 'Show more like this', icon: 'eye' }, { label: 'Show less like this', icon: 'eyeOff' },
  { label: 'Mute this topic', icon: 'close' }, { label: 'Mute this creator', icon: 'close' },
  { label: 'Hide post', icon: 'eyeOff' }, { label: 'Report', icon: 'flag', muted: true },
  { label: 'Why am I seeing this?', icon: 'info' },
]

function Post({ data, followed = [], onToggleFollow, onOpenDetails, onBlockProfile, eagerMedia = false }: { data: PostData; followed?: string[]; onToggleFollow?: (name: string) => void; onOpenDetails?: () => void; onBlockProfile?: (name: string) => void; eagerMedia?: boolean }) {
  const [menu, setMenu] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [menuStatus, setMenuStatus] = useState('')
  const reactionKey = `nmellow:reaction:${data.id}`
  const [reaction, setReaction] = useState<ReactionType | null>(() => {
    if (typeof window === 'undefined') return null
    const saved = window.localStorage.getItem(reactionKey)
    return reactionOptions.some(option => option.type === saved) ? saved as ReactionType : null
  })
  const [reactionOpen, setReactionOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [reposted, setReposted] = useState(false)
  const [discussionOpen, setDiscussionOpen] = useState(false)
  const [discussionText, setDiscussionText] = useState('')
  const [discussionCount, setDiscussionCount] = useState(0)
  const [shareStatus, setShareStatus] = useState('')
  const [recipientDetailsOpen, setRecipientDetailsOpen] = useState(false)
  const [recipientDetailsStatus, setRecipientDetailsStatus] = useState('')
  const imageProtection = useMediaProtection({
    source: data.videoSrc ? '' : data.image || '',
    kind: 'image',
    surface: data.mediaType === 'video' ? 'preview' : 'feed',
    screening: data.imageScreening,
  })
  const voteKey = `nmellow:poll-vote:${data.id}`
  const [pollChoice, setPollChoice] = useState(() => typeof window === 'undefined' ? '' : window.localStorage.getItem(voteKey) ?? '')
  const [pendingPollChoice, setPendingPollChoice] = useState('')
  const reactionRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const recipientDialogRef = useRef<HTMLElement>(null)
  const selectedReaction = reactionOptions.find(option => option.type === reaction) ?? reactionOptions[0]
  const role = data.meta.split(' · ')[0]
  const canFollow = !!onToggleFollow && !data.owned && data.name !== currentUserName && !followed.includes(data.name)
  const pollCounts = data.pollVotes?.map((votes, index) => votes + (pollChoice === data.pollOptions?.[index] ? 1 : 0)) || []
  const pollVoteTotal = pollCounts.reduce((total, votes) => total + votes, 0)
  const pollPercentages = (() => {
    if (!pollVoteTotal) return []
    const exact = pollCounts.map(votes => votes / pollVoteTotal * 100)
    const rounded = exact.map(Math.floor)
    const remainderOrder = exact.map((value, index) => ({ index, fraction: value - rounded[index] })).sort((a, b) => b.fraction - a.fraction)
    const remainder = 100 - rounded.reduce((total, value) => total + value, 0)
    for (let index = 0; index < remainder; index += 1) rounded[remainderOrder[index].index] += 1
    return rounded
  })()
  const pollPercentage = (option: string, index: number) => {
    if (!data.pollVotes?.length) return pollChoice === option ? '100%' : '0%'
    return `${pollPercentages[index]}%`
  }
  const fundraiser = data.type === 'Fundraiser' ? data.fundraiser : undefined
  const targetVisible = !!(fundraiser?.hasTarget && fundraiser.targetPublic && typeof fundraiser.targetAmount === 'number' && Number.isFinite(fundraiser.targetAmount) && fundraiser.targetAmount > 0)
  const raisedVisible = !!(fundraiser?.raisedPublic && fundraiser.raisedAmountConfirmed === true && typeof fundraiser.raisedAmount === 'number' && Number.isFinite(fundraiser.raisedAmount) && fundraiser.raisedAmount >= 0)
  const fundraiserProgress = targetVisible && raisedVisible && fundraiser.targetAmount! > 0 ? Math.min(100, Math.round(fundraiser.raisedAmount! / fundraiser.targetAmount! * 1000) / 10) : null
  const formatFundraiserAmount = (amount: number) => fundraiser?.currencySymbol ? `${fundraiser.currencySymbol}${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : new Intl.NumberFormat('en-US', { style: 'currency', currency: fundraiser?.currency || 'USD', maximumFractionDigits: 0 }).format(amount)
  const campaignVerificationStatus = fundraiser?.verificationStatus || 'not_verified'
  const campaignVerificationLabel = campaignVerificationStatus === 'verified' ? 'Verified' : campaignVerificationStatus === 'pending' ? 'Pending Verification' : 'Not Verified'
  const campaignVerificationDetailsLabel = campaignVerificationStatus === 'verified' && fundraiser?.demoOnly ? 'Verified · Demo' : campaignVerificationLabel
  const donationsEnabled = campaignVerificationStatus === 'verified' && !!fundraiser?.paymentEligible && !fundraiser?.demoOnly
  const campaignDurationMode = fundraiser?.durationMode ?? (fundraiser?.endDate ? 'end_date' : 'ongoing')
  const campaignEndDate = campaignDurationMode === 'end_date' && fundraiser?.endDate ? new Date(`${fundraiser.endDate}T00:00:00`) : null
  const campaignEndDateValid = !!campaignEndDate && Number.isFinite(campaignEndDate.getTime())
  const campaignDaysRemaining = (() => {
    if (!campaignEndDateValid || !campaignEndDate) return null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return Math.ceil((campaignEndDate.getTime() - today.getTime()) / 86400000)
  })()
  const fundraiserRemainingTime = campaignDurationMode === 'ongoing' || campaignDaysRemaining === null ? '' : campaignDaysRemaining < 0 ? 'Ended' : campaignDaysRemaining === 0 ? 'Ends today' : `${campaignDaysRemaining} ${campaignDaysRemaining === 1 ? 'day' : 'days'} remaining`
  const campaignEndDateLabel = campaignEndDateValid && campaignEndDate ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(campaignEndDate) : ''
  const recipient = fundraiser?.transparency?.recipient
  const organizer = fundraiser?.transparency?.organizer
  const purposeOfFunds = fundraiser?.transparency?.purposeOfFunds
  const paymentDestination = fundraiser?.transparency?.paymentDestination
  const mediaProtected = !data.videoSrc && imageProtection.blurred

  useEffect(() => {
    if (!reactionOpen) return
    const close = (event: MouseEvent) => {
      if (!reactionRef.current?.contains(event.target as Node)) setReactionOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setReactionOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [reactionOpen])

  useEffect(() => {
    if (!menu) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menu])

  useEffect(() => {
    if (!recipientDetailsOpen) return
    recipientDialogRef.current?.querySelector<HTMLButtonElement>('.recipient-details-close')?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRecipientDetailsOpen(false)
      if (event.key !== 'Tab' || !recipientDialogRef.current) return
      const focusable = Array.from(recipientDialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex]:not([tabindex="-1"])'))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [recipientDetailsOpen])

  const selectReaction = (next: ReactionType) => {
    const updated = reaction === next ? null : next
    setReaction(updated)
    setReactionOpen(false)
    if (updated) window.localStorage.setItem(reactionKey, updated)
    else window.localStorage.removeItem(reactionKey)
  }

  const submitVote = () => {
    if (!pendingPollChoice || pollChoice) return
    setPollChoice(pendingPollChoice)
    window.localStorage.setItem(voteKey, pendingPollChoice)
  }

  const submitDiscussion = (event: React.FormEvent) => {
    event.preventDefault()
    if (!discussionText.trim()) return
    setDiscussionCount(count => count + 1)
    setDiscussionText('')
    setDiscussionOpen(false)
  }

  const sharePost = async () => {
    const shareData = { title: `${data.name} on nmellow`, text: data.text ? `${data.name} shared a post on nmellow.` : 'A post on nmellow.', url: window.location.href }
    try {
      if (navigator.share) await navigator.share(shareData)
      else {
        await navigator.clipboard.writeText(window.location.href)
        setShareStatus('Post link copied.')
      }
    } catch (error) {
      if ((error as DOMException).name !== 'AbortError') setShareStatus('Sharing is unavailable in this browser.')
    }
  }

  const handleMenuAction = (label: string) => {
    setMenu(false)
    if (label === 'Hide post' || label === 'Mute this creator') {
      setHidden(true)
      return
    }
    if (label === 'Report') {
      setReportOpen(true)
      return
    }
    setMenuStatus(label === 'Why am I seeing this?' ? 'This post appears because it matches your interests and community activity.' : 'Your feed preference was updated for this session.')
  }

  if (hidden) return null

  return <article className="post-card" data-post-id={data.id}>
    <header className="post-header">
      <Avatar entityType={data.entityType || 'other'} initials={data.initials} tone={data.tone} size="post" />
      <div className="post-author">
        <div className="post-author-top">
          <div className="post-identity"><strong>{data.name}</strong>{data.verified && <span className="verification"><Icon name="verified" size={13} state="active" /></span>}</div>
          {canFollow && <button className="post-follow" onClick={() => onToggleFollow?.(data.name)}>Follow</button>}
        </div>
        <small className="post-meta"><span>{role}</span><span>· {data.time}</span><span className="post-privacy" role="img" aria-label={data.audience || 'Public'} title={data.audience || 'Public'}>· <Icon name="globe" size={11} /></span>{data.featured && <b>Featured</b>}{onOpenDetails && <button className="post-open-details" onClick={onOpenDetails}>Open post</button>}</small>
      </div>
      <div className="post-menu-wrap" ref={menuRef}>
        <button className="more-button" aria-label="Post menu" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(!menu)}><Icon name="more" size={20} /></button>
        {menu && <div className="post-menu popover" role="menu">{postMenuItems.map(item => <button role="menuitem" className={item.muted ? 'muted' : ''} key={item.label} onClick={() => handleMenuAction(item.label)}><Icon name={item.icon} size={16} /><span>{item.label}</span></button>)}</div>}
      </div>
    </header>
    {data.type && data.type !== 'Post' && <span className="post-format-label">{data.type === 'Question' ? <Icon name="question" size={13} /> : <Icon name={data.type === 'Event' ? 'calendar' : data.type === 'Showcase' ? 'image' : data.type === 'Help / Support' ? 'question' : data.type === 'Fundraiser' ? 'creditCard' : data.type === 'Announcement' ? 'megaphone' : 'poll'} size={14} />}{data.type}</span>}
    <div className="post-copy">{data.text}</div>
    {data.attachment && <div className="post-attachment"><Icon name={data.attachment.startsWith('Video') ? 'video' : 'image'} size={17} />{data.attachment}</div>}
    {data.type === 'Poll' && data.pollOptions && <div className="post-poll">
      {data.pollOptions.map((option, index) => <button className={`${pendingPollChoice === option ? 'selected' : ''} ${pollChoice === option ? 'voted' : ''}`} disabled={!!pollChoice} onClick={() => setPendingPollChoice(option)} key={option}><span>{option}</span>{pollChoice && <strong>{pollPercentage(option, index)}</strong>}</button>)}
      <footer><span>{data.pollVotes ? `${pollVoteTotal} votes${pollChoice ? ' · Vote recorded' : data.pollEnds ? ` · ${data.pollEnds}` : ''}` : pollChoice ? '1 vote · Vote recorded' : 'Choose one option'}</span>{!pollChoice && <button onClick={submitVote} disabled={!pendingPollChoice}>Vote</button>}</footer>
    </div>}
    {data.tags && <div className="post-tags">{data.tags.map(tag => <button key={tag} disabled title="Topic pages are not available in this preview">#{tag}</button>)}</div>}
    {(data.image || data.videoSrc) && <div data-screening-status={data.videoSrc ? undefined : imageProtection.screeningStatus} className={`post-image ${data.mediaType === 'video' || data.videoSrc ? 'video-media' : ''}${data.type === 'Event' ? ' cover-image-container cover-post-image' : ''}${mediaProtected ? ' modesty-protected' : ''}${data.videoSrc ? ' playable-video' : ''}`}>
      {data.videoSrc
        ? <ShieldedVideo key={data.videoSrc} source={data.videoSrc} poster={data.image} screening={data.videoScreening} posterScreening={data.imageScreening} renderIcon={renderIcon} />
        : <AssetImage src={data.image} alt={mediaProtected ? 'Image blurred by Modesty Shield' : data.imageAlt} loading={eagerMedia ? 'eager' : 'lazy'} />}
      {data.mediaType === 'video' && !data.videoSrc && !mediaProtected && <button className="video-play" onClick={onOpenDetails} disabled={!onOpenDetails} aria-label="Open video post"><Icon name="video" size={22} /></button>}
      {!data.videoSrc && <div className="post-media-caption"><span>{data.imageLabel || (data.mediaType === 'video' ? 'VIDEO NOTE' : 'FIELD NOTE · 5 MIN READ')}</span><strong>{data.imageTitle || 'Designing places that invite us to stay awhile'}</strong></div>}
      {!data.videoSrc && <MediaProtectionNotice protection={imageProtection} kind="image" renderIcon={renderIcon} />}
      {!data.videoSrc && <MediaScreeningStatusNotice protection={imageProtection} />}
    </div>}
    {data.type === 'Fundraiser' && <section className="fundraiser-summary">
      {(raisedVisible || targetVisible || fundraiserRemainingTime) && <div className="fundraiser-funding-row">{(raisedVisible || targetVisible) && <div className="fundraiser-amounts">{raisedVisible && <span><small>Raised</small><strong>{formatFundraiserAmount(fundraiser.raisedAmount!)}</strong></span>}{targetVisible && <span><small>Target</small><strong>{formatFundraiserAmount(fundraiser.targetAmount!)}</strong></span>}</div>}{fundraiserRemainingTime && <span className="fundraiser-end-date">{fundraiserRemainingTime}</span>}</div>}
      {fundraiserProgress !== null && <div className="fundraiser-progress"><progress value={fundraiserProgress} max={100}>{fundraiserProgress}%</progress><small>{fundraiserProgress}% funded</small></div>}
      <footer className="fundraiser-action-row"><span className={`campaign-status ${campaignVerificationStatus}`}><i><Icon name={campaignVerificationStatus === 'verified' ? 'check' : campaignVerificationStatus === 'pending' ? 'history' : 'info'} size={campaignVerificationStatus === 'verified' ? 10 : 14} /></i>{campaignVerificationLabel}</span><div><button className="recipient-details-button" type="button" aria-label="View recipient details" title="View recipient details" onClick={() => { setRecipientDetailsStatus(''); setRecipientDetailsOpen(true) }}><Icon name="eye" size={17} /></button><button className="donate-button" type="button" disabled={!donationsEnabled} title={!donationsEnabled ? fundraiser?.demoOnly ? 'Payment processing is not connected.' : 'Donations require campaign verification and payment eligibility.' : undefined} onClick={() => setMenuStatus('Donation checkout requires the configured payment service.')}><Icon name="heart" size={15} />Donate</button></div></footer>
    </section>}
    {!!data.topicLabels?.length && <div className="post-topic-labels">{data.topicLabels.slice(0, 3).map(topic => <span key={topic}>{topic}</span>)}</div>}
    {!data.hideStats && <div className="post-stats"><span>{data.stats[0] + (reaction ? 1 : 0)} reactions</span><span>{data.stats[1] + discussionCount} discussions · {data.stats[2] + (reposted ? 1 : 0)} reposts</span></div>}
    <footer className="interaction-row">
      <div className="reaction-control" ref={reactionRef}>
        <button className={reaction ? `active ${selectedReaction.className}` : ''} onClick={() => setReactionOpen(value => !value)} aria-expanded={reactionOpen} aria-haspopup="menu">
          {reaction ? <Icon name={selectedReaction.icon} size={18} /> : <Icon name="thumb" size={18} />}<span>{reaction ?? 'React'}</span>
        </button>
        {reactionOpen && <div className="reaction-picker" role="menu" aria-label="Choose a reaction">
          {reactionOptions.map(option => <button className={`${option.className} ${reaction === option.type ? 'selected' : ''}`} role="menuitemradio" aria-checked={reaction === option.type} title={reaction === option.type ? `Remove ${option.type} reaction` : `React with ${option.type}`} onClick={() => selectReaction(option.type)} key={option.type}>
            <i><Icon name={option.icon} size={18} /></i><span>{option.type}</span>
          </button>)}
        </div>}
      </div>
      <button className={discussionOpen ? 'active' : ''} aria-expanded={discussionOpen} onClick={() => setDiscussionOpen(open => !open)}><Icon name="discuss" size={18} /><span>Discuss</span></button>
      <button className={reposted ? 'active' : ''} aria-pressed={reposted} onClick={() => setReposted(value => !value)}><Icon name="repost" size={18} /><span>{reposted ? 'Reposted' : 'Repost'}</span></button>
      <button onClick={sharePost}><Icon name="share" size={18} /><span>Share</span></button>
      <button className={saved ? 'active save' : ''} onClick={() => setSaved(!saved)} aria-label={saved ? 'Remove bookmark' : 'Bookmark'}><Icon name="bookmark" size={18} /><span>Bookmark</span></button>
    </footer>
    {discussionOpen && <form className="discussion-composer" onSubmit={submitDiscussion}><NmTextarea value={discussionText} onChange={event => setDiscussionText(event.target.value)} placeholder="Add to the discussion" aria-label="Discussion response" rows={2} /><button type="submit" disabled={!discussionText.trim()}>Discuss</button></form>}
    {(shareStatus || menuStatus) && <p className="post-action-status" role="status">{shareStatus || menuStatus}</p>}
    {recipientDetailsOpen && <div className="modal-backdrop recipient-details-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setRecipientDetailsOpen(false) }}><section ref={recipientDialogRef} className="profile-details-dialog recipient-details-dialog" role="dialog" aria-modal="true" aria-labelledby={`recipient-details-${data.id}`}><header><div><span>CAMPAIGN TRANSPARENCY</span><h2 id={`recipient-details-${data.id}`}>Recipient details</h2></div><button className="recipient-details-close" type="button" onClick={() => setRecipientDetailsOpen(false)} aria-label="Close recipient details"><Icon name="close" size={18} /></button></header><div className="recipient-details-content">
      <section><h3>Recipient</h3>{recipient?.disclosureApproved && (recipient.verified || fundraiser?.demoOnly) && recipient.displayName ? <p><strong>{recipient.displayName}</strong><span>{recipient.typeLabel || recipient.type || 'Recipient type not provided'}</span>{recipient.status && <span>{recipient.status}</span>}</p> : <p><span>{recipient && !recipient.verified ? 'Not yet verified' : 'Not provided'}</span></p>}</section>
      <section><h3>Organizer</h3>{organizer?.disclosureApproved ? <p><strong>{organizer.displayName}</strong><span>{organizer.sameAsRecipient ? 'Organizer and recipient are the same party.' : organizer.relationship || 'Relationship to recipient not provided.'}</span></p> : <p><span>Not provided</span></p>}</section>
      <section><h3>Purpose of Funds</h3><p><span>{purposeOfFunds?.disclosureApproved ? purposeOfFunds.summary : 'Not provided'}</span></p>{purposeOfFunds?.disclosureApproved && purposeOfFunds.allocations?.length ? <div className="fundraiser-allocations"><small>{purposeOfFunds.allocationLabel || 'Proposed allocation'}</small>{purposeOfFunds.allocations.map(item => <span key={item.label}><strong>{item.percent}%</strong>{item.label}</span>)}</div> : null}</section>
      <section><h3>Campaign Duration</h3><p><strong>{campaignDurationMode === 'ongoing' ? 'Ongoing campaign' : fundraiserRemainingTime || 'End date not provided'}</strong><span>{campaignDurationMode === 'ongoing' ? 'No end date' : campaignEndDateLabel ? `End date: ${campaignEndDateLabel}` : 'No valid end date is available.'}</span></p></section>
      <section><h3>Verification</h3><p><strong>{campaignVerificationDetailsLabel}</strong><span>{fundraiser?.transparency?.verificationSummary || (campaignVerificationStatus === 'verified' ? 'Campaign verification is confirmed. No additional checks are approved for public disclosure.' : campaignVerificationStatus === 'pending' ? 'Campaign checks are in progress. No outcome has been confirmed.' : 'Campaign verification checks have not been completed.')}</span></p></section>
      <section><h3>Payment Destination</h3>{paymentDestination?.disclosureApproved && (paymentDestination.verified || fundraiser?.demoOnly) && paymentDestination.displayName ? <p><strong>{paymentDestination.displayName}</strong>{paymentDestination.status && <span>{paymentDestination.status}</span>}</p> : <p><span>{paymentDestination && !paymentDestination.verified ? 'Not yet verified' : 'Not provided'}</span></p>}</section>
    </div><footer><button type="button" onClick={() => setRecipientDetailsStatus('Campaign reporting requires the moderation service and is unavailable in this preview.')}><Icon name="flag" size={15} />Report Campaign</button></footer>{recipientDetailsStatus && <p className="recipient-details-status" role="status">{recipientDetailsStatus}</p>}</section></div>}
    {reportOpen && <ReportPostModal post={data} canBlockProfile={!data.owned && data.name !== currentUserName} onClose={() => setReportOpen(false)} onComplete={({ hidePost, blockProfile }) => {
      setReportOpen(false)
      if (blockProfile) onBlockProfile?.(data.name)
      if (hidePost || (blockProfile && !onBlockProfile)) setHidden(true)
    }} renderIcon={renderIcon} />}
  </article>
}

const demoCampaignEndDate = (daysFromToday: number) => {
  const date = new Date()
  date.setDate(date.getDate() + daysFromToday)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const demoPosts: PostData[] = [
  {
    id: 'demo-community-lab-hours',
    initials: 'HO', tone: 'gold', name: 'Hana Okafor', meta: 'Community programs coordinator · Demo account', time: '15m', category: 'Education',
    type: 'Announcement', stats: [18, 3, 4], likes: 14, views: 286, trendScore: 74,
    topicLabels: ['Education', 'Technology'], tags: ['CommunityLab', 'OpenHours'],
    text: <><p><strong>Community lab hours are expanding this month</strong></p><p>Starting Monday, the digital learning lab will stay open until 8 PM on Tuesdays and Thursdays. Mentors will be available for portfolio reviews, device setup, and beginner coding questions.</p></>,
  },
  {
    id: 'demo-lena-simple-products',
    initials: 'LO', tone: 'plum', name: 'Lena Ortiz', meta: 'Product designer · Demo account', time: '38m', category: 'Product Design',
    type: 'Post', stats: [486, 52, 37], likes: 401, views: 6840, trendScore: 96,
    topicLabels: ['Product Design', 'Technology', 'UX/UI Design'], tags: ['ProductDesign', 'SimpleProducts'],
    text: <><p><strong>The products I trust most are often the ones that do less—but make every action feel deliberate.</strong></p><p>Feature lists are easy to compare. Confidence is harder to measure. Clear language, predictable navigation, and a graceful way back usually matter more than one more dashboard.</p></>,
    image: 'https://images.unsplash.com/photo-1558655146-364adaf1fcc9?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080', imageAlt: 'A smartphone displaying a simple interface beside a desktop computer', imageLabel: 'PRODUCT NOTE', imageTitle: 'Simplicity is a feature people can feel',
  },
  {
    id: 'demo-keiko-app-trust',
    initials: 'KM', tone: 'ocean', name: 'Keiko Matsuda', meta: 'UX researcher · Demo account', time: '1h', category: 'UX/UI Design',
    type: 'Question', stats: [92, 118, 16], likes: 71, views: 1940, trendScore: 88,
    topicLabels: ['UX/UI Design', 'Technology'], tags: ['Trust', 'UXResearch'],
    text: <><p><strong>What makes you trust a new app enough to use it every day?</strong></p><p>I’m curious about the moment an unfamiliar product starts to feel dependable. Is it transparent permissions, reliable performance, thoughtful onboarding, recommendations from people you know—or something less obvious?</p></>,
  },
  {
    id: 'demo-sofia-design-critique-event',
    initials: 'SM', tone: 'forest', name: 'Sofia Marin', meta: 'Design community host · Demo account', time: '3h', category: 'Education',
    type: 'Event', stats: [146, 24, 39], likes: 119, views: 2310, trendScore: 81,
    topicLabels: ['Product Design', 'Education', 'UX/UI Design'], tags: ['DesignWorkshop', 'CommunityEvent'],
    text: <><p><strong>Designing Better Critiques: A practical online workshop</strong></p><p>Bring one work-in-progress screen and leave with a repeatable critique format that keeps feedback specific, generous, and useful.</p><p><strong>Next Saturday · 10:00 AM–12:00 PM PT · Online</strong><br />128 attending · 74 interested</p></>,
    image: 'https://images.unsplash.com/photo-1753162657110-9181a3bd206b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080', imageAlt: 'Two people discussing design work together in a studio', imageLabel: 'ONLINE WORKSHOP', imageTitle: 'Designing Better Critiques',
  },
  {
    id: 'demo-malik-career-reflection',
    initials: 'MT', tone: 'clay', name: 'Malik Thompson', meta: 'Learning designer · Demo account', time: '7h', category: 'Personal Growth',
    type: 'Post', stats: [73, 19, 8], likes: 59, views: 1120, trendScore: 52,
    topicLabels: ['Personal Growth', 'Education', 'Productivity'], tags: ['CareerGrowth', 'Learning'],
    text: <><p>I used to think career progress meant having a five-year plan. Lately, a better question has been: <strong>what kind of problems do I want to become useful at solving?</strong></p><p>That shift made the next step smaller and much more actionable.</p></>,
  },
  {
    id: 'demo-owen-notification-poll',
    initials: 'OP', tone: 'gold', name: 'Owen Park', meta: 'Product strategist · Demo account', time: '1d', category: 'Technology',
    type: 'Poll', stats: [121, 34, 14], likes: 96, views: 3180, trendScore: 68,
    topicLabels: ['Technology', 'Lifestyle', 'Productivity'], tags: ['DigitalWellbeing', 'Notifications'],
    pollOptions: ['Only people and direct messages', 'Calendar and time-sensitive alerts', 'A small daily digest', 'Almost everything'],
    pollVotes: [176, 128, 72, 36], pollEnds: '2 days left',
    text: <><p><strong>Which notifications have genuinely earned a place on your lock screen?</strong></p><p>I’m testing a calmer phone setup and would love to know where others draw the line.</p></>,
  },
  {
    id: 'demo-nadia-portfolio-help',
    initials: 'NR', tone: 'plum', name: 'Nadia Rahman', meta: 'Career-switching student · Demo account', time: '2d', category: 'Education',
    type: 'Help / Support', stats: [31, 47, 5], likes: 24, views: 824, trendScore: 42,
    topicLabels: ['Education', 'Personal Growth', 'Product Design'], tags: ['PortfolioHelp', 'CareerChange'],
    text: <><p><strong>Help reviewing my first UX case study</strong></p><p>I’m moving from customer support into product design and struggling to show how interview notes led to the final decisions. The screens are clear, but the reasoning still reads like a timeline.</p><p><strong>Support category: Portfolio feedback</strong> — I’d be grateful for practical examples of how to structure the “why” without making the case study twice as long.</p></>,
  },
  {
    id: 'demo-jules-civic-dashboard',
    initials: 'JC', tone: 'ocean', name: 'Jules Carter', meta: 'Interaction designer · Demo account', time: '4d', category: 'UX/UI Design',
    type: 'Showcase', stats: [642, 61, 84], likes: 528, views: 9120, trendScore: 84,
    topicLabels: ['UX/UI Design', 'Product Design', 'Technology'], tags: ['DashboardDesign', 'CivicTech'],
    text: <><p><strong>ClearCity — a calmer dashboard for neighborhood service requests</strong></p><p>This concept brings street repairs, waste collection, and permit updates into one accessible timeline. The focus was plain-language status updates rather than adding more charts.</p><p><strong>Tools:</strong> Figma, prototyping, accessibility testing · <strong>Project:</strong> clearcity.demo</p></>,
    image: 'https://images.unsplash.com/photo-1558655146-d09347e92766?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080', imageAlt: 'A desktop monitor showing a polished interface in a bright workspace', imageLabel: 'PROJECT SHOWCASE', imageTitle: 'ClearCity service request dashboard',
  },
  {
    id: 'demo-eli-mentorship-announcement',
    initials: 'EN', tone: 'forest', name: 'Eli Navarro', meta: 'Design operations lead · Demo account', time: '1w', category: 'Business',
    type: 'Announcement', stats: [204, 38, 51], likes: 171, views: 3760, trendScore: 37,
    topicLabels: ['Business', 'Product Design', 'Culture'], tags: ['Mentorship', 'DesignCareers'],
    text: <><p><strong>Applications are open for the autumn design mentorship circle</strong></p><p>Twelve early-career designers will be paired with volunteer mentors for six small-group sessions focused on communication, critique, and navigating the first years of product work.</p><p>Applications close Friday. Participation is free.</p></>,
  },
  {
    id: 'demo-little-steps-childrens-foundation',
    entityType: 'organization', initials: 'LS', tone: 'gold', name: 'Little Steps Children’s Foundation', meta: 'Children’s charity organization', time: '5h', category: 'Education',
    type: 'Fundraiser', stats: [184, 29, 41], likes: 151, views: 3260, trendScore: 79,
    topicLabels: ['Education', 'Culture', 'Personal Growth'], tags: ['Community', 'SocialImpact'],
    text: <><p><strong>Better Care and Learning for Every Child</strong></p><p>A community campaign supporting educational supplies, nutritious meals, basic care, and learning materials for children from low-income families.</p><p><strong>Organizer:</strong> Little Steps Community Team · <strong>Location:</strong> Dhaka, Bangladesh.</p><p>Donations and payment processing are not currently available.</p></>,
    image: littleStepsClassroom, imageAlt: 'Generic illustration of simplified, non-identifying children learning in a welcoming classroom', imageLabel: 'CHILDREN’S CHARITY CAMPAIGN', imageTitle: 'Better Care and Learning for Every Child',
    fundraiser: {
      hasTarget: true, targetAmount: 100000, targetPublic: true, raisedAmount: 64500, raisedAmountConfirmed: true, raisedPublic: true, currency: 'BDT', currencySymbol: '৳', verificationStatus: 'verified', paymentEligible: false, demoOnly: true, durationMode: 'end_date', endDate: demoCampaignEndDate(30),
      transparency: {
        recipient: { displayName: 'Little Steps Children’s Foundation', type: 'organization', typeLabel: 'Children’s charity organization', status: 'Fictional demo organization', disclosureApproved: true, verified: false },
        organizer: { displayName: 'Little Steps Community Team', relationship: 'Campaign organized on behalf of the fictional foundation.', disclosureApproved: true, sameAsRecipient: false },
        purposeOfFunds: { summary: 'Support essential educational supplies, nutritious meals, and basic care for children from low-income families.', allocationLabel: 'Fictional proposed budget — not audited expenditure', allocations: [{ label: 'Educational supplies', percent: 45 }, { label: 'Nutritious meals', percent: 35 }, { label: 'Basic care and learning materials', percent: 20 }], disclosureApproved: true },
        verificationSummary: 'Illustrative verification UI for design testing. No real organization or campaign verification has occurred.',
        paymentDestination: { displayName: 'Fictional organization, demo only', status: 'Payment status: Not connected', disclosureApproved: true, verified: false },
      },
    },
  },
  {
    id: 'demo-amara-garden-fundraiser',
    initials: 'AO', tone: 'clay', name: 'Amara Okoye', meta: 'Neighborhood garden volunteer', time: '1w', category: 'Environment',
    type: 'Fundraiser', stats: [267, 44, 73], likes: 221, views: 5480, trendScore: 45,
    topicLabels: ['Environment', 'Culture', 'Health & Wellness'], tags: ['CommunityGarden', 'SocialImpact'],
    text: <><p><strong>Help restore the Cedar Street teaching garden</strong></p><p>Our volunteer-run garden provides free weekend growing classes and fresh produce for two neighborhood food cupboards. This campaign would replace damaged raised beds and add an accessible path for older gardeners.</p><p>Donations and payment collection are not currently enabled.</p></>,
    image: 'https://images.unsplash.com/photo-1788538812851-9aacd4189fa8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080', imageAlt: 'Volunteers tending wooden garden beds in a community vegetable garden', imageLabel: 'COMMUNITY CAMPAIGN', imageTitle: 'Restore the Cedar Street teaching garden',
    fundraiser: { hasTarget: true, targetAmount: 12000, targetPublic: true, raisedPublic: true, currency: 'USD', verificationStatus: 'not_verified', paymentEligible: false, durationMode: 'end_date', endDate: demoCampaignEndDate(18), transparency: { recipient: { type: 'organization', disclosureApproved: false, verified: false }, organizer: { displayName: 'Amara Okoye', relationship: 'Volunteer campaign organizer', disclosureApproved: true, sameAsRecipient: false }, purposeOfFunds: { summary: 'Replace damaged raised beds and add an accessible path for older community gardeners.', disclosureApproved: true }, verificationSummary: 'Campaign identity and payment destination checks have not been completed.' } },
  },
]

function FeedTopics({ topicPreferences, onTopicPreferencesChange }: { topicPreferences: TopicPreferences; onTopicPreferencesChange: (preferences: TopicPreferences) => void }) {
  const [topicQuery, setTopicQuery] = useState('')
  const [expandedTopics, setExpandedTopics] = useState<string[]>([])
  const [draggedTopic, setDraggedTopic] = useState('')
  const [dragOverTopic, setDragOverTopic] = useState('')
  const selectedTopics = Object.keys(topicPreferences)
  const normalizedQuery = topicQuery.trim().toLowerCase()
  const searchResults = normalizedQuery ? topicTaxonomy.flatMap(definition => {
    const results: { parent: string; subtopic?: string }[] = []
    if (topicMatchesSearch(definition.name, normalizedQuery)) results.push({ parent: definition.name })
    definition.subtopics.forEach(subtopic => {
      if (topicMatchesSearch(subtopic, normalizedQuery)) results.push({ parent: definition.name, subtopic })
    })
    return results
  }) : []
  const suggestedTopics = topicTaxonomy.filter(definition => !topicPreferences[definition.name]).slice(0, 6)
  const addParent = (name: string) => {
    if (!topicPreferences[name]) onTopicPreferencesChange({ ...topicPreferences, [name]: { mode: 'all', included: [], excluded: [] } })
    setTopicQuery('')
  }
  const removeParent = (name: string) => {
    const next = { ...topicPreferences }
    delete next[name]
    onTopicPreferencesChange(next)
    setExpandedTopics(current => current.filter(item => item !== name))
  }
  const reorderTopic = (source: string, target: string) => {
    if (!source || source === target) return
    const entries = Object.entries(topicPreferences)
    const sourceIndex = entries.findIndex(([name]) => name === source)
    const targetIndex = entries.findIndex(([name]) => name === target)
    if (sourceIndex < 0 || targetIndex < 0) return
    const [moved] = entries.splice(sourceIndex, 1)
    entries.splice(targetIndex, 0, moved)
    onTopicPreferencesChange(Object.fromEntries(entries))
  }
  const moveTopic = (name: string, direction: -1 | 1) => {
    const index = selectedTopics.indexOf(name)
    const target = selectedTopics[index + direction]
    if (target) reorderTopic(name, target)
  }
  const finishReorder = () => {
    setDraggedTopic('')
    setDragOverTopic('')
  }
  const setPreference = (name: string, preference: TopicPreference) => onTopicPreferencesChange({ ...topicPreferences, [name]: preference })
  const selectSubtopic = (parent: string, subtopic: string) => {
    const current = topicPreferences[parent]
    if (!current || current.mode === 'all') setPreference(parent, { mode: 'all', included: [], excluded: [] })
    else setPreference(parent, { mode: 'custom', included: [...new Set([...current.included, subtopic])], excluded: [] })
    setExpandedTopics(currentExpanded => currentExpanded.includes(parent) ? currentExpanded : [...currentExpanded, parent])
    setTopicQuery('')
  }
  const toggleSubtopic = (parent: string, subtopic: string) => {
    const current = topicPreferences[parent]
    if (!current) return
    const definition = topicByName.get(parent)
    if (!definition) return
    const currentSelection = current.mode === 'all' ? definition.subtopics : current.included
    const selected = currentSelection.includes(subtopic)
    const included = selected ? currentSelection.filter(item => item !== subtopic) : [...new Set([...currentSelection, subtopic])]
    setPreference(parent, included.length === definition.subtopics.length ? { mode: 'all', included: [], excluded: [] } : { mode: 'custom', included, excluded: [] })
  }
  return <section className="feed-topic-section">
        <div className="feed-control-heading"><div><h3>Topics</h3><small>{selectedTopics.length} {selectedTopics.length === 1 ? 'topic' : 'topics'} selected</small></div></div>
        {!!selectedTopics.length && <div className="selected-topic-list">{selectedTopics.map(name => {
          const definition = topicByName.get(name)
          const preference = topicPreferences[name]
          if (!definition || !preference) return null
          const expanded = expandedTopics.includes(name)
          const selectedCount = preference.mode === 'all' ? definition.subtopics.length : preference.included.length
          const allSelected = selectedCount === definition.subtopics.length
          return <article className={`selected-topic${dragOverTopic === name && draggedTopic !== name ? ' drag-over' : ''}`} data-topic-name={name} onDragOver={event => { event.preventDefault(); setDragOverTopic(name) }} onDrop={event => { event.preventDefault(); reorderTopic(draggedTopic, name); finishReorder() }} key={name}>
            <div className="selected-topic-row"><button type="button" className="topic-drag-handle" draggable onDragStart={event => { setDraggedTopic(name); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', name) }} onDragEnd={finishReorder} onPointerDown={event => { if (event.pointerType === 'touch') { setDraggedTopic(name); event.currentTarget.setPointerCapture(event.pointerId) } }} onPointerMove={event => { if (!draggedTopic || event.pointerType !== 'touch') return; const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-topic-name]')?.dataset.topicName; if (target) setDragOverTopic(target) }} onPointerUp={event => { if (event.pointerType === 'touch' && dragOverTopic) reorderTopic(name, dragOverTopic); finishReorder() }} onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); moveTopic(name, -1) } else if (event.key === 'ArrowDown') { event.preventDefault(); moveTopic(name, 1) } }} aria-label={`Reorder ${name}. Use up and down arrow keys, or drag.`}><Icon name="gripHorizontal" size={15} /></button><button type="button" className="topic-name-button" title={name} onClick={() => setExpandedTopics(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name])}><strong>{topicDisplayName(name)}</strong><small>{allSelected ? 'All selected' : selectedCount ? `${selectedCount} of ${definition.subtopics.length} selected` : 'None selected'}</small></button><button type="button" className={expanded ? 'topic-chevron expanded' : 'topic-chevron'} onClick={() => setExpandedTopics(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name])} aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`}><Icon name="chevron" size={16} /></button><button type="button" className="remove-topic" onClick={() => removeParent(name)} aria-label={`Remove ${name}`}><Icon name="close" size={14} /></button></div>
            {expanded && <div className="subtopic-panel"><div className="subtopic-heading"><span><button type="button" onClick={() => setPreference(name, { mode: 'all', included: [], excluded: [] })}>Select all</button><button type="button" onClick={() => setPreference(name, { mode: 'custom', included: [], excluded: [] })}>Clear all</button></span></div><div className="subtopic-list">{definition.subtopics.map(subtopic => {
              const selected = preference.mode === 'all' || preference.included.includes(subtopic)
              return <label title={subtopic} key={subtopic}><input type="checkbox" checked={selected} onChange={() => toggleSubtopic(name, subtopic)} /><span>{topicDisplayName(subtopic)}</span></label>
            })}</div></div>}
          </article>
        })}</div>}
        <SearchBox className="topic-search" value={topicQuery} onChange={setTopicQuery} label="Search topics and subtopics" prefiltered options={searchResults.map(result => ({ id: `${result.parent}-${result.subtopic || 'topic'}`, label: topicDisplayName(result.subtopic || result.parent), description: result.subtopic ? topicDisplayName(result.parent) : 'Topic', selected: !!topicPreferences[result.parent] && !result.subtopic, onSelect: () => result.subtopic ? selectSubtopic(result.parent, result.subtopic) : addParent(result.parent) }))} />
        {!normalizedQuery && <div className="suggested-topic-list"><strong>Suggested topics</strong><div>{suggestedTopics.map(definition => <button type="button" title={definition.name} aria-label={`Select ${definition.name}`} onClick={() => addParent(definition.name)} key={definition.name}><Icon name="plus" size={12} />{topicDisplayName(definition.name)}</button>)}</div></div>}
        {!selectedTopics.length && <p className="feed-topic-note">Select a topic to personalize your feed. Topic preferences work with every feed mode.</p>}
      </section>
}

function FeedControls({ onClose, onMoreControls, onResetAll, modestyShield, onModestyShieldChange, mode, onModeChange, topicPreferences, onTopicPreferencesChange }: { onClose: () => void; onMoreControls: () => void; onResetAll: () => void; modestyShield: boolean; onModestyShieldChange: (enabled: boolean) => void; mode: FeedMode; onModeChange: (mode: FeedMode) => void; topicPreferences: TopicPreferences; onTopicPreferencesChange: (preferences: TopicPreferences) => void }) {
  const [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (confirmReset) setConfirmReset(false)
      else onClose()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [confirmReset, onClose])
  return <div className="drawer-backdrop" onMouseDown={onClose}>
    <aside className="feed-controls" onMouseDown={event => event.stopPropagation()}>
      <div className="feed-controls-scroll">
        <header><div><h2>Feed Controls</h2></div><button onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button></header>
        <p>Make nmellow more useful to you. Your choices shape what appears here, not what others can share.</p>
        <section className="modesty-shield-section"><div className="modesty-shield-row"><span><Icon name="shield" size={18} /></span><div><strong>Modesty Shield</strong></div><button type="button" role="switch" aria-label="Modesty Shield" aria-checked={modestyShield} className={modestyShield ? 'active' : ''} onClick={() => onModestyShieldChange(!modestyShield)}><i /></button></div></section>
      <section className="feed-mode-section"><h3>Feed mode</h3><div className="feed-mode-options" role="radiogroup" aria-label="Feed mode">
        {feedModes.map(option => <button type="button" role="radio" aria-checked={mode === option.value} className={mode === option.value ? 'selected' : ''} onClick={() => onModeChange(option.value)} key={option.value}><span><Icon name={option.icon} size={17} /></span><div><strong>{option.value}</strong></div>{mode === option.value && <Icon name="check" size={16} />}</button>)}
      </div></section>
      <FeedTopics topicPreferences={topicPreferences} onTopicPreferencesChange={onTopicPreferencesChange} />
      <button className="feed-more-controls" onClick={onMoreControls}><Icon name="sliders" size={16} /><span><strong>More Controls</strong></span><Icon name="chevron" size={14} /></button>
      </div>
      <footer className="feed-controls-footer"><button className="feed-reset-all" onClick={() => setConfirmReset(true)}><Icon name="refresh" size={15} />Reset All Preferences</button></footer>
    </aside>
    {confirmReset && <div className="feed-reset-confirm-backdrop" onMouseDown={event => { event.stopPropagation(); if (event.target === event.currentTarget) setConfirmReset(false) }}>
      <section className="feed-reset-confirm" role="alertdialog" aria-modal="true" aria-labelledby="feed-reset-title" aria-describedby="feed-reset-description">
        <span><Icon name="refresh" size={20} /></span>
        <h2 id="feed-reset-title">Reset all feed preferences?</h2>
        <p id="feed-reset-description">All feed customizations will be permanently reset to nmellow’s original default settings. This includes Modesty Shield, feed mode, sorting, topics, advanced controls, hidden content, and saved presets.</p>
        <div><button autoFocus onClick={() => setConfirmReset(false)}>Cancel</button><button className="confirm-reset" onClick={() => { onResetAll(); setConfirmReset(false) }}>Reset All</button></div>
      </section>
    </div>}
  </div>
}

function Toggle({ title, description, value, onChange }: { title: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  return <label className="toggle-row"><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={value} onChange={event => onChange(event.target.checked)} /></label>
}

type TrendingTopic = { name: string; metric: string }
type PeopleTab = 'Connected' | 'Followers' | 'Following' | 'People Want to Connect' | 'You Want to Connect' | 'People You May Know' | 'People With Similar Interests' | 'People in Your Communities'
type DiscoverFilter = 'Recommended' | 'Popular Topics' | 'Most Discussed' | 'Trending Topics'

const trendingTopics: TrendingTopic[] = [
  { name: 'Technology', metric: '2.4K posts' },
  { name: 'Product Design', metric: '1.8K posts' },
  { name: 'Artificial Intelligence', metric: '1.2K posts' },
  { name: 'Startups', metric: '986 posts' },
  { name: 'UX/UI Design', metric: '842 posts' },
  { name: 'Career & Work', metric: '729 posts' },
  { name: 'Health & Science', metric: '611 posts' },
  { name: 'Science & Space', metric: '438 posts' },
]

function TopicMetricChip({ topic, onSelect }: { topic: TrendingTopic; onSelect: (topic: string) => void }) {
  return <button className="topic-metric-chip" type="button" onClick={() => onSelect(topic.name)}><span className="topic-chip-label">{topic.name}</span><small>{topic.metric}</small></button>
}

type PersonRecord = {
  initials: string;
  name: string;
  role: string;
  tone: string;
  verified?: boolean;
  interests: string[];
  communities: string[];
}

const peopleDirectory: PersonRecord[] = [
  { initials: 'MC', name: 'Maya Chen', role: 'Design researcher', tone: 'plum', verified: true, interests: ['Technology', 'UXDesign'], communities: ['Thoughtful Creators'] },
  { initials: 'PN', name: 'Priya Nair', role: 'Design systems lead', tone: 'gold', interests: ['ProductDesign', 'UXDesign'], communities: ['Product Designers'] },
  { initials: 'EK', name: 'Elias Ko', role: 'Independent researcher', tone: 'ocean', interests: ['Technology', 'AI'], communities: ['Technology & AI'] },
  { initials: 'JL', name: 'Jonas Lind', role: 'Architect and urban observer', tone: 'forest', verified: true, interests: ['Culture', 'ProductDesign'], communities: ['Thoughtful Creators'] },
  { initials: 'SB', name: 'Samira Bello', role: 'Writer and strategist', tone: 'ocean', interests: ['Culture', 'Startups'], communities: ['Thoughtful Creators', 'Startup Builders'] },
  { initials: 'SK', name: 'Sarah Khan', role: 'Product Designer', tone: 'plum', interests: ['ProductDesign', 'UXDesign'], communities: ['Product Designers'] },
  { initials: 'DL', name: 'Daniel Lee', role: 'Founder', tone: 'ocean', interests: ['Startups', 'Technology'], communities: ['Startup Builders'] },
  { initials: 'MO', name: 'Mina Okafor', role: 'Creative director', tone: 'gold', interests: ['Culture', 'ProductDesign'], communities: ['Thoughtful Creators'] },
  { initials: 'AR', name: 'Aisha Rahman', role: 'Service designer', tone: 'forest', verified: true, interests: ['ProductDesign', 'Culture'], communities: ['Product Designers'] },
  { initials: 'LM', name: 'Lucas Meyer', role: 'Responsible AI researcher', tone: 'ocean', interests: ['AI', 'Technology'], communities: ['Technology & AI'] },
  { initials: 'NH', name: 'Noor Haddad', role: 'Community strategist', tone: 'plum', interests: ['Culture', 'Startups'], communities: ['Thoughtful Creators'] },
  { initials: 'MS', name: 'Mateo Silva', role: 'Product engineering lead', tone: 'forest', interests: ['Technology', 'Startups'], communities: ['Startup Builders'] },
  { initials: 'HK', name: 'Hana Kim', role: 'UX content designer', tone: 'gold', interests: ['UXDesign', 'ProductDesign'], communities: ['Product Designers'] },
  { initials: 'OG', name: 'Oliver Grant', role: 'Civic technology designer', tone: 'ocean', interests: ['Technology', 'Culture'], communities: ['Thoughtful Creators'] },
  { initials: 'IB', name: 'Imani Brooks', role: 'Design operations lead', tone: 'plum', interests: ['ProductDesign', 'Startups'], communities: ['Product Designers'] },
  { initials: 'TM', name: 'Theo Martin', role: 'Independent product coach', tone: 'forest', interests: ['Startups', 'ProductDesign'], communities: ['Startup Builders'] },
  { initials: 'LF', name: 'Leila Farouk', role: 'Human-computer interaction researcher', tone: 'gold', interests: ['UXDesign', 'AI'], communities: ['Technology & AI'] },
  { initials: 'KS', name: 'Kenji Sato', role: 'Interaction designer', tone: 'ocean', interests: ['UXDesign', 'Technology'], communities: ['Product Designers'] },
  { initials: 'AN', name: 'Amara Nwosu', role: 'Creative technologist', tone: 'plum', interests: ['AI', 'Culture'], communities: ['Thoughtful Creators'] },
  { initials: 'SA', name: 'Sofia Alvarez', role: 'Design program manager', tone: 'forest', interests: ['ProductDesign', 'Startups'], communities: ['Product Designers', 'Startup Builders'] },
  { initials: 'RP', name: 'Ravi Patel', role: 'Accessibility specialist', tone: 'gold', verified: true, interests: ['UXDesign', 'Technology'], communities: ['Product Designers'] },
  { initials: 'EP', name: 'Elena Petrova', role: 'Startup advisor', tone: 'ocean', interests: ['Startups', 'Technology'], communities: ['Startup Builders'] },
  { initials: 'MR', name: 'Marcus Reed', role: 'Design educator', tone: 'plum', interests: ['ProductDesign', 'Culture'], communities: ['Thoughtful Creators'] },
  { initials: 'CD', name: 'Chloe Dubois', role: 'Systems designer', tone: 'forest', interests: ['UXDesign', 'AI'], communities: ['Technology & AI'] },
  { initials: 'ZB', name: 'Zoe Bennett', role: 'Qualitative researcher', tone: 'gold', interests: ['Culture', 'UXDesign'], communities: ['Thoughtful Creators'] },
  { initials: 'NR', name: 'Nikhil Rao', role: 'Applied AI designer', tone: 'ocean', interests: ['AI', 'ProductDesign'], communities: ['Technology & AI'] },
  { initials: 'FZ', name: 'Fatima Zahra', role: 'Inclusive design consultant', tone: 'plum', interests: ['UXDesign', 'Culture'], communities: ['Product Designers'] },
  { initials: 'GC', name: 'Gabriel Costa', role: 'Early-stage product builder', tone: 'forest', interests: ['Startups', 'Technology'], communities: ['Startup Builders'] },
  { initials: 'YT', name: 'Yuki Tanaka', role: 'Information architect', tone: 'gold', interests: ['UXDesign', 'Technology'], communities: ['Product Designers'] },
  { initials: 'OS', name: 'Omar Saleh', role: 'Product discovery lead', tone: 'ocean', interests: ['ProductDesign', 'Startups'], communities: ['Product Designers'] },
  { initials: 'GL', name: 'Grace Liu', role: 'Behavioral design researcher', tone: 'plum', interests: ['UXDesign', 'Culture'], communities: ['Thoughtful Creators'] },
  { initials: 'BH', name: 'Benjamin Hart', role: 'Platform designer', tone: 'forest', interests: ['Technology', 'ProductDesign'], communities: ['Technology & AI'] },
  { initials: 'AO', name: 'Adaeze Obi', role: 'Community experience designer', tone: 'gold', interests: ['Culture', 'Startups'], communities: ['Thoughtful Creators'] },
  { initials: 'TN', name: 'Tomas Novak', role: 'Design technologist', tone: 'ocean', interests: ['AI', 'UXDesign'], communities: ['Technology & AI'] },
  { initials: 'MW', name: 'Mei Wong', role: 'Content strategy director', tone: 'plum', interests: ['Culture', 'ProductDesign'], communities: ['Thoughtful Creators'] },
  { initials: 'LH', name: 'Layla Hassan', role: 'Digital wellbeing researcher', tone: 'forest', interests: ['Technology', 'Culture'], communities: ['Thoughtful Creators'] },
  { initials: 'EC', name: 'Ethan Cole', role: 'Venture design partner', tone: 'gold', interests: ['Startups', 'ProductDesign'], communities: ['Startup Builders'] },
]

const personByName = (name: string) => peopleDirectory.find(person => person.name === name)
const peopleDemoGroups = {
  connected: ['Maya Chen', 'Jonas Lind', 'Aisha Rahman', 'Lucas Meyer', 'Noor Haddad', 'Mateo Silva', 'Hana Kim', 'Oliver Grant'],
  followers: ['Priya Nair', 'Imani Brooks', 'Theo Martin', 'Leila Farouk', 'Kenji Sato', 'Amara Nwosu', 'Sofia Alvarez', 'Ravi Patel'],
  following: ['Priya Nair', 'Elias Ko', 'Aisha Rahman', 'Hana Kim', 'Imani Brooks', 'Kenji Sato', 'Sofia Alvarez', 'Chloe Dubois'],
  incoming: ['Sarah Khan', 'Daniel Lee', 'Mina Okafor', 'Elena Petrova', 'Marcus Reed', 'Ravi Patel', 'Chloe Dubois', 'Gabriel Costa'],
  outgoing: ['Samira Bello', 'Elias Ko', 'Theo Martin', 'Leila Farouk', 'Amara Nwosu', 'Zoe Bennett', 'Nikhil Rao', 'Fatima Zahra'],
  suggested: ['Omar Saleh', 'Grace Liu', 'Benjamin Hart', 'Adaeze Obi', 'Tomas Novak', 'Mei Wong', 'Layla Hassan', 'Ethan Cole'],
  similar: ['Sarah Khan', 'Priya Nair', 'Aisha Rahman', 'Hana Kim', 'Kenji Sato', 'Ravi Patel', 'Elias Ko', 'Noor Haddad'],
  communities: ['Maya Chen', 'Jonas Lind', 'Samira Bello', 'Mina Okafor', 'Imani Brooks', 'Theo Martin', 'Amara Nwosu', 'Chloe Dubois'],
} as const

const mutualConnectionsLabel = (person: PersonRecord, connections: string[]) => {
  const mutualConnections = connections
    .filter(name => name !== person.name)
    .map(personByName)
    .filter((connection): connection is PersonRecord => !!connection)
    .filter(connection => connection.communities.some(community => person.communities.includes(community)))
  if (!mutualConnections.length) return ''
  if (mutualConnections.length === 1) return `Connected with ${mutualConnections[0].name}`
  return `Connected with ${mutualConnections[0].name} and ${mutualConnections.length - 1} other${mutualConnections.length > 2 ? 's' : ''}`
}

function PersonMenu({ name, onHide }: { name: string; onHide: (name: string) => void }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])
  return <div className="person-menu-wrap" ref={menuRef}>
    <button className="person-more" aria-label={`More options for ${name}`} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(value => !value)}><Icon name="more" size={16} /></button>
    {open && <div className="person-menu popover" role="menu"><button role="menuitem" onClick={() => { onHide(name); setOpen(false) }}><Icon name="eyeOff" size={14} />Hide</button></div>}
  </div>
}

function RelationshipActions({ person, followed, connections, pendingConnections, onToggleFollow, onConnect, showFollowingWithConnected = false }: {
  person: PersonRecord;
  followed: string[];
  connections: string[];
  pendingConnections: string[];
  onToggleFollow: (name: string) => void;
  onConnect: (name: string) => void;
  showFollowingWithConnected?: boolean;
}) {
  const connected = connections.includes(person.name)
  const following = followed.includes(person.name)
  const pending = pendingConnections.includes(person.name)
  if (connected) return <><button className="selected" disabled>Connected</button>{showFollowingWithConnected && following && <button className="selected" onClick={() => onToggleFollow(person.name)}>Following</button>}</>
  return <>
    <button className={following ? 'selected' : ''} onClick={() => onToggleFollow(person.name)}>{following ? 'Following' : 'Follow'}</button>
    <button className={pending ? 'selected' : ''} disabled={pending} onClick={() => onConnect(person.name)}>{pending ? 'Pending' : 'Connect'}</button>
  </>
}

function SidebarPersonRow({ person, context, actions, onHide }: { person: PersonRecord; context?: string; actions: ReactNode; onHide: (name: string) => void }) {
  return <article className="sidebar-person-row">
    <Avatar initials={person.initials} tone={person.tone} />
    <span className="sidebar-person-copy">
      <span><strong>{person.name}</strong>{person.verified && <span className="verification"><Icon name="verified" size={13} state="active" /></span>}</span>
      <small>{person.role}</small>
      {context && <b>{context}</b>}
    </span>
    <PersonMenu name={person.name} onHide={onHide} />
    <div className="sidebar-person-actions">{actions}</div>
  </article>
}

function RightSidebar({ onOpenTrending, onOpenPeople, followed, onToggleFollow, connections, requests, pendingConnections, hiddenPeople, onConnect, onHide, onRespondRequest }: { onOpenTrending: (topic?: string) => void; onOpenPeople: (tab: PeopleTab) => void } & RelationshipProps) {
  const visibleRequests = requests.filter(name => !hiddenPeople.includes(name))
  const suggestedPeople = ['Priya Nair', 'Samira Bello', 'Elias Ko']
    .filter(name => !hiddenPeople.includes(name))
    .map(personByName)
    .filter((person): person is PersonRecord => !!person)
  return <aside className="right-sidebar">
    <section className="right-section">
      <div className="right-heading"><h2>Trending Topics</h2><button className="nm-text-action" onClick={() => onOpenTrending()}>See all</button></div>
      <div className="topic-list">{trendingTopics.slice(0, 5).map(topic => <TopicMetricChip topic={topic} onSelect={onOpenTrending} key={topic.name} />)}</div>
      <small className="topic-data-note">Sample activity</small>
    </section>
    <section className="right-section requests-section">
      <div className="right-heading"><h2>People Want to Connect</h2><button className="nm-text-action" onClick={() => onOpenPeople('People Want to Connect')}>View all</button></div>
      <div className="sidebar-person-list">
        {visibleRequests.map(name => personByName(name)).filter((person): person is PersonRecord => !!person).map(person => <SidebarPersonRow
          key={person.name}
          person={person}
          context={mutualConnectionsLabel(person, connections)}
          actions={<><button className="confirm-request" onClick={() => onRespondRequest(person.name, true)}>Accept</button><button onClick={() => onRespondRequest(person.name, false)}>Decline</button></>}
          onHide={onHide}
        />)}
        {!visibleRequests.length && <p className="requests-empty">No one is waiting to connect.</p>}
      </div>
    </section>
    <section className="right-section people">
      <div className="right-heading"><h2>People You May Know</h2><button className="nm-text-action" onClick={() => onOpenPeople('People You May Know')}>View all</button></div>
      <div className="sidebar-person-list">
        {suggestedPeople.map(person => <SidebarPersonRow
          key={person.name}
          person={person}
          context={mutualConnectionsLabel(person, connections)}
          actions={<RelationshipActions person={person} followed={followed} connections={connections} pendingConnections={pendingConnections} onToggleFollow={onToggleFollow} onConnect={onConnect} />}
          onHide={onHide}
        />)}
      </div>
    </section>
  </aside>
}

function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <header className="page-title">
    <div>{eyebrow && <span>{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>
    {action}
  </header>
}

function revealSearchResult(selector: string) {
  requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}

function postSearchOptions(posts: PostData[], onChoose?: (post: PostData) => void): SearchOption[] {
  return posts.map(post => ({
    id: post.id,
    label: post.imageTitle || post.searchText?.split(' ').slice(0, 8).join(' ') || post.category || post.name,
    value: post.imageTitle || post.searchText?.split(' ').slice(0, 8).join(' ') || post.category || post.name,
    description: post.name,
    keywords: [post.searchText, post.category, ...(post.topicLabels || []), ...(post.tags || [])].filter(Boolean).join(' '),
    onSelect: () => onChoose ? onChoose(post) : revealSearchResult(`[data-post-id="${post.id}"]`),
  }))
}

function PeopleCard({ person, context, actions, onHide }: { person: PersonRecord; context?: string; actions: ReactNode; onHide?: (name: string) => void }) {
  return <article className="people-card" data-person-name={person.name}>
    <Avatar initials={person.initials} tone={person.tone} />
    <div className="people-card-copy">
      <div><strong>{person.name}</strong>{person.verified && <span className="verification"><Icon name="verified" size={13} state="active" /></span>}</div>
      <span>{person.role}</span>
      {context && <small>{context}</small>}
    </div>
    <div className="people-card-actions">{actions}{onHide && <PersonMenu name={person.name} onHide={onHide} />}</div>
  </article>
}

function PeopleSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="people-section">
    <header><div><h2>{title}</h2><p>{description}</p></div></header>
    <div className="people-grid">{children}</div>
  </section>
}

function PeoplePage({ followed, onToggleFollow, connections, followers, requests, pendingConnections, hiddenPeople, onConnect, onHide, onRespondRequest, onSelect, initialTab = 'Connected', initialQuery = '' }: RelationshipProps & { onSelect: (page: string) => void; initialTab?: PeopleTab; initialQuery?: string }) {
  const peopleTabs: PeopleTab[] = ['Connected', 'Followers', 'Following', 'People Want to Connect', 'You Want to Connect', 'People You May Know', 'People With Similar Interests', 'People in Your Communities']
  const [activeTab, setActiveTab] = useState<PeopleTab>(initialTab)
  const [query, setQuery] = useState(initialQuery)
  const [demoConnections, setDemoConnections] = useState<string[]>([...peopleDemoGroups.connected])
  const [demoFollowing, setDemoFollowing] = useState<string[]>([...peopleDemoGroups.following])
  const [demoRequests, setDemoRequests] = useState<string[]>([...peopleDemoGroups.incoming])
  const [demoPending, setDemoPending] = useState<string[]>([...peopleDemoGroups.outgoing])
  const uniqueNames = (...groups: readonly (readonly string[])[]) => [...new Set(groups.flat())]
  const peopleFor = (names: readonly string[]) => names.filter(name => !hiddenPeople.includes(name)).map(personByName).filter((person): person is PersonRecord => !!person)
  const allConnections = uniqueNames(connections, demoConnections)
  const allFollowing = uniqueNames(followed, demoFollowing)
  const allRequests = uniqueNames(requests, demoRequests)
  const allPending = uniqueNames(pendingConnections, demoPending)
  const connectedPeople = peopleFor(allConnections)
  const requestPeople = peopleFor(allRequests)
  const followedPeople = peopleFor(allFollowing)
  const followerPeople = peopleFor(uniqueNames(followers, peopleDemoGroups.followers))
  const pendingPeople = peopleFor(allPending)
  const suggestedPeople = peopleFor(peopleDemoGroups.suggested).filter(person => !allConnections.includes(person.name) && !allPending.includes(person.name))
  const similarPeople = peopleFor(peopleDemoGroups.similar)
  const communityNames = myCommunities.map(community => community[1])
  const communityPeople = peopleFor(peopleDemoGroups.communities)
  const togglePeopleFollow = (name: string) => {
    if (demoFollowing.includes(name)) {
      setDemoFollowing(current => current.filter(person => person !== name))
      return
    }
    if (followed.includes(name)) {
      onToggleFollow(name)
      return
    }
    setDemoFollowing(current => [...current, name])
  }
  const connectToDemoPerson = (name: string) => {
    if (allConnections.includes(name) || allPending.includes(name)) return
    setDemoPending(current => [...current, name])
  }
  const respondToPeopleRequest = (name: string, accept: boolean) => {
    if (demoRequests.includes(name)) {
      setDemoRequests(current => current.filter(person => person !== name))
      if (accept) setDemoConnections(current => current.includes(name) ? current : [...current, name])
      return
    }
    onRespondRequest(name, accept)
  }
  const relationshipActions = (person: PersonRecord) => <RelationshipActions person={person} followed={allFollowing} connections={allConnections} pendingConnections={allPending} onToggleFollow={togglePeopleFollow} onConnect={connectToDemoPerson} showFollowingWithConnected />
  const tabContent: Record<PeopleTab, { description: string; people: PersonRecord[]; empty: string; context: (person: PersonRecord) => string | undefined; actions: (person: PersonRecord) => ReactNode }> = {
    Connected: { description: 'People you share an accepted connection with.', people: connectedPeople, empty: 'Your accepted connections will appear here.', context: () => 'Connected', actions: () => <button onClick={() => onSelect('Messages')}>Message</button> },
    Followers: { description: 'People who follow your work and updates.', people: followerPeople, empty: 'Your followers will appear here.', context: () => 'Follows you', actions: relationshipActions },
    Following: { description: 'People whose work and ideas you’ve chosen to follow.', people: followedPeople, empty: 'People you follow will appear here.', context: person => person.communities[0], actions: relationshipActions },
    'People Want to Connect': { description: 'People who have sent you a connection request.', people: requestPeople, empty: 'No one is waiting to connect.', context: person => mutualConnectionsLabel(person, allConnections) || (person.communities[0] ? `${person.communities[0]} community` : undefined), actions: person => <><button className="primary" onClick={() => respondToPeopleRequest(person.name, true)}>Accept</button><button onClick={() => respondToPeopleRequest(person.name, false)}>Decline</button></> },
    'You Want to Connect': { description: 'Connection requests you’ve sent that are still pending.', people: pendingPeople, empty: 'You have no pending connection requests.', context: person => mutualConnectionsLabel(person, allConnections) || person.communities[0], actions: relationshipActions },
    'People You May Know': { description: 'People who may add something useful to your network.', people: suggestedPeople, empty: 'There are no new people to suggest right now.', context: person => mutualConnectionsLabel(person, allConnections) || person.interests.map(interest => `#${interest}`).join(' · '), actions: relationshipActions },
    'People With Similar Interests': { description: 'People exploring topics that overlap with yours.', people: similarPeople, empty: 'No people with similar interests are available right now.', context: person => mutualConnectionsLabel(person, allConnections) || person.interests.map(interest => `#${interest}`).join(' · '), actions: relationshipActions },
    'People in Your Communities': { description: 'People participating in communities you’ve joined.', people: communityPeople, empty: 'People from your communities will appear here.', context: person => person.communities.filter(community => communityNames.includes(community)).join(' · '), actions: relationshipActions },
  }
  const selectedTab = tabContent[activeTab]
  const searchTerm = query.trim().toLowerCase()
  const visiblePeople = selectedTab.people.filter(person => !searchTerm || [person.name, person.role, ...person.interests, ...person.communities].join(' ').toLowerCase().includes(searchTerm))

  return <section className="product-page people-page">
    <PageTitle title="People, thoughtfully connected." description="Stay close to the people you know and discover others through shared interests and communities." action={<SearchBox className="people-search" value={query} onChange={setQuery} label="Search people" options={selectedTab.people.map(person => ({ id: person.name, label: person.name, description: person.role, keywords: [...person.interests, ...person.communities].join(' '), onSelect: () => revealSearchResult(`[data-person-name="${person.name}"]`) }))} />} />
    <div className="page-tabs people-tabs" role="tablist" aria-label="People categories">{peopleTabs.map(tab => <button role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)} key={tab}>{tab}</button>)}</div>
    <div className="people-demo-note">DEMO DIRECTORY · SAMPLE RELATIONSHIP DATA</div>
    <PeopleSection title={activeTab} description={selectedTab.description}>
      {visiblePeople.map(person => <PeopleCard key={person.name} person={person} context={selectedTab.context(person)} actions={selectedTab.actions(person)} onHide={onHide} />)}
      {!visiblePeople.length && <p className="people-empty">{searchTerm ? `No people in ${activeTab.toLowerCase()} match “${query.trim()}”.` : selectedTab.empty}</p>}
    </PeopleSection>
  </section>
}

function ExplorePage({ followed: followedPeople, onToggleFollow, initialFilter = 'Recommended', initialQuery = '' }: FollowProps & { initialFilter?: DiscoverFilter; initialQuery?: string }) {
  const [filter, setFilter] = useState<DiscoverFilter>(initialFilter)
  const [followed, setFollowed] = useState<string[]>([])
  const [query, setQuery] = useState(initialQuery)
  const [refineOpen, setRefineOpen] = useState(false)
  const [recommendationsVisible, setRecommendationsVisible] = useState(true)
  const [preferences, setPreferences] = useState({
    moreOften: true,
    lessOften: false,
    contentTypes: true,
    followedTopics: true,
    hideSensitive: true,
  })
  const [preferencesStatus, setPreferencesStatus] = useState('')
  const featured = [
    ['TI', 'Technology & Innovation', 'Discover the ideas shaping tomorrow.', '12.8K'],
    ['AI', 'Artificial Intelligence', 'Explore what AI can make possible.', '18.2K'],
    ['SS', 'Science & Space', 'Understand the universe, one discovery at a time.', '9.6K'],
    ['PH', 'Psychology & Human Behavior', 'Understand how people think, feel, and act.', '7.4K'],
  ]
  const discoverPosts: PostData[] = [
    {
      id: 'discover-maya-considered-technology', initials: 'MC', tone: 'plum', name: 'Maya Chen', meta: 'Product Designer', time: '42m', stats: [0, 0, 0], hideStats: true,
      topicLabels: ['Product Design', 'Technology', 'Human Experience'],
      searchText: 'We keep asking how to make technology faster. How might we make it feel more considered? The best tools do not demand more attention. They quietly help us return to what matters.',
      text: <><p>We keep asking how to make technology faster. I&apos;m increasingly interested in a different question: how might we make it feel more considered?</p><p>The best tools don&apos;t demand more attention. They quietly help us return to what matters.</p></>,
    },
    {
      id: 'discover-daniel-curiosity', initials: 'DB', tone: 'forest', name: 'Daniel Brooks', meta: 'Researcher', time: '1h', stats: [0, 0, 0], hideStats: true,
      topicLabels: ['Psychology', 'Science', 'Learning'],
      searchText: 'Curiosity is more than wanting to know the answer. Stay with a question long enough to discover your original assumptions were wrong. What changed your mind after learning more?',
      text: <><p>Curiosity is more than wanting to know the answer. Sometimes it&apos;s the willingness to stay with a question long enough to discover that your original assumptions were wrong.</p><p>What&apos;s something you changed your mind about after learning more?</p></>,
    },
    {
      id: 'discover-aisha-evidence', initials: 'AR', tone: 'gold', name: 'Aisha Rahman', meta: 'Educator', time: '2h', stats: [0, 0, 0], hideStats: true,
      topicLabels: ['Critical Thinking', 'Education', 'Knowledge'],
      searchText: 'Separate what sounds convincing from what is actually supported by evidence. The internet gives us endless information. Understanding still takes work.',
      text: <><p>One of the most underrated skills is learning how to separate what sounds convincing from what is actually supported by evidence.</p><p>The internet gives us endless information. Understanding still takes work.</p></>,
    },
    {
      id: 'discover-oliver-real-value', initials: 'OG', tone: 'ocean', name: 'Oliver Grant', meta: 'Founder', time: '3h', stats: [0, 0, 0], hideStats: true,
      topicLabels: ['Startups', 'Product Strategy', 'Innovation'],
      searchText: 'A useful question before building any new product. If this disappeared tomorrow, what would people genuinely miss? Real value and feature requests.',
      text: <><p>A useful question before building any new product:</p><p>If this disappeared tomorrow, what would people genuinely miss?</p><p>The answer can reveal more about real value than a hundred feature requests.</p></>,
    },
  ]
  const popularSearches = ['Artificial Intelligence', 'Personal Growth', 'World News', 'Islamic Knowledge', 'Photography', 'Entrepreneurship']
  const normalizedQuery = query.trim().toLowerCase()
  const visibleTopics = featured.filter(topic => !normalizedQuery || topic.slice(1).some(value => value.toLowerCase().includes(normalizedQuery)))
  const visibleTrending = trendingTopics.filter(item => !normalizedQuery || item.name.toLowerCase().includes(normalizedQuery))
  const matchingPosts = discoverPosts.filter(post => !normalizedQuery || [post.name, post.meta, post.searchText ?? '', ...(post.topicLabels ?? [])].some(value => value.toLowerCase().includes(normalizedQuery)))
  const moreDiscoverMatches = !normalizedQuery || popularSearches.some(item => item.toLowerCase().includes(normalizedQuery)) || ['Fresh Perspectives', 'People Worth Following', 'New & Noteworthy'].some(item => item.toLowerCase().includes(normalizedQuery))
  const searching = !!normalizedQuery
  const showTopics = searching ? !!visibleTopics.length : filter === 'Recommended' || filter === 'Popular Topics'
  const showTrending = searching ? !!visibleTrending.length : filter === 'Recommended' || filter === 'Most Discussed' || filter === 'Trending Topics'
  const showRecommendations = searching ? !!matchingPosts.length : filter === 'Recommended'
  const noResults = searching && !visibleTopics.length && !visibleTrending.length && !matchingPosts.length && !moreDiscoverMatches
  const resetPreferences = () => {
    setPreferences({ moreOften: true, lessOften: false, contentTypes: true, followedTopics: true, hideSensitive: true })
    setRecommendationsVisible(true)
    setPreferencesStatus('Preferences reset.')
  }
  const updatePreference = (key: keyof typeof preferences) => setPreferences(current => ({ ...current, [key]: !current[key] }))
  const selectTab = (tab: DiscoverFilter) => {
    setFilter(tab)
    setQuery('')
  }
  return <section className="product-page discover-page">
    <PageTitle title="Explore beyond what you know." description="Discover ideas, topics, people, and perspectives from across your world." action={<SearchBox className="discover-header-search" value={query} onChange={setQuery} label="Search Discover" placeholder="Search anything — topics, people, posts, ideas, or more" prefiltered options={[
      ...visibleTopics.map(topic => ({ id: `topic-${topic[1]}`, label: topic[1], description: topic[2] })),
      ...visibleTrending.map(topic => ({ id: `trending-${topic.name}`, label: topic.name, description: 'Trending topic' })),
      ...postSearchOptions(matchingPosts),
      ...popularSearches.filter(term => term.toLowerCase().includes(normalizedQuery)).map(term => ({ id: `popular-${term}`, label: term, description: 'Popular search' })),
    ]} />} />
    <div className="page-tabs discover-tabs">{(['Recommended', 'Popular Topics', 'Most Discussed', 'Trending Topics'] as DiscoverFilter[]).map(item => <button className={filter === item ? 'active' : ''} onClick={() => selectTab(item)} key={item}>{item}</button>)}</div>

    {noResults && <EmptyState icon="search" title="Nothing found. Something else might spark your curiosity." description="Try another search term or explore a different topic." action="Explore topics" onAction={() => { setQuery(''); setFilter('Popular Topics') }} />}

    {!noResults && showTopics && <section className="discover-section">
      <div className="section-row discover-section-heading"><div><h2>Something worth discovering.</h2></div></div>
      <div className="topic-card-grid">{visibleTopics.map(topic => <article className="topic-card" key={topic[1]}><span>{topic[0]}</span><div><h3>{topic[1]}</h3><p>{topic[2]}</p><small>{topic[3]} followers</small></div><button className={followed.includes(topic[1]) ? 'selected' : ''} onClick={() => setFollowed(current => current.includes(topic[1]) ? current.filter(value => value !== topic[1]) : [...current, topic[1]])}>{followed.includes(topic[1]) ? 'Following' : 'Follow'}</button></article>)}</div>
      <button className="discover-section-link" onClick={() => selectTab('Popular Topics')}>Explore all topics <Icon name="arrowRight" size={14} tone="inherit" /></button>
    </section>}

    {!noResults && showTrending && <section className="discover-section">
      <div className="section-row discover-section-heading"><div><h2>Ideas people are talking about.</h2></div></div>
      <div className="trending-discover-list">{visibleTrending.map(topic => <TopicMetricChip topic={topic} onSelect={setQuery} key={topic.name} />)}</div>
      <small className="topic-data-note discover-topic-data-note">Sample activity shown for this prototype</small>
      <button className="discover-section-link" onClick={() => selectTab('Trending Topics')}>Explore trending topics <Icon name="arrowRight" size={14} tone="inherit" /></button>
    </section>}

    {!noResults && showRecommendations && <section className="discover-section recommended-discover">
      <div className="section-row content-section-title discover-section-heading"><div><h2>Worth your attention.</h2></div><button onClick={() => setRefineOpen(open => !open)} aria-expanded={refineOpen}><Icon name="sliders" size={14} /> Refine</button></div>
      {refineOpen && <section className="discover-preferences">
        <div><h2>Make discovery more personal.</h2></div>
        <div className="discover-preference-list">
          {([
            ['moreOften', 'Topics to see more often'],
            ['lessOften', 'Topics to see less often'],
            ['contentTypes', 'Preferred content types'],
            ['followedTopics', 'Followed topics'],
            ['hideSensitive', 'Hide sensitive content'],
          ] as [keyof typeof preferences, string][]).map(([key, label]) => <label key={key}><span>{label}</span><input type="checkbox" checked={preferences[key]} onChange={() => updatePreference(key)} /></label>)}
          <button onClick={() => { setRecommendationsVisible(false); setRefineOpen(false) }}>Reset recommendations</button>
        </div>
        <footer><button onClick={() => { setPreferencesStatus('Preferences applied.'); setRefineOpen(false) }}>Apply Preferences</button><button onClick={resetPreferences}>Reset</button></footer>
      </section>}
      {preferencesStatus && <p className="discover-status" role="status">{preferencesStatus}</p>}
      {recommendationsVisible
        ? matchingPosts.map(post => <Post data={post} followed={followedPeople} onToggleFollow={onToggleFollow} key={post.id} />)
        : <EmptyState icon="compass" title="Your next discovery is just around the corner." description="Follow a few interests or explore something completely new." action="Discover topics" onAction={() => { setRecommendationsVisible(true); setFilter('Popular Topics') }} />}
      {recommendationsVisible && !searching && <EmptyState icon="compass" title="You've explored everything for now." description="Take a different path and discover something new." action="Explore latest" onAction={() => selectTab('Trending Topics')} />}
    </section>}

    {!noResults && (moreDiscoverMatches || !searching) && (filter === 'Recommended' || searching) && <section className="discover-section more-discover">
      <div className="section-row discover-section-heading"><div><h2>More to Discover</h2></div></div>
      <article className="popular-searches"><h3>Popular Searches:</h3><div>{popularSearches.map(item => <button onClick={() => setQuery(item)} key={item}>{item}</button>)}</div></article>
      <div className="more-discover-grid">
        <article><h3>Fresh Perspectives:</h3><p>Ideas and viewpoints you may not have encountered before.</p></article>
        <article><h3>People Worth Following:</h3><p>Discover creators, experts, thinkers, and people with perspectives you value.</p></article>
        <article><h3>New &amp; Noteworthy:</h3><p>Explore emerging topics, original posts, and conversations just getting started.</p></article>
      </div>
    </section>}
  </section>
}

type CommunityTab = 'Discover' | 'Joined' | 'My Communities'
type CommunitySection = 'Suggested for You' | 'Trending Communities' | 'Browse by Topic' | 'All Communities'
type CommunityRecord = {
  id: string
  initials: string
  name: string
  topic: string
  description: string
  members: string
  activity: string
  image: string
  imageAlt: string
  cloud?: Community
}

const demoCommunityDirectory: CommunityRecord[] = [
  { id: 'product-designers', initials: 'PD', name: 'Product Designers', topic: 'Design', description: 'A thoughtful space for people shaping useful digital and physical products.', members: '24.8K', activity: '186 posts this week', image: '/community-covers/product-design.jpg', imageAlt: 'Designer sketching interface ideas at a desk' },
  { id: 'responsible-ai', initials: 'RA', name: 'Responsible AI Exchange', topic: 'Technology', description: 'Practical conversations about building AI systems people can understand and trust.', members: '18.2K', activity: 'Active now', image: '/community-covers/responsible-ai.jpg', imageAlt: 'Technology team collaborating around laptops' },
  { id: 'patient-builders', initials: 'PB', name: 'Patient Startup Builders', topic: 'Business', description: 'Build sustainably, share honestly, and learn from the work behind durable companies.', members: '12.6K', activity: '92 posts this week', image: '/community-covers/startup-builders.jpg', imageAlt: 'Laptop and notebook on a warm wooden desk' },
  { id: 'creative-code', initials: 'CC', name: 'Creative Code Collective', topic: 'Technology', description: 'For artists and engineers making expressive experiences with code.', members: '8.9K', activity: 'Active today', image: '/community-covers/creative-code.jpg', imageAlt: 'Computer displaying colorful creative software' },
  { id: 'design-systems', initials: 'DS', name: 'Design Systems Guild', topic: 'Design', description: 'Patterns, tokens, governance, and the people work behind coherent products.', members: '14.1K', activity: '74 posts this week', image: '/community-covers/design-systems.jpg', imageAlt: 'Color references and design materials' },
  { id: 'learning-lab', initials: 'LL', name: 'Learning Experience Lab', topic: 'Education', description: 'Educators sharing better ways to teach, mentor, and design for curiosity.', members: '7.7K', activity: 'Active today', image: '/community-covers/learning-lab.jpg', imageAlt: 'People attending a learning session in a library' },
  { id: 'slow-reading', initials: 'SR', name: 'The Slow Reading Club', topic: 'Books', description: 'Unhurried conversations about fiction, essays, poetry, and the ideas that stay.', members: '31.4K', activity: '214 posts this week', image: '/community-covers/book-club.jpg', imageAlt: 'Colorful books arranged in a bright library' },
  { id: 'educators-corner', initials: 'EC', name: 'Educators’ Corner', topic: 'Education', description: 'A generous exchange of classroom practices, resources, and small breakthroughs.', members: '16.5K', activity: 'Active now', image: '/community-covers/educators.jpg', imageAlt: 'Young readers sharing books together' },
  { id: 'open-research', initials: 'OR', name: 'Open Research Library', topic: 'Science', description: 'Make research clearer, more collaborative, and easier for everyone to explore.', members: '10.3K', activity: '48 posts this week', image: '/community-covers/research-library.jpg', imageAlt: 'Modern library shelves and study spaces' },
  { id: 'street-frame', initials: 'SF', name: 'Street & Frame', topic: 'Photography', description: 'Observe everyday life, share honest frames, and trade considered critique.', members: '22.9K', activity: 'Active now', image: '/community-covers/street-photo.jpg', imageAlt: 'Photographer holding a camera outdoors' },
  { id: 'visual-storytellers', initials: 'VS', name: 'Visual Storytellers', topic: 'Photography', description: 'Documentary photographers exploring narrative, sequence, and visual voice.', members: '11.8K', activity: '103 posts this week', image: '/community-covers/visual-story.jpg', imageAlt: 'Photographer composing an image with a camera' },
  { id: 'weekend-photo-walks', initials: 'WP', name: 'Weekend Photo Walks', topic: 'Photography', description: 'Local walks, gentle prompts, and new ways to notice familiar places.', members: '6.4K', activity: 'Active today', image: '/community-covers/photo-walks.jpg', imageAlt: 'Photographer preparing for a photo walk' },
  { id: 'creator-studio', initials: 'CS', name: 'Independent Creator Studio', topic: 'Creative Work', description: 'A practical peer group for sustainable creative practice and thoughtful publishing.', members: '9.7K', activity: '68 posts this week', image: '/community-covers/creator-studio.jpg', imageAlt: 'Independent photographer working with a camera' },
  { id: 'mindful-movement', initials: 'MM', name: 'Mindful Movement', topic: 'Health', description: 'Accessible movement, restorative routines, and encouragement without pressure.', members: '27.2K', activity: 'Active now', image: '/community-covers/mindful-movement.jpg', imageAlt: 'Wellness group standing together by the sea' },
  { id: 'whole-health', initials: 'WH', name: 'Whole Health Practice', topic: 'Health', description: 'Evidence-aware conversations about sleep, nutrition, movement, and wellbeing.', members: '19.6K', activity: '121 posts this week', image: '/community-covers/whole-health.jpg', imageAlt: 'Person practicing yoga in a bright studio' },
  { id: 'wellbeing-circle', initials: 'WC', name: 'Everyday Wellbeing Circle', topic: 'Health', description: 'Small habits, mutual support, and realistic approaches to feeling better.', members: '8.1K', activity: 'Active today', image: '/community-covers/wellbeing-circle.jpg', imageAlt: 'Group gathering for an outdoor wellbeing activity' },
  { id: 'indie-game-makers', initials: 'IG', name: 'Indie Game Makers', topic: 'Gaming', description: 'Design notes, playtests, and honest lessons from making independent games.', members: '13.9K', activity: 'Active now', image: '/community-covers/indie-gamers.jpg', imageAlt: 'Creative dual-monitor gaming workspace' },
  { id: 'tabletop-evenings', initials: 'TE', name: 'Tabletop Evenings', topic: 'Gaming', description: 'Welcoming conversations about modern board games, hosting, and game design.', members: '7.2K', activity: '56 posts this week', image: '/community-covers/board-game.jpg', imageAlt: 'Friends playing a tabletop game together' },
  { id: 'citizen-astronomy', initials: 'CA', name: 'Citizen Astronomy', topic: 'Science', description: 'Night-sky observations, beginner equipment, and discoveries worth sharing.', members: '15.4K', activity: 'Active tonight', image: '/community-covers/citizen-astronomy.jpg', imageAlt: 'Telescope beneath a clear night sky' },
  { id: 'space-science', initials: 'SS', name: 'Space Science Forum', topic: 'Science', description: 'A clear-eyed community for missions, discoveries, and our place in the cosmos.', members: '33.7K', activity: '147 posts this week', image: '/community-covers/space-science.jpg', imageAlt: 'Telescope observing a field of stars' },
]

function CommunityCard({ community, action, status }: { community: CommunityRecord; action: ReactNode; status?: string }) {
  return <article className="community-card" data-community-id={community.id}>
    <div className="community-card-cover">{community.image ? <AssetImage src={community.image} alt={community.imageAlt} /> : <div className="flex h-full items-center justify-center bg-nm-soft text-nm-teal"><Icon name="communities" size={32} /></div>}{status && <span>{status}</span>}</div>
    <div className="community-card-body">
      <div className="community-card-heading"><MiniProfileIcon entityType="community" size="context" className="community-logo">{community.cloud?.photo ? <AssetImage src={community.cloud.photo.url} alt={`${community.name} profile`} width={96} height={96} className="h-full w-full object-cover" /> : community.initials}</MiniProfileIcon><h3>{community.name}</h3></div>
      <p className="community-card-description">{community.description}</p>
      <div className="community-card-meta"><span><strong>{community.members}</strong> members</span><span>{community.activity}</span></div>
      <div className="community-card-action">{action}</div>
    </div>
  </article>
}

function CommunitiesPage({ initialQuery = '', remoteCommunities, onCreate, onOpen, onMembership, busy }: { initialQuery?: string } & CommunityDirectoryProps) {
  const communityDirectory: CommunityRecord[] = [
    ...remoteCommunities.map(community => ({
      id: community.id, initials: community.name.split(' ').map(word => word[0]).slice(0, 2).join(''),
      name: community.name, topic: community.category, description: community.description,
      members: String(community.memberCount), activity: community.privacy === 'private' ? 'Private community' : 'Public community',
      image: community.cover?.url || '', imageAlt: `${community.name} cover`, cloud: community,
    })),
    ...demoCommunityDirectory,
  ]
  const [tab, setTab] = useState<CommunityTab>('Discover')
  const [sectionView, setSectionView] = useState<CommunitySection | null>(null)
  const [joined, setJoined] = useState(['product-designers', 'responsible-ai', 'slow-reading', 'street-frame', 'whole-health', 'tabletop-evenings'])
  const [pending, setPending] = useState(['learning-lab', 'citizen-astronomy'])
  const [query, setQuery] = useState(initialQuery)
  const [topicQuery, setTopicQuery] = useState('')
  const [joinedFilter, setJoinedFilter] = useState<'All' | 'Joined' | 'Pending'>('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const [visibleCount, setVisibleCount] = useState(8)
  const [status, setStatus] = useState('')
  const carouselRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const carouselDrag = useRef<{ key: string; pointerId: number; startX: number; scrollLeft: number } | null>(null)
  const suggestedIds = ['product-designers', 'learning-lab', 'mindful-movement', 'street-frame', 'patient-builders', 'slow-reading']
  const trendingIds = ['responsible-ai', 'space-science', 'design-systems', 'indie-game-makers', 'educators-corner', 'visual-storytellers']
  const managed: Record<string, 'Owner' | 'Manager'> = { 'design-systems': 'Owner', 'creator-studio': 'Manager', 'creative-code': 'Manager', ...Object.fromEntries(remoteCommunities.filter(community => community.role === 'owner' || community.role === 'moderator').map(community => [community.id, community.role === 'owner' ? 'Owner' : 'Manager'])) }
  const topics = [...new Set(['Technology', 'Design', 'Education', 'Science', 'Business', 'Photography', 'Books', 'Gaming', 'Health', 'Creative Work', ...remoteCommunities.map(community => community.category)])]
  const byIds = (ids: string[]) => ids.map(id => communityDirectory.find(community => community.id === id)).filter((community): community is CommunityRecord => !!community)
  const matches = (community: CommunityRecord, value: string) => !value.trim() || [community.name, community.topic, community.description].join(' ').toLowerCase().includes(value.trim().toLowerCase())
  const visibleTopics = topics.filter(topic => !topicQuery.trim() || topic.toLowerCase().includes(topicQuery.trim().toLowerCase()))
  const filteredAll = communityDirectory.filter(community => matches(community, sectionView === 'All Communities' ? topicQuery : query))
  const scrollCarousel = (key: string, direction: number) => carouselRefs.current[key]?.scrollBy({ left: direction * 620, behavior: 'smooth' })
  const startCarouselDrag = (key: string, event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target !== event.currentTarget) return
    carouselDrag.current = { key, pointerId: event.pointerId, startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.classList.add('is-dragging')
  }
  const moveCarouselDrag = (key: string, event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = carouselDrag.current
    if (!drag || drag.key !== key || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    event.currentTarget.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX)
  }
  const stopCarouselDrag = (key: string, event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = carouselDrag.current
    if (!drag || drag.key !== key || drag.pointerId !== event.pointerId) return
    event.currentTarget.classList.remove('is-dragging')
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    carouselDrag.current = null
  }
  const toggleJoin = (community: CommunityRecord) => {
    if (community.cloud) { onMembership(community.cloud); return }
    setJoined(current => current.includes(community.id) ? current.filter(id => id !== community.id) : [...current, community.id])
    setPending(current => current.filter(id => id !== community.id))
    setStatus(joined.includes(community.id) ? `You left ${community.name}.` : `You joined ${community.name}.`)
  }
  const joinAction = (community: CommunityRecord) => community.cloud
    ? <button className="primary" disabled={busy} onClick={() => onOpen(community.cloud!, community.cloud?.role === 'owner' ? 'Management' : 'Posts')}>{community.cloud.role === 'owner' ? 'Manage community' : community.cloud.membership === 'invited' ? 'View invitation' : 'View community'}</button>
    : <button className={joined.includes(community.id) ? 'selected' : 'primary'} onClick={() => toggleJoin(community)}>{joined.includes(community.id) ? 'Joined' : 'Join'}</button>
  const openSection = (section: CommunitySection, topic = '') => {
    setSectionView(section)
    setTopicQuery(topic)
    setVisibleCount(8)
    setStatus('')
  }
  const selectTab = (nextTab: CommunityTab) => {
    setTab(nextTab)
    setSectionView(null)
    setQuery('')
    setStatus('')
    setFilterOpen(false)
  }
  const carousel = (key: string, communities: CommunityRecord[], actionFor = joinAction, emptyMessage = 'No communities match your search.', statusFor?: (community: CommunityRecord) => string | undefined) => <div className="community-carousel-wrap">
    <div className="community-carousel-controls"><button onClick={() => scrollCarousel(key, -1)} aria-label="Previous communities"><Icon name="arrowLeft" size={17} /></button><button onClick={() => scrollCarousel(key, 1)} aria-label="Next communities"><Icon name="arrowLeft" size={17} /></button></div>
    <div className="community-carousel" ref={node => { carouselRefs.current[key] = node }} onPointerDown={event => startCarouselDrag(key, event)} onPointerMove={event => moveCarouselDrag(key, event)} onPointerUp={event => stopCarouselDrag(key, event)} onPointerCancel={event => stopCarouselDrag(key, event)}>{communities.map(community => <CommunityCard community={community} action={actionFor(community)} status={statusFor?.(community)} key={community.id} />)}{!communities.length && <p className="communities-empty">{emptyMessage}</p>}</div>
  </div>

  if (sectionView) {
    const sectionCommunities = sectionView === 'Suggested for You'
      ? byIds(suggestedIds)
      : sectionView === 'Trending Communities'
        ? byIds(trendingIds)
        : sectionView === 'Browse by Topic'
          ? communityDirectory.filter(community => matches(community, topicQuery))
          : filteredAll
    const searchable = sectionView === 'Browse by Topic' || sectionView === 'All Communities'
    return <section className="product-page communities-page">
      <button className="community-back" onClick={() => { setSectionView(null); setTopicQuery('') }}><Icon name="arrowLeft" size={17} /> Back to Communities</button>
      <PageTitle title={sectionView} description={sectionView === 'Suggested for You' ? 'Communities selected around your interests and recent activity.' : sectionView === 'Trending Communities' ? 'Spaces with meaningful conversation and growing participation.' : sectionView === 'Browse by Topic' ? 'Find a community through the subjects you care about.' : 'Explore every active community in the nmellow directory.'} action={<button className="community-create-button" onClick={onCreate} disabled={busy} aria-label="Create Community" title="Create Community"><Icon name="plus" size={19} /><span>Create Community</span></button>} />
      {searchable && <SearchBox className="community-section-search" value={topicQuery} onChange={value => { setTopicQuery(value); setVisibleCount(8) }} label={sectionView === 'Browse by Topic' ? 'Search topics' : 'Search all communities'} options={communityDirectory.map(community => ({ id: community.id, label: community.name, description: community.topic, keywords: community.description, onSelect: () => revealSearchResult(`[data-community-id="${community.id}"]`) }))} />}
      {status && <p className="community-status" role="status">{status}</p>}
      {carousel(`section-${sectionView}`, sectionView === 'All Communities' ? sectionCommunities.slice(0, visibleCount) : sectionCommunities)}
      {sectionView === 'All Communities' && visibleCount < sectionCommunities.length && <button className="community-see-more" onClick={() => setVisibleCount(count => count + 8)}>See More</button>}
    </section>
  }

  const suggested = byIds(suggestedIds).filter(community => matches(community, query))
  const trending = byIds(trendingIds).filter(community => matches(community, query))
  const joinedCommunities = byIds([...joined, ...remoteCommunities.filter(community => community.membership === 'active' || community.membership === 'invited').map(community => community.id)]).filter(community => matches(community, query))
  const pendingCommunities = byIds([...pending, ...remoteCommunities.filter(community => community.membership === 'pending').map(community => community.id)]).filter(community => matches(community, query))
  const managedCommunities = byIds(Object.keys(managed)).filter(community => matches(community, query))
  return <section className="product-page communities-page">
    <PageTitle title="Belong around shared ideas." description="Focused spaces for thoughtful conversation, shared practice, and useful exchange." action={<div className="community-header-actions"><SearchBox className="community-search" value={query} onChange={setQuery} label="Search communities" options={(tab === 'Joined' ? [...(joinedFilter !== 'Pending' ? joinedCommunities : []), ...(joinedFilter !== 'Joined' ? pendingCommunities : [])] : tab === 'My Communities' ? managedCommunities : communityDirectory).map(community => ({ id: community.id, label: community.name, description: community.topic, keywords: community.description, onSelect: () => revealSearchResult(`[data-community-id="${community.id}"]`) }))} />{tab === 'Joined' && <div className="community-filter-wrap"><button className={filterOpen ? 'community-filter active' : 'community-filter'} onClick={() => setFilterOpen(open => !open)} aria-label="Filter joined communities" aria-expanded={filterOpen}><Icon name="sliders" size={18} /></button>{filterOpen && <div className="community-filter-menu popover" role="menu">{(['All', 'Joined', 'Pending'] as const).map(option => <button className={joinedFilter === option ? 'selected' : ''} onClick={() => { setJoinedFilter(option); setFilterOpen(false) }} role="menuitemradio" aria-checked={joinedFilter === option} key={option}>{option}<span>{option === 'All' ? joinedCommunities.length + pendingCommunities.length : option === 'Joined' ? joinedCommunities.length : pendingCommunities.length}</span></button>)}</div>}</div>}<button className="community-create-button" onClick={onCreate} disabled={busy} aria-label="Create Community" title="Create Community"><Icon name="plus" size={19} /><span>Create Community</span></button></div>} />
    <div className="page-tabs communities-tabs" role="tablist" aria-label="Community categories">{(['Discover', 'Joined', 'My Communities'] as CommunityTab[]).map(item => <button role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => selectTab(item)} key={item}>{item}</button>)}</div>
    {status && <p className="community-status" role="status">{status}</p>}

    {tab === 'Discover' && <div className="community-discover">
      <section className="community-section"><header><div><h2>Suggested for You</h2><p>Based on the ideas and people you spend time with.</p></div><button className="nm-text-action" onClick={() => openSection('Suggested for You')}>See All <Icon name="chevron" size={14} /></button></header>{carousel('suggested', suggested)}</section>
      <section className="community-section"><header><div><h2>Trending Communities</h2><p>Active spaces gathering momentum across nmellow.</p></div><button className="nm-text-action" onClick={() => openSection('Trending Communities')}>See All <Icon name="chevron" size={14} /></button></header>{carousel('trending', trending)}</section>
      <section className="community-section community-topic-section"><header><div><h2>Browse by Topic</h2><p>Start with a subject and discover a space around it.</p></div><div className="community-section-header-actions"><SearchBox className="community-topic-search" value={topicQuery} onChange={setTopicQuery} label="Search community topics" placeholder="Search topics" options={topics.map(topic => ({ id: topic, label: topic, onSelect: () => openSection('Browse by Topic', topic) }))} /><button className="nm-text-action" onClick={() => openSection('Browse by Topic')}>See All <Icon name="chevron" size={14} /></button></div></header>
        <div className="community-carousel-wrap topic-carousel-wrap"><div className="community-carousel-controls"><button onClick={() => scrollCarousel('topics', -1)} aria-label="Previous topics"><Icon name="arrowLeft" size={17} /></button><button onClick={() => scrollCarousel('topics', 1)} aria-label="Next topics"><Icon name="arrowLeft" size={17} /></button></div><div className="topic-carousel" ref={node => { carouselRefs.current.topics = node }}>{visibleTopics.map(topic => { const count = communityDirectory.filter(community => community.topic === topic).length; const sample = communityDirectory.find(community => community.topic === topic); return <button onClick={() => openSection('Browse by Topic', topic)} key={topic}><span>{sample?.initials}</span><strong>{topic}</strong><small>{count} {count === 1 ? 'community' : 'communities'}</small><Icon name="chevron" size={15} /></button> })}{!visibleTopics.length && <p className="communities-empty">No topics match your search.</p>}</div></div>
      </section>
      <section className="community-section community-all-section"><header><div><h2>All Communities</h2><p>Explore spaces across every interest and practice.</p></div><button className="nm-text-action" onClick={() => openSection('All Communities')}>See All <Icon name="chevron" size={14} /></button></header>{carousel('all', filteredAll.slice(0, visibleCount))}{visibleCount < filteredAll.length && <button className="community-see-more" onClick={() => setVisibleCount(count => count + 8)}>See More</button>}</section>
    </div>}

    {tab === 'Joined' && <div className="joined-community-sections">
      {(joinedFilter === 'All' || joinedFilter === 'Joined') && <section className="community-section"><header><div><h2>Joined Communities</h2><p>Communities where you are already taking part.</p></div><strong>{joinedCommunities.length}</strong></header>{carousel('joined', joinedCommunities, community => community.cloud?.role === 'owner' ? <button onClick={() => onOpen(community.cloud!, 'Management')}>Manage community</button> : community.cloud?.membership === 'invited' ? <button disabled={busy} onClick={() => onMembership(community.cloud!)}>Accept invitation</button> : <button disabled={busy && !!community.cloud} onClick={() => toggleJoin(community)}>Leave Community</button>, 'No joined communities match your search.')}</section>}
      {(joinedFilter === 'All' || joinedFilter === 'Pending') && <section className="community-section"><header><div><h2>Pending Join Requests</h2><p>Private communities reviewing your request.</p></div><strong>{pendingCommunities.length}</strong></header>{carousel('pending', pendingCommunities, community => <button onClick={() => { if (community.cloud) { onMembership(community.cloud); return } setPending(current => current.filter(id => id !== community.id)); setStatus(`Request to join ${community.name} was cancelled.`) }}>Cancel Request</button>, 'You have no pending join requests.', () => 'Pending')}</section>}
    </div>}

    {tab === 'My Communities' && <section className="community-section managed-communities"><header><div><h2>My Communities</h2><p>Only spaces where you have ownership or management access.</p></div><strong>{managedCommunities.length}</strong></header>{carousel('managed', managedCommunities, community => <><button className="primary" onClick={() => community.cloud ? onOpen(community.cloud, 'Management') : setStatus(`Opening management tools for ${community.name}.`)}>Manage Community</button><button onClick={() => community.cloud ? onOpen(community.cloud, community.cloud.role === 'owner' ? 'Settings' : 'Posts') : setStatus(`Opening community details for ${community.name}.`)}>Edit</button></>, 'No managed communities match your search.', community => managed[community.id])}</section>}
  </section>
}

type ChatMessage = { id: string; sender: string; initials: string; tone: string; text: string; date: string; self?: boolean; read?: boolean }
type SharedItem = { title: string; meta: string; url?: string }
type Conversation = {
  id: string; name: string; initials: string; tone: string; preview: string; relativeTime: string; unread: number; group?: boolean;
  handle: string; role: string; bio: string; interests: string[]; messages: ChatMessage[];
  media: SharedItem[]; documents: SharedItem[]; links: SharedItem[]
}

function MessagesPage({ profile }: { profile: UserProfile }) {
  const at = (daysAgo: number, hour: number, minute: number) => {
    const date = new Date()
    date.setHours(hour, minute, 0, 0)
    date.setDate(date.getDate() - daysAgo)
    return date.toISOString()
  }
  const personMessage = (id: string, sender: string, initials: string, tone: string, text: string, daysAgo: number, hour: number, minute: number, self = false): ChatMessage => ({
    id, sender, initials, tone, text, date: at(daysAgo, hour, minute), self, read: self,
  })
  const sharedImage = { title: 'Coastal field note', meta: 'Image · 1.8 MB', url: 'https://images.unsplash.com/photo-1737547670416-06c768fd3b77?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=80&w=500' }
  const conversations: Conversation[] = [
    {
      id: 'maya', name: 'Maya Chen', initials: 'MC', tone: 'plum', preview: 'That’s exactly what I meant.', relativeTime: '4m', unread: 2,
      handle: '@mayachen', role: 'Design researcher', bio: 'Exploring how technology can make more room for reflection.', interests: ['Design ethics', 'Slow technology'],
      media: [sharedImage, { title: 'Workshop notes', meta: 'Image · 940 KB' }], documents: [{ title: 'Calm technology notes.pdf', meta: 'PDF · 2.1 MB' }], links: [{ title: 'The case for calm technology', meta: 'calmtech.com', url: 'https://calmtech.com' }],
      messages: [
        personMessage('m1', 'Maya Chen', 'MC', 'plum', 'I reread the notes from our workshop. The idea of designing for enough still feels important.', 2, 16, 18),
        personMessage('m2', 'Alex Morgan', 'AM', 'clay', 'Agreed. Especially when every product metric seems to reward more time and more attention.', 2, 16, 24, true),
        personMessage('m3', 'Maya Chen', 'MC', 'plum', 'Maybe the better measure is whether people can leave feeling complete.', 1, 9, 12),
        personMessage('m4', 'Alex Morgan', 'AM', 'clay', 'That would change so many product decisions.', 1, 9, 18, true),
        personMessage('m5', 'Maya Chen', 'MC', 'plum', 'I keep thinking about your post on calmer technology. It put words to something I’ve been feeling.', 0, 10, 31),
        personMessage('m6', 'Alex Morgan', 'AM', 'clay', 'Thank you. I think restraint can be a meaningful product decision, not just an aesthetic one.', 0, 10, 38, true),
        personMessage('m7', 'Maya Chen', 'MC', 'plum', 'That’s exactly what I meant.', 0, 10, 42),
      ],
    },
    {
      id: 'jonas', name: 'Jonas Lind', initials: 'JL', tone: 'forest', preview: 'I’ll send the notes tomorrow.', relativeTime: '1h', unread: 0,
      handle: '@jonaslind', role: 'Architect and urban observer', bio: 'Looking closely at the places that shape everyday life.', interests: ['Public space', 'Urban design'],
      media: [sharedImage], documents: [{ title: 'Public-space observations.docx', meta: 'DOCX · 860 KB' }], links: [],
      messages: [personMessage('j1', 'Jonas Lind', 'JL', 'forest', 'The small public-space study is nearly ready.', 1, 15, 20), personMessage('j2', 'Alex Morgan', 'AM', 'clay', 'I’d love to read it when you’re ready.', 1, 15, 27, true), personMessage('j3', 'Jonas Lind', 'JL', 'forest', 'I’ll send the notes tomorrow.', 0, 9, 40)],
    },
    {
      id: 'priya', name: 'Priya Nair', initials: 'PN', tone: 'gold', preview: 'Loved the article you shared.', relativeTime: '3h', unread: 1,
      handle: '@priyanair', role: 'Design systems lead', bio: 'Building systems that help teams make coherent, accessible products.', interests: ['Product design', 'Design systems'],
      media: [], documents: [{ title: 'Component audit.xlsx', meta: 'XLSX · 540 KB' }], links: [{ title: 'Inclusive components', meta: 'inclusive-components.design', url: 'https://inclusive-components.design' }],
      messages: [personMessage('p1', 'Alex Morgan', 'AM', 'clay', 'This piece reminded me of our accessibility discussion.', 0, 7, 55, true), personMessage('p2', 'Priya Nair', 'PN', 'gold', 'Loved the article you shared.', 0, 8, 10)],
    },
    {
      id: 'design-ethics', name: 'Design Ethics Circle', initials: 'DE', tone: 'teal', preview: 'Samira: Let’s revisit this next week.', relativeTime: '5h', unread: 4, group: true,
      handle: '8 members', role: 'Community conversation', bio: 'A focused group discussing responsibility, agency, and humane product decisions.', interests: ['Design ethics', 'Responsible technology'],
      media: [sharedImage], documents: [{ title: 'Discussion prompts.pdf', meta: 'PDF · 1.2 MB' }], links: [{ title: 'Responsible design principles', meta: 'responsibledesign.org', url: 'https://responsibledesign.org' }],
      messages: [personMessage('de1', 'Samira Bello', 'SB', 'ocean', 'Should we frame consent as an ongoing interaction instead of a single screen?', 1, 13, 5), personMessage('de2', 'Priya Nair', 'PN', 'gold', 'Yes. A one-time checkbox rarely reflects how expectations change.', 1, 13, 12), personMessage('de3', 'Alex Morgan', 'AM', 'clay', 'I can bring a few examples from recent product reviews.', 1, 13, 16, true), personMessage('de4', 'Samira Bello', 'SB', 'ocean', 'Let’s revisit this next week.', 0, 8, 30)],
    },
    {
      id: 'product-designers', name: 'Product Designers', initials: 'PD', tone: 'navy', preview: 'Priya: The critique starts at noon.', relativeTime: 'Yesterday', unread: 0, group: true,
      handle: '24.8K members', role: 'Community conversation', bio: 'A shared space for people shaping thoughtful digital and physical products.', interests: ['Product craft', 'Research'],
      media: [], documents: [], links: [],
      messages: [personMessage('pd1', 'Priya Nair', 'PN', 'gold', 'The critique starts at noon. Bring one decision you want help thinking through.', 1, 11, 10), personMessage('pd2', 'Alex Morgan', 'AM', 'clay', 'I’ll bring the onboarding flow.', 1, 11, 18, true)],
    },
    {
      id: 'samira', name: 'Samira Bello', initials: 'SB', tone: 'ocean', preview: 'The second draft feels much clearer.', relativeTime: '2d', unread: 0,
      handle: '@samirabello', role: 'Writer and strategist', bio: 'Writing about culture, creative work, and better questions.', interests: ['Culture', 'Writing'],
      media: [], documents: [{ title: 'Essay draft v2.docx', meta: 'DOCX · 420 KB' }], links: [],
      messages: [personMessage('s1', 'Samira Bello', 'SB', 'ocean', 'The second draft feels much clearer.', 2, 14, 30)],
    },
    {
      id: 'elias', name: 'Elias Ko', initials: 'EK', tone: 'ocean', preview: 'The research summary is ready.', relativeTime: '4d', unread: 1,
      handle: '@eliasko', role: 'Independent researcher', bio: 'Studying useful technology and the social questions around it.', interests: ['Technology', 'AI'],
      media: [], documents: [{ title: 'Research summary.pdf', meta: 'PDF · 3.4 MB' }], links: [{ title: 'AI and everyday judgment', meta: 'research.nmellow.example' }],
      messages: [personMessage('e1', 'Elias Ko', 'EK', 'ocean', 'The research summary is ready. I highlighted the section on everyday judgment.', 4, 10, 15)],
    },
    {
      id: 'sarah', name: 'Sarah Khan', initials: 'SK', tone: 'plum', preview: 'Thanks for the thoughtful feedback.', relativeTime: '1w', unread: 0,
      handle: '@sarahkhan', role: 'Product Designer', bio: 'Designing clear tools for complex work.', interests: ['UX design', 'Product design'],
      media: [], documents: [], links: [],
      messages: [personMessage('sk1', 'Sarah Khan', 'SK', 'plum', 'Thanks for the thoughtful feedback.', 7, 17, 5)],
    },
  ]
  const [conversationId, setConversationId] = useState('maya')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'All' | 'Unread' | 'Groups'>('All')
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [sentMessages, setSentMessages] = useState<Record<string, ChatMessage[]>>({})
  const [cleared, setCleared] = useState<string[]>([])
  const [muted, setMuted] = useState<string[]>([])
  const [blocked, setBlocked] = useState<string[]>([])
  const [readConversations, setReadConversations] = useState<string[]>(['maya'])
  const [menuOpen, setMenuOpen] = useState(false)
  const [conversationSearchOpen, setConversationSearchOpen] = useState(false)
  const [conversationSearch, setConversationSearch] = useState('')
  const [rightTab, setRightTab] = useState<'Media' | 'Documents' | 'Links'>('Media')
  const [confirmAction, setConfirmAction] = useState<'clear' | 'block' | 'report' | null>(null)
  const [status, setStatus] = useState('')
  const [attachment, setAttachment] = useState<{ label: string; preview?: string } | null>(null)
  const [plusOpen, setPlusOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const historyRef = useRef<HTMLDivElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const documentInputRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recordingStreamRef = useRef<MediaStream | null>(null)
  const recordingTimerRef = useRef<number | null>(null)
  const recordingSecondsRef = useRef(0)
  const recordingHeldRef = useRef(false)
  const cancelRecordingRef = useRef(false)
  const selected = conversations.find(item => item.id === conversationId) ?? conversations[0]
  const allMessages = cleared.includes(selected.id) ? (sentMessages[selected.id] ?? []) : [...selected.messages, ...(sentMessages[selected.id] ?? [])]
  const visibleMessages = conversationSearch.trim() ? allMessages.filter(message => message.text.toLowerCase().includes(conversationSearch.trim().toLowerCase())) : allMessages
  const visibleConversations = conversations.filter(item => {
    const matchesSearch = [item.name, item.preview].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
    const matchesFilter = filter === 'All' || (filter === 'Unread' ? item.unread > 0 && !readConversations.includes(item.id) : item.group)
    return matchesSearch && matchesFilter
  })
  const hasContent = !!draft.trim() || !!attachment

  const addSentMessage = (text: string) => {
    const message = personMessage(`sent-${Date.now()}`, profile.displayName, profileInitials(profile), 'clay', text, 0, new Date().getHours(), new Date().getMinutes(), true)
    setSentMessages(current => ({ ...current, [selected.id]: [...(current[selected.id] ?? []), message] }))
  }
  const sendMessage = () => {
    if (!hasContent || blocked.includes(selected.id)) return
    addSentMessage([draft.trim(), attachment?.label].filter(Boolean).join('\n'))
    setDraft('')
    setAttachment(null)
    if (textareaRef.current) textareaRef.current.style.height = ''
  }
  const selectConversation = (id: string) => {
    setConversationId(id)
    setRightTab('Media')
    setMenuOpen(false)
    setConversationSearchOpen(false)
    setConversationSearch('')
    setStatus('')
    setReadConversations(current => current.includes(id) ? current : [...current, id])
    setMobileChatOpen(true)
  }
  const dateLabel = (iso: string) => {
    const date = new Date(iso)
    const today = new Date()
    const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
    const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    const dayDifference = Math.round((startToday - startDate) / 86400000)
    if (dayDifference === 0) return 'Today'
    if (dayDifference === 1) return 'Yesterday'
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }
  const resizeComposer = (value: string) => {
    setDraft(value)
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return
      textareaRef.current.style.height = '40px'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 240)}px`
      textareaRef.current.style.overflowY = textareaRef.current.scrollHeight > 240 ? 'auto' : 'hidden'
    })
  }
  const chooseAttachment = (file?: File, image = false) => {
    if (!file) return
    if (attachment?.preview) URL.revokeObjectURL(attachment.preview)
    setAttachment({ label: `${image ? 'Image' : 'Document'}: ${file.name}`, preview: image ? URL.createObjectURL(file) : undefined })
    setPlusOpen(false)
  }
  const createPoll = () => {
    const question = window.prompt('Poll question')
    if (!question?.trim()) return
    const options = window.prompt('Options, separated by commas')
    if (!options?.trim()) return
    setAttachment({ label: `Poll: ${question.trim()} — ${options.split(',').map(option => option.trim()).filter(Boolean).join(' · ')}` })
    setPlusOpen(false)
  }
  const addContact = () => {
    const name = window.prompt('Contact name')
    if (!name?.trim()) return
    const person = personByName(name.trim())
    if (!person) {
      setStatus('That contact is not available in your nmellow people list.')
      return
    }
    setAttachment({ label: `Contact: ${person.name} · ${person.role}` })
    setPlusOpen(false)
  }
  const startRecording = async () => {
    recordingHeldRef.current = true
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('Voice recording is not supported in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!recordingHeldRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      recordingStreamRef.current = stream
      cancelRecordingRef.current = false
      setRecordingSeconds(0)
      recordingSecondsRef.current = 0
      setRecording(true)
      recorder.start()
      recordingTimerRef.current = window.setInterval(() => {
        recordingSecondsRef.current += 1
        setRecordingSeconds(recordingSecondsRef.current)
      }, 1000)
      recorder.addEventListener('stop', () => {
        if (!cancelRecordingRef.current) addSentMessage(`Voice message · ${Math.max(1, recordingSecondsRef.current)}s`)
        stream.getTracks().forEach(track => track.stop())
        setRecording(false)
        if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current)
      }, { once: true })
    } catch {
      setStatus('Microphone permission was not granted.')
    }
  }
  const stopRecording = (cancel = false) => {
    recordingHeldRef.current = false
    cancelRecordingRef.current = cancel
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    else {
      recordingStreamRef.current?.getTracks().forEach(track => track.stop())
      setRecording(false)
    }
  }
  const confirmMenuAction = () => {
    if (confirmAction === 'clear') {
      setCleared(current => current.includes(selected.id) ? current : [...current, selected.id])
      setStatus('Conversation cleared for this session.')
    } else if (confirmAction === 'block') {
      setBlocked(current => current.includes(selected.id) ? current : [...current, selected.id])
      setStatus(`${selected.name} is blocked for this session.`)
    } else {
      setStatus('Reporting requires the moderation service and is unavailable in this preview.')
    }
    setConfirmAction(null)
  }
  useEffect(() => {
    historyRef.current?.scrollTo({ top: historyRef.current.scrollHeight })
  }, [conversationId, sentMessages, visibleMessages.length])
  useEffect(() => {
    const closeTransientUi = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      setPlusOpen(false)
      setConversationSearchOpen(false)
      setConversationSearch('')
    }
    document.addEventListener('keydown', closeTransientUi)
    return () => document.removeEventListener('keydown', closeTransientUi)
  }, [])
  useEffect(() => () => {
    if (attachment?.preview) URL.revokeObjectURL(attachment.preview)
    if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current)
    recordingStreamRef.current?.getTracks().forEach(track => track.stop())
  }, [attachment?.preview])

  const sharedItems = rightTab === 'Media' ? selected.media : rightTab === 'Documents' ? selected.documents : selected.links
  return <section className={mobileChatOpen ? 'messages-page mobile-chat-open' : 'messages-page'}>
    <aside className="conversation-list">
      <PageTitle title="Messages" action={<button className="square-action" disabled title="Starting a new conversation requires the messaging service" aria-label="New message"><Icon name="plus" size={17} /></button>} />
      <SearchBox value={query} onChange={setQuery} label="Search conversations" options={conversations.filter(item => filter === 'All' || (filter === 'Unread' ? item.unread > 0 && !readConversations.includes(item.id) : item.group)).map(item => ({ id: item.id, label: item.name, description: item.preview, onSelect: () => selectConversation(item.id) }))} />
      <div className="message-filter-tabs" role="tablist">{(['All', 'Unread', 'Groups'] as const).map(item => <button role="tab" aria-selected={filter === item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)} key={item}>{item}</button>)}</div>
      <div className="conversation-scroll">{visibleConversations.map(item => <button className={`${conversationId === item.id ? 'active' : ''} ${item.group ? 'group' : ''}`} onClick={() => selectConversation(item.id)} key={item.id}>
        <span className="conversation-avatar"><Avatar entityType={item.group ? "group" : "user"} initials={item.initials} tone={item.tone} />{item.group && <i><Icon name="people" size={10} /></i>}</span>
        <span><strong>{item.name}</strong><small>{item.preview}</small></span><span className="conversation-meta"><time>{item.relativeTime}</time>{item.unread > 0 && !readConversations.includes(item.id) && <b aria-label={`${item.unread} unread messages`}>{item.unread}</b>}</span>
      </button>)}
      {!visibleConversations.length && <p className="conversation-empty">No conversations match this view.</p>}</div>
    </aside>

    <section className="active-chat">
      <header>
        <button className="mobile-chat-back" onClick={() => setMobileChatOpen(false)} aria-label="Back to conversations"><Icon name="arrowLeft" size={20} /></button>
        <Avatar entityType={selected.group ? "group" : "user"} initials={selected.initials} tone={selected.tone} />
        <span><strong>{selected.name}</strong><small>{selected.group ? selected.handle : blocked.includes(selected.id) ? 'Blocked' : 'Active recently'}{muted.includes(selected.id) ? ' · Muted' : ''}</small></span>
        <div className="chat-header-actions">
          <button onClick={() => setStatus('Audio calls require the calling service and are unavailable in this preview.')} aria-label="Start audio call"><Icon name="phone" size={18} /></button>
          <button onClick={() => setStatus('Video calls require the calling service and are unavailable in this preview.')} aria-label="Start video call"><Icon name="video" size={18} /></button>
          <div className="chat-menu-wrap"><button onClick={() => setMenuOpen(open => !open)} aria-label="Conversation options" aria-expanded={menuOpen} aria-haspopup="menu"><Icon name="more" size={19} /></button>
            {menuOpen && <div className="chat-options-menu popover" role="menu">
              <button role="menuitem" onClick={() => { setConversationSearchOpen(true); setMenuOpen(false) }}><Icon name="search" size={15} />Search in conversation</button>
              <button role="menuitem" onClick={() => { setMuted(current => current.includes(selected.id) ? current.filter(id => id !== selected.id) : [...current, selected.id]); setMenuOpen(false) }}>{muted.includes(selected.id) ? 'Unmute notifications' : 'Mute notifications'}</button>
              <button className="nm-text-action mobile-profile-menu-item" role="menuitem" onClick={() => { setStatus('Individual profile routes are not available in this preview.'); setMenuOpen(false) }}><Icon name="people" size={15} />View Profile</button>
              <button role="menuitem" onClick={() => { setConfirmAction('clear'); setMenuOpen(false) }}>Clear chat</button>
              <button className="destructive" role="menuitem" onClick={() => { setConfirmAction('block'); setMenuOpen(false) }}>Block user</button>
              <button className="destructive" role="menuitem" onClick={() => { setConfirmAction('report'); setMenuOpen(false) }}>Report user</button>
            </div>}
          </div>
        </div>
      </header>
      {conversationSearchOpen && <SearchBox className="in-conversation-search" autoFocus value={conversationSearch} onChange={setConversationSearch} label="Search in conversation" prefiltered options={visibleMessages.map(message => ({ id: message.id, label: message.text, description: message.sender, onSelect: () => revealSearchResult(`[data-message-id="${message.id}"]`) }))} onClose={() => { setConversationSearchOpen(false); setConversationSearch('') }} />}
      <div className="message-history" ref={historyRef}>
        {!visibleMessages.length && <div className="chat-empty"><Icon name="message" size={20} /><strong>{conversationSearch ? 'No messages found' : 'No messages yet'}</strong><span>{conversationSearch ? 'Try another search term.' : 'Start a new conversation below.'}</span></div>}
        {visibleMessages.map((message, index) => {
          const previous = visibleMessages[index - 1]
          const showDate = !previous || dateLabel(previous.date) !== dateLabel(message.date)
          const startsGroup = !previous || previous.sender !== message.sender || showDate
          return <div className="message-entry" data-message-id={message.id} key={message.id}>
            {showDate && <span className="date-divider">{dateLabel(message.date)}</span>}
            <div className={`message-line ${message.self ? 'outgoing' : 'incoming'} ${startsGroup ? 'group-start' : ''}`}>
              {selected.group && !message.self && <span className="message-avatar-slot">{startsGroup && <Avatar initials={message.initials} tone={message.tone} size="sm" />}</span>}
              <div className={`message ${message.self ? 'sent' : 'received'}`}>{selected.group && !message.self && startsGroup && <strong>{message.sender}</strong>}<span>{message.text}</span><time>{new Date(message.date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{message.self && message.read ? ' · Read' : ''}</time></div>
            </div>
          </div>
        })}
      </div>
      {status && <div className="message-status" role="status">{status}<button onClick={() => setStatus('')} aria-label="Dismiss"><Icon name="close" size={13} /></button></div>}
      {recording && <div className="recording-bar"><i /><span>Recording {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}</span><button onClick={() => stopRecording(true)}>Cancel</button></div>}
      {attachment && <div className="message-attachment-preview">{attachment.preview ? <AssetImage src={attachment.preview} alt="Selected attachment preview" /> : <Icon name="file" size={17} />}<span>{attachment.label}</span><button onClick={() => setAttachment(null)} aria-label="Remove attachment"><Icon name="close" size={14} /></button></div>}
      <div className="message-composer">
        <div className="composer-control-row composer-leading-controls">
          <div className="composer-attachment-wrap"><button onClick={() => setPlusOpen(open => !open)} aria-label="Add attachment" aria-expanded={plusOpen}><Icon name="plus" size={19} /></button>
            {plusOpen && <div className="message-attachment-menu popover"><button onClick={createPoll}><Icon name="poll" size={16} />Create poll</button><button onClick={addContact}><Icon name="people" size={16} />Add contact</button><button onClick={() => documentInputRef.current?.click()}><Icon name="file" size={16} />Send document</button></div>}
          </div>
          <button onClick={() => imageInputRef.current?.click()} aria-label="Add image"><Icon name="image" size={19} /></button>
        </div>
        <NmTextarea ref={textareaRef} rows={1} value={draft} disabled={blocked.includes(selected.id)} onChange={event => resizeComposer(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage() } }} placeholder={blocked.includes(selected.id) ? 'You blocked this conversation' : 'Write a message...'} aria-label="Write a message" />
        <div className="composer-control-row composer-trailing-controls">
          {hasContent ? <button className="send-message" onClick={sendMessage} aria-label="Send message" title="Send message"><Icon name="send" size={18} /></button> : <button className="voice-message" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); void startRecording() }} onPointerUp={() => stopRecording()} onPointerCancel={() => stopRecording(true)} aria-label="Hold to record a voice message"><Icon name="mic" size={19} /></button>}
        </div>
        <input ref={imageInputRef} className="visually-hidden" type="file" accept="image/*" onChange={event => chooseAttachment(event.target.files?.[0], true)} />
        <input ref={documentInputRef} className="visually-hidden" type="file" onChange={event => chooseAttachment(event.target.files?.[0])} />
      </div>
    </section>

    <aside className="contact-preview">
      <NmCard className="contact-summary"><MiniProfileIcon entityType={selected.group ? "group" : "user"} size="xl" className={`avatar ${selected.tone}`}>{selected.initials}</MiniProfileIcon><h2>{selected.name}</h2><span>{selected.handle}</span><p>{selected.bio}</p>
        <div className="contact-actions"><button onClick={() => setStatus('Audio calls require the calling service and are unavailable in this preview.')} title="Audio call"><Icon name="phone" size={18} /><span>Audio</span></button><button onClick={() => setStatus('Video calls require the calling service and are unavailable in this preview.')} title="Video call"><Icon name="video" size={18} /><span>Video</span></button><button className="nm-text-action" onClick={() => setStatus('Individual profile routes are not available in this preview.')} title="View profile"><Icon name="people" size={18} /><span>Profile</span></button></div>
      </NmCard>
      <div className="shared-details-tabs" role="tablist">{(['Media', 'Documents', 'Links'] as const).map(tab => <button role="tab" aria-selected={rightTab === tab} className={rightTab === tab ? 'active' : ''} onClick={() => setRightTab(tab)} key={tab}>{tab}</button>)}</div>
      <div className="shared-details-scroll">
        {rightTab === 'Media' && !!sharedItems.length && <div className="shared-media-grid">{sharedItems.map((item, index) => item.url ? <button key={item.title} onClick={() => window.open(item.url, '_blank', 'noopener,noreferrer')}><AssetImage src={item.url} alt={item.title} /><span>{item.meta}</span></button> : <div className="media-placeholder" key={item.title}><Icon name="image" size={22} /><span>{item.title}</span></div>)}</div>}
        {rightTab === 'Documents' && !!sharedItems.length && <div className="shared-file-list">{sharedItems.map(item => <article key={item.title}><Icon name="file" size={20} /><span><strong>{item.title}</strong><small>{item.meta}</small></span><button disabled title="Opening shared documents requires the messaging service">Open</button></article>)}</div>}
        {rightTab === 'Links' && !!sharedItems.length && <div className="shared-link-list">{sharedItems.map(item => <a href={item.url ?? '#'} target={item.url ? '_blank' : undefined} rel="noreferrer" onClick={event => { if (!item.url) { event.preventDefault(); setStatus('This shared link is unavailable in the preview.') } }} key={item.title}><Icon name="link" size={18} /><span><strong>{item.title}</strong><small>{item.meta}</small></span></a>)}</div>}
        {!sharedItems.length && <div className="shared-empty"><Icon name={rightTab === 'Media' ? 'image' : rightTab === 'Documents' ? 'file' : 'link'} size={21} /><strong>No shared {rightTab.toLowerCase()}</strong><span>Items shared here will appear in this view.</span></div>}
        <div className="shared-interests"><strong>Shared interests</strong><span>{selected.interests.join(' · ')}</span></div>
      </div>
    </aside>
    {confirmAction && <div className="modal-backdrop"><section className="signout-dialog message-confirm-dialog" role="dialog" aria-modal="true"><span><Icon name={confirmAction === 'report' ? 'flag' : 'info'} size={21} /></span><h2>{confirmAction === 'clear' ? 'Clear this chat?' : confirmAction === 'block' ? `Block ${selected.name}?` : `Report ${selected.name}?`}</h2><p>{confirmAction === 'clear' ? 'Messages in this conversation will be removed from this session.' : confirmAction === 'block' ? 'You will no longer be able to send messages in this conversation.' : 'The moderation service is not connected in this preview, but you can review the reporting flow.'}</p><div><button onClick={() => setConfirmAction(null)}>Cancel</button><button onClick={confirmMenuAction}>{confirmAction === 'clear' ? 'Clear chat' : confirmAction === 'block' ? 'Block' : 'Continue'}</button></div></section></div>}
  </section>
}

function NotificationsPage({ notifications, followedBack, onFollowBack, onRead, onOpenNotification }: NotificationActions) {
  const [tab, setTab] = useState('All')
  const readAll = notifications.every(item => !item.unread)
  const items = filterNotifications(notifications, tab)
  return <section className="product-page narrow-page">
    <PageTitle title="Notifications" description="The conversations and connections that involve you." action={<button className="text-page-action" disabled={readAll} onClick={() => onRead()}>{readAll ? 'All read' : 'Mark all as read'}</button>} />
    <div className="page-tabs scroll-tabs">{['All', 'Mentions', 'Follows', 'Reactions', 'Discussions', 'Communities'].map(item => <button className={tab === item ? 'active' : ''} onClick={() => setTab(item)} key={item}>{item}</button>)}</div>
    <div className="notification-list">{items.map(item => <article className={item.unread ? 'unread' : ''} key={item.id}><Avatar entityType={item.category === 'Communities' ? 'community' : 'user'} initials={item.initials} tone={item.tone} /><div><p><strong>{item.sender}</strong> {item.description}</p><time>{item.time}</time></div>{item.category === 'Follows' && <button className={followedBack ? 'selected' : ''} disabled={followedBack} onClick={() => { onFollowBack(); onRead(item.id) }}>{followedBack ? 'Following' : 'Follow back'}</button>}{item.category === 'Reactions' && <span className="notification-preview">“The best tools are often the quietest...”</span>}</article>)}</div>
  </section>
}

function SavedPage({ followed, onToggleFollow }: FollowProps) {
  const [collection, setCollection] = useState('All Saved')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Category')
  const [sort, setSort] = useState('Newest saved')
  const searchOptions = postSearchOptions([demoPosts[2]]).map(option => ({ ...option, keywords: `${option.keywords || ''} app trust ux research question keiko matsuda` }))
  return <section className="product-page">
    <PageTitle eyebrow="YOUR LIBRARY" title="Saved" description="Keep useful ideas close and organize them for later." action={<button className="primary-page-action" disabled title="Collection creation requires the saved-content service"><Icon name="plus" size={16} /> New collection</button>} />
    <div className="collection-strip">{['All Saved', 'Reading List', 'Design Inspiration', 'Learning'].map((item, index) => <button className={collection === item ? 'active' : ''} onClick={() => setCollection(item)} key={item}><span>{index === 0 ? '18' : [6, 4, 3][index - 1]}</span><strong>{item}</strong></button>)}</div>
    <div className="saved-toolbar"><SearchBox value={query} onChange={setQuery} label="Search saved posts" options={searchOptions} /><button onClick={() => setCategory(value => value === 'Category' ? 'Product Design' : 'Category')}>{category} <Icon name="chevron" size={14} /></button><button onClick={() => setSort(value => value === 'Newest saved' ? 'Oldest saved' : 'Newest saved')}>{sort} <Icon name="chevron" size={14} /></button></div>
    {filterSearchOptions(searchOptions, query).length ? <Post data={demoPosts[2]} followed={followed} onToggleFollow={onToggleFollow} /> : <EmptyState icon="search" title="No saved posts found" description="Try another search term." action="Clear search" onAction={() => setQuery('')} />}
  </section>
}

const profilePhotoUrls = [
  'https://images.unsplash.com/photo-1719561975005-d2c2b08c6ed8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  'https://images.unsplash.com/photo-1717147364684-ceaa602e1ddb?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  'https://images.unsplash.com/photo-1766128867499-549b5ad1f61a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
  'https://images.unsplash.com/photo-1598367815092-a2c0cbc1ea3d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
]

function getProfileDemoPosts(profile: UserProfile): PostData[] {
  const identity = { entityType: (profile.kind === 'Creator' ? 'creator' : profile.kind === 'Business' ? 'business' : 'user') as MiniProfileEntity, initials: profileInitials(profile), tone: 'clay', name: profile.displayName, meta: `${profile.occupation || profile.category || 'Product designer'} · @${profile.username}`, owned: true }
  if (profile.kind === 'Creator') return [
    { ...identity, id: `${profile.id}-creative-brief`, time: '45m', category: 'Design Education', featured: true, tags: ['CreativePractice', 'DesignProcess'], stats: [1284, 96, 173], likes: 1102, views: 18420, searchText: 'creative brief design education process featured', text: <><p><strong>A useful creative brief should make the next decision easier—not document every possible decision.</strong></p><p>I’m sharing the one-page format I use with small teams: audience, tension, promise, evidence, and one thing the work should never become.</p></> },
    { ...identity, id: `${profile.id}-studio-notes`, time: '6h', category: 'Studio Notes', mediaType: 'photo', featured: true, image: 'https://images.unsplash.com/photo-1768729797971-472ce92e7a71?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080', imageAlt: 'Glasses and a stylus resting on a drawing tablet', imageLabel: 'FROM THE STUDIO', imageTitle: 'Tools that keep the idea moving', tags: ['StudioNotes', 'CreativeTools'], stats: [934, 54, 121], likes: 812, views: 13680, searchText: 'studio notes tools tablet stylus creative workflow photo', text: <p>The best tool in the room is usually the one that lets an unfinished thought stay unfinished long enough to become interesting.</p> },
    { ...identity, id: `${profile.id}-tutorial`, time: '1d', category: 'Tutorial', mediaType: 'video', image: profilePhotoUrls[3], imageAlt: 'A designer reviewing visual work at a table', imageLabel: 'VIDEO · 06:24', imageTitle: 'Build a visual system from three decisions', tags: ['Tutorial', 'VisualSystems'], stats: [1762, 143, 286], likes: 1488, views: 29410, searchText: 'video tutorial visual system design education', text: <p>A practical walkthrough for choosing type, spacing, and one expressive rule before opening a component library.</p> },
    { ...identity, id: `${profile.id}-critique`, time: '2d', category: 'Creative Practice', tags: ['DesignCritique', 'CreativeConfidence'], stats: [786, 118, 94], likes: 651, views: 9820, searchText: 'critique feedback creative confidence discussion', text: <><p><strong>Try replacing “Do you like it?” with “What does this make clear?”</strong></p><p>The question gives people something useful to respond to—and gives the maker a way to keep ownership of the work.</p></> },
    { ...identity, id: `${profile.id}-color-study`, time: '4d', category: 'Visual Design', mediaType: 'photo', image: profilePhotoUrls[1], imageAlt: 'A quiet arrangement of planters against a light wall', imageLabel: 'COLOR STUDY', imageTitle: 'Warm neutrals, one living accent', tags: ['ColorStudy', 'VisualDesign'], stats: [1126, 72, 164], likes: 978, views: 15730, searchText: 'photo visual design color study warm neutral', text: <p>A small study in making a restrained palette feel human instead of clinical.</p> },
    { ...identity, id: `${profile.id}-newsletter`, time: '1w', category: 'Creator Notes', featured: true, tags: ['Newsletter', 'IndependentCreator'], stats: [648, 89, 132], likes: 537, views: 8640, searchText: 'newsletter creator notes sustainable publishing featured', text: <><p>This week’s studio letter is about publishing on a pace you can actually sustain.</p><p>Consistency is easier when the format serves your energy—not just the algorithm.</p></> },
  ]
  return [
    { ...identity, id: `${profile.id}-quiet-tools`, time: '2h', category: 'Product Design', featured: true, tags: ['ThoughtfulTech', 'ProductDesign'], stats: [248, 36, 18], searchText: 'quiet tools thoughtful technology product design attention humane systems featured', text: <><p><strong>The best product decision this week was something we chose not to add.</strong></p><p>Restraint can be a feature when it helps people finish what they came to do and return to their lives.</p></> },
    { ...identity, id: `${profile.id}-workspace`, time: '8h', category: 'Design Practice', mediaType: 'photo', image: profilePhotoUrls[0], imageAlt: 'A minimal white interior used as a calm design reference', imageLabel: 'DESIGN REFERENCE', imageTitle: 'Making space for the essential', tags: ['DesignPractice', 'CalmSpaces'], stats: [193, 21, 14], searchText: 'photo minimal workspace calm space design reference essential', text: <p>A visual note from today’s research: clarity often begins by giving the important thing enough room.</p> },
    { ...identity, id: `${profile.id}-defaults`, time: '1d', category: 'UX/UI Design', tags: ['UXWriting', 'Defaults'], stats: [161, 29, 9], searchText: 'defaults ux writing decisions interface product design', text: <p>Defaults are quiet product decisions. They tell people what we value before they read a single line of explanation.</p> },
    { ...identity, id: `${profile.id}-prototype-video`, time: '2d', category: 'Prototyping', mediaType: 'video', image: profilePhotoUrls[3], imageAlt: 'Designer reviewing work at a table', imageLabel: 'VIDEO · 01:42', imageTitle: 'A slower prototype review', tags: ['Prototype', 'DesignCritique'], stats: [312, 48, 27], searchText: 'video prototype review critique thoughtful product design playback', text: <p>A short walkthrough of the questions we ask before increasing visual urgency in a workflow.</p> },
    { ...identity, id: `${profile.id}-planters`, time: '3d', category: 'Visual Design', mediaType: 'photo', featured: true, image: profilePhotoUrls[1], imageAlt: 'Three planters arranged on a minimal white wall', imageLabel: 'FIELD NOTE', imageTitle: 'Rhythm without visual noise', tags: ['VisualDesign', 'SystemsThinking'], stats: [427, 55, 33], searchText: 'photo featured visual rhythm systems thinking planters composition', text: <p>Repetition creates confidence. Variation creates attention. Good systems know when to use each.</p> },
    { ...identity, id: `${profile.id}-metrics`, time: '5d', category: 'Product Strategy', tags: ['ProductStrategy', 'Metrics'], stats: [286, 41, 22], searchText: 'metrics product strategy success time attention outcomes', text: <><p>“Time spent” is useful, but incomplete.</p><p>I’m more interested in whether someone accomplished what mattered with less uncertainty than before.</p></> },
    { ...identity, id: `${profile.id}-research-video`, time: '1w', category: 'Research', mediaType: 'video', image: profilePhotoUrls[2], imageAlt: 'Designer working on a laptop in a minimal room', imageLabel: 'VIDEO · 03:18', imageTitle: 'Turning observations into product principles', tags: ['Research', 'ProductPrinciples'], stats: [219, 32, 16], searchText: 'video research observations product principles laptop workshop', text: <p>From raw interview notes to principles a team can actually use during a difficult decision.</p> },
    { ...identity, id: `${profile.id}-notifications`, time: '1w', category: 'Responsible Design', tags: ['Notifications', 'DesignEthics'], stats: [354, 67, 29], searchText: 'notifications ethics interruption responsible design humane technology', text: <p>Every notification makes a claim on someone’s attention. “Can we send this?” and “should this interrupt them?” are different questions.</p> },
    { ...identity, id: `${profile.id}-collaboration`, time: '2w', category: 'Team Practice', mediaType: 'photo', image: 'https://images.unsplash.com/photo-1742440710226-450e3b85c100?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080', imageAlt: 'A team collaborating around computers', imageLabel: 'TEAM PRACTICE', imageTitle: 'Critique as shared inquiry', tags: ['Collaboration', 'DesignTeams'], stats: [178, 24, 11], searchText: 'photo team collaboration critique shared inquiry computers', text: <p>The most useful critiques replace “I like” with “what is this choice helping the person understand?”</p> },
    { ...identity, id: `${profile.id}-enough`, time: '3w', category: 'Thoughtful Technology', featured: true, tags: ['Enough', 'SlowTechnology'], stats: [512, 83, 46], searchText: 'featured enough slow technology thoughtful humane product restraint', text: <><p>Technology does not always need to become more immersive.</p><p>Sometimes the humane direction is to help someone leave sooner, with confidence.</p></> },
  ]
}

function ProfilePage({ onSelect, followed, onToggleFollow, profile }: { onSelect: (page: string) => void; profile: UserProfile } & FollowProps) {
  const [tab, setTab] = useState('About Me')
  const [postTab, setPostTab] = useState<'All' | 'Photos' | 'Videos' | 'Featured'>('All')
  const [query, setQuery] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedPost, setSelectedPost] = useState<PostData | null>(null)
  const [copyStatus, setCopyStatus] = useState('')
  const copyTimer = useRef<number | null>(null)
  const [viewAs, setViewAs] = useState(false)
  const demoPosts = getProfileDemoPosts(profile)
  const standardTabs = ['About Me', 'Basic Info', 'Location', 'Work Experience', 'Education', 'Contact', 'Interests']
  const profileTabs = viewAs
    ? standardTabs
    : profile.kind === 'Creator' ? ['About Me', 'Showcase', 'People', ...standardTabs.slice(1), 'Saved'] : [...standardTabs, 'Saved']
  const profileUrl = `${window.location.origin}/@${profile.username}`
  const createdAt = profile.createdAt || '2024-09-12T14:30:00.000Z'
  const updatedAt = profile.updatedAt || createdAt
  const userId = profile.userId || `usr_nm_${profile.id.replace(/[^a-z0-9]/gi, '').toUpperCase()}`
  const formatDate = (value: string) => new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
  const detailRows = [
    ['Profile URL', profileUrl],
    ['Account created', formatDate(createdAt)],
    ['User ID', userId],
    ['Username', `@${profile.username}`],
    ...(profile.identityStatus === 'verified' && profile.identityVerifiedAt ? [['ID verified', formatDate(profile.identityVerifiedAt)]] : []),
    ['Last updated', formatDate(updatedAt)],
  ]
  useEffect(() => () => {
    if (copyTimer.current) window.clearTimeout(copyTimer.current)
  }, [])
  const copyValue = async (key: string, value: string) => {
    let copied = false
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable')
      await navigator.clipboard.writeText(value)
      copied = true
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      copied = document.execCommand('copy')
      textarea.remove()
    }
    if (!copied) return
    if (copyTimer.current) window.clearTimeout(copyTimer.current)
    setCopyStatus(key)
    copyTimer.current = window.setTimeout(() => setCopyStatus(''), 1800)
  }
  const filteredPosts = demoPosts.filter(post => {
    const matchesTab = postTab === 'All' || (postTab === 'Photos' && post.mediaType === 'photo') || (postTab === 'Videos' && post.mediaType === 'video') || (postTab === 'Featured' && post.featured)
    const term = query.trim().toLowerCase()
    return matchesTab && (!term || [post.searchText, post.category, post.tags?.join(' '), post.imageTitle].filter(Boolean).join(' ').toLowerCase().includes(term))
  })
  const valueText = (detail?: Detail) => Array.isArray(detail?.value) ? detail.value.join(', ') : typeof detail?.value === 'string' ? detail.value : ''
  const fallbackValue = (key: string) => {
    if (key === 'bio') return profile.bio
    if (key === 'fullName') return profile.displayName
    if (key === 'occupation') return profile.occupation || ''
    if (key === 'currentCity') return profile.location || ''
    if (key === 'website') return profile.website || ''
    if (key === 'interests' && !profile.editable) return profile.kind === 'Creator' ? 'Visual storytelling, Design education, Creative practice, Independent publishing' : 'Product design, Thoughtful technology, Design ethics, Research, Digital wellbeing, Calm systems'
    return ''
  }
  const renderProfileDetails = () => {
    const section = profileSections.find(item => item.title === tab)
    if (!section) return null
    const entries = section.id === 'work' ? profile.editable?.work : section.id === 'education' ? profile.editable?.education : undefined
    if (entries) {
      const definitions = section.fields
      return <section className="profile-tab-panel"><h2>{section.title}</h2>{entries.length ? <dl>{entries.flatMap((entry, entryIndex) => definitions.map(definition => <div key={`${entryIndex}-${definition.key}`}><dt>{definition.label}</dt><dd>{valueText(entry.fields[definition.key]) || 'Not added'}</dd></div>))}</dl> : <p>No {section.title.toLowerCase()} has been added yet.</p>}</section>
    }
    return <section className="profile-tab-panel"><h2>{section.title}</h2>{section.id === 'about' && <p>{valueText(profile.editable?.fields.bio) || profile.bio}</p>}<dl>{section.fields.filter(definition => section.id !== 'about' || definition.key !== 'bio').map(definition => <div key={definition.key}><dt>{definition.label}</dt><dd>{valueText(profile.editable?.fields[definition.key]) || fallbackValue(definition.key) || 'Not added'}</dd></div>)}</dl>{section.id === 'contact' && !!profile.editable?.otherLinks.length && <dl>{profile.editable.otherLinks.flatMap((entry, index) => <div key={entry.id || index}><dt>{valueText(entry.fields.label) || `Link ${index + 1}`}</dt><dd>{valueText(entry.fields.url) || 'Not added'}</dd></div>)}</dl>}{section.id === 'contact' && !!profile.socialLinks?.length && <dl>{profile.socialLinks.map(link => <div key={link.label}><dt>{link.label}</dt><dd>{link.url}</dd></div>)}</dl>}</section>
  }
  const renderTab = () => {
    const profileDetails = renderProfileDetails()
    if (profileDetails) return profileDetails
    if (tab === 'People') return <section className="profile-tab-panel"><h2>People</h2><div className="profile-people-summary"><span><strong>{(profile.followerCount || 1842).toLocaleString()}</strong> followers</span><span><strong>{(profile.followingCount || 326).toLocaleString()}</strong> following</span><span><strong>27</strong> connections</span></div><div className="profile-mini-people">{peopleDirectory.slice(0, 4).map(person => <span key={person.name}><Avatar initials={person.initials} tone={person.tone} size="sm" /><b>{person.name}</b></span>)}</div></section>
    if (tab === 'Insights') return <section className="profile-tab-panel"><h2>Profile insights</h2><div className="profile-insight-grid"><span><strong>24.6k</strong> post reach</span><span><strong>8.2%</strong> engagement</span><span><strong>3,291</strong> profile visits</span><span><strong>+12%</strong> this month</span></div></section>
    if (tab === 'Showcase') return <section className="profile-tab-panel"><h2>Showcase</h2><div className="profile-showcase-list">{demoPosts.filter(post => post.featured).map(post => <button onClick={() => setSelectedPost(post)} key={post.id}><span>{post.category}</span><strong>{post.imageTitle || post.searchText?.split(' ').slice(0, 6).join(' ')}</strong><small>{post.stats[0]} reactions · {post.time}</small></button>)}</div></section>
    return <section className="profile-tab-panel profile-empty-state"><Icon name="bookmark" size={22} /><h2>No saved items for this profile</h2><p>Posts bookmarked while using @{profile.username} will appear here.</p></section>
  }
  return <section className="product-page profile-page">
    <div className="profile-main-column">
      {viewAs && <div className="profile-view-status">Public profile preview <button onClick={() => setViewAs(false)}>Exit preview</button></div>}
      <div className="profile-hero">{profile.cover ? <div className="profile-hero-cover cover-image-container profile-cover-image"><AssetImage src={profile.cover} alt="" /></div> : <div className="profile-hero-cover cover-image-container" />}<div className="profile-hero-main"><div className="profile-hero-top">{profile.photo ? <span className="avatar xl profile-photo-image"><AssetImage src={profile.photo} alt="" /></span> : <Avatar initials={profileInitials(profile)} tone="clay" size="xl" />}<div className="profile-hero-meta"><span>{profile.kind}{profile.category ? ` · ${profile.category}` : ''}</span><button className="profile-details-button" onClick={() => setDetailsOpen(true)} aria-label="Profile details"><Icon name="info" size={18} /></button></div></div><div className="profile-hero-copy"><h1>{profile.displayName}</h1><p>{profile.bio}</p><small>{profile.location || `@${profile.username}`}{profile.website && <> · <b>{profile.website}</b></>}</small></div><div className="profile-hero-bottom"><div className="profile-counts"><strong>{(profile.followerCount || 1842).toLocaleString()} <span>followers</span></strong><strong>{(profile.followingCount || 326).toLocaleString()} <span>following</span></strong><strong>{profile.postCount || 74} <span>posts</span></strong></div><div className="profile-hero-actions">{!viewAs && <button onClick={() => profile.kind === 'Creator' ? onSelect('Creator Dashboard') : setTab('Insights')}>{profile.kind === 'Creator' ? 'Analytics' : 'Insights'}</button>}<button onClick={() => { setViewAs(value => !value); setTab('About Me') }}>{viewAs ? 'Exit view as' : 'View as'}</button>{!viewAs && <button onClick={() => onSelect('Edit Profile')}>Edit Profile</button>}</div></div></div></div>
      <div className="page-tabs profile-navigation" role="tablist">{profileTabs.map(item => <button role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)} key={item}>{item}</button>)}</div>
      {renderTab()}
    </div>
    <aside className="profile-posts-sidebar">
      <header><div><span>{profile.kind === 'Creator' ? 'CREATOR CONTENT' : 'PROFILE POSTS'}</span><h2>Posts</h2></div><strong>{filteredPosts.length}</strong></header>
      <SearchBox className="profile-post-search" value={query} onChange={setQuery} label="Search posts" placeholder="Search posts…" prefiltered options={postSearchOptions(filteredPosts, setSelectedPost)} />
      <div className="page-tabs profile-post-tabs" role="tablist">{(['All', 'Photos', 'Videos', 'Featured'] as const).map(item => <button role="tab" aria-selected={postTab === item} className={postTab === item ? 'active' : ''} onClick={() => setPostTab(item)} key={item}>{item}</button>)}</div>
      <div className="profile-post-list">{filteredPosts.map(post => <Post key={post.id} data={post} followed={followed} onToggleFollow={onToggleFollow} onOpenDetails={() => setSelectedPost(post)} />)}{!filteredPosts.length && <div className="profile-post-empty"><Icon name="search" size={22} /><strong>No posts found</strong><span>Try another search or post type.</span></div>}</div>
    </aside>
    {detailsOpen && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDetailsOpen(false) }}><section className="profile-details-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-details-title"><header><div><span>PROFILE DETAILS</span><h2 id="profile-details-title">{profile.displayName}</h2></div><button onClick={() => setDetailsOpen(false)} aria-label="Close"><Icon name="close" size={18} /></button></header><div className="profile-detail-rows">{detailRows.map(([label, value]) => <div key={label}><span><small>{label}</small><strong>{value}</strong></span><button className={copyStatus === label ? 'copied' : ''} onClick={() => copyValue(label, value)} aria-label={copyStatus === label ? `${label} copied` : `Copy ${label}`}>{copyStatus === label ? <><Icon name="check" size={15} /><span role="status">Copied</span></> : <Icon name="copy" size={15} />}</button></div>)}</div><footer><button className={copyStatus === 'all' ? 'copied' : ''} onClick={() => copyValue('all', detailRows.map(([label, value]) => `${label}: ${value}`).join('\n'))}>{copyStatus === 'all' ? <><Icon name="check" size={15} /><span role="status">Copied</span></> : <><Icon name="copy" size={15} /><span>Copy all</span></>}</button><button onClick={() => setDetailsOpen(false)}>Close</button></footer></section></div>}
    {selectedPost && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedPost(null) }}><section className="profile-post-dialog" role="dialog" aria-modal="true" aria-label="Post details"><button className="profile-post-dialog-close" onClick={() => setSelectedPost(null)} aria-label="Close post details"><Icon name="close" size={18} /></button><Post data={selectedPost} followed={followed} onToggleFollow={onToggleFollow} /></section></div>}
  </section>
}

function ProfileManagement({ profiles, selectedProfileId, onProfilesChange, onSwitchProfile, onEditProfile, embedded = false }: { profiles: UserProfile[]; selectedProfileId: string; onProfilesChange: (profiles: UserProfile[]) => void; onSwitchProfile: (id: string) => void; onEditProfile?: () => void; embedded?: boolean }) {
  const [editing, setEditing] = useState<UserProfile | null>(null)
  const [creating, setCreating] = useState<ProfileKind | null>(null)
  const [status, setStatus] = useState('')
  const hasCreator = profiles.some(profile => profile.kind === 'Creator')
  const saveProfile = (profile: UserProfile) => {
    if (profile.kind === 'Creator' && profiles.some(item => item.kind === 'Creator' && item.id !== profile.id)) {
      setStatus('This account already has its one Creator profile.')
      return
    }
    const next = saveProfiles([...profiles.filter(item => item.id !== profile.id && !(profile.kind === 'Personal' && item.kind === 'Personal')), profile])
    onProfilesChange(next)
    onSwitchProfile(profile.id)
    setEditing(null)
    setCreating(null)
    setStatus(`${profile.displayName} was saved and selected.`)
  }
  const deleteProfile = (profile: UserProfile) => {
    if (profile.kind === 'Personal') return
    if (!window.confirm(`Delete ${profile.displayName}? This removes only this profile, not your account.`)) return
    const next = saveProfiles(profiles.filter(item => item.id !== profile.id))
    onProfilesChange(next)
    if (selectedProfileId === profile.id) onSwitchProfile(next[0].id)
    setStatus(`${profile.displayName} was deleted. Your account remains active.`)
  }
  if (editing || creating) return <>{!embedded && <PageTitle eyebrow="PROFILE MANAGEMENT" title={editing ? `Edit ${editing.displayName}` : `Create a ${creating?.toLowerCase()} profile`} description="Each profile keeps its own identity, handle, content, and verification status." />}<ProfileEditor kind={editing?.kind || creating!} profiles={profiles} initial={editing || undefined} onSave={saveProfile} onCancel={() => { setEditing(null); setCreating(null) }} /></>
  return <>{!embedded && <PageTitle eyebrow="PROFILE MANAGEMENT" title="Your profiles" description="Switch identities, update profile details, or grow your presence without changing your account." />}{embedded && <div className="settings-embedded-heading"><h2>Profiles &amp; identities</h2></div>}
    {status && <div className="management-status" role="status">{status}</div>}
    <section className="profile-create-panel"><div><h2>Grow your presence on nmellow</h2><p>Create professional identities without replacing your required Personal profile.</p></div><button disabled={hasCreator} title={hasCreator ? 'Only one Creator profile is allowed per account' : undefined} onClick={() => setCreating('Creator')}>{hasCreator ? 'Creator profile added' : 'Create Creator profile'}</button><button onClick={() => setCreating('Business')}>Create Business profile</button></section>
    <div className="managed-profile-list">{profiles.map(profile => {
      const active = profile.id === selectedProfileId
      return <article className={active ? 'selected' : ''} key={profile.id}>{profile.photo ? <MiniProfileIcon entityType={profile.kind === "Creator" ? "creator" : profile.kind === "Business" ? "business" : "user"} size="context" className="avatar lg profile-photo-image"><AssetImage src={profile.photo} alt="" /></MiniProfileIcon> : <Avatar initials={profileInitials(profile)} tone="clay" />}<div><strong>{profile.displayName}</strong><small>@{profile.username} · {profile.kind}</small><p>{profile.bio}</p></div><span className="managed-profile-state">{active ? 'Active' : profile.kind}</span><div className="managed-profile-actions"><button onClick={() => onSwitchProfile(profile.id)} disabled={active}>{active ? 'Active profile' : 'Activate'}</button>{active && <button onClick={() => onEditProfile ? onEditProfile() : setEditing(profile)}>Edit</button>}{profile.kind !== 'Personal' && <button className="destructive" onClick={() => deleteProfile(profile)}>Delete profile</button>}</div></article>
    })}</div>
  </>
}

function FeedPreferencesPage({ mode, sorting, topicPreferences, advanced, hiddenPeople, modestyShield, settingsPreferences, onModeChange, onSortingChange, onTopicPreferencesChange, onAdvancedChange, onHiddenPeopleChange, onModestyShieldChange, onSettingsPreferencesChange }: {
  mode: FeedMode
  sorting: FeedSort
  topicPreferences: TopicPreferences
  advanced: FeedAdvancedPreferences
  hiddenPeople: string[]
  modestyShield: boolean
  settingsPreferences: SettingsPreferences
  onModeChange: (mode: FeedMode) => void
  onSortingChange: (sorting: FeedSort) => void
  onTopicPreferencesChange: (preferences: TopicPreferences) => void
  onAdvancedChange: (preferences: FeedAdvancedPreferences) => void
  onHiddenPeopleChange: (people: string[]) => void
  onModestyShieldChange: (enabled: boolean) => void
  onSettingsPreferencesChange: (preferences: SettingsPreferences) => void
}) {
  const [presetName, setPresetName] = useState('')
  const [status, setStatus] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [presets, setPresets] = useState<FeedPreset[]>(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem('nmellow:feed-presets') || '[]')
      if (!Array.isArray(stored)) return []
      return stored.flatMap(candidate => {
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return []
        const preset = candidate as Partial<FeedPreset>
        if (typeof preset.name !== 'string' || !feedModes.some(item => item.value === preset.mode) || !feedSortOptions.some(item => item.value === preset.sorting)) return []
        return [{
          name: preset.name,
          mode: preset.mode as FeedMode,
          sorting: preset.sorting as FeedSort,
          topicPreferences: normalizeTopicPreferences(preset.topicPreferences),
          advanced: normalizeAdvancedFeedPreferences(preset.advanced),
        }]
      })
    } catch {
      return []
    }
  })
  useEffect(() => {
    window.localStorage.setItem('nmellow:feed-presets', JSON.stringify(presets))
  }, [presets])
  const updateAdvanced = <K extends keyof FeedAdvancedPreferences>(key: K, value: FeedAdvancedPreferences[K]) => onAdvancedChange({ ...advanced, [key]: value })
  const toggleContentType = (type: string) => {
    const included = advanced.preferredTypes.includes(type)
    if (included && advanced.preferredTypes.length === 1) return
    updateAdvanced('preferredTypes', included ? advanced.preferredTypes.filter(item => item !== type) : [...advanced.preferredTypes, type])
  }
  const savePreset = () => {
    const name = presetName.trim()
    if (!name) return
    const preset: FeedPreset = { name, mode, sorting, topicPreferences, advanced }
    setPresets(current => [...current.filter(item => item.name.toLowerCase() !== name.toLowerCase()), preset])
    setPresetName('')
    setStatus(`${name} was saved.`)
  }
  const applyPreset = (preset: FeedPreset) => {
    onModeChange(preset.mode)
    onSortingChange(preset.sorting)
    onTopicPreferencesChange(preset.topicPreferences)
    onAdvancedChange(preset.advanced)
    setStatus(`${preset.name} is now active.`)
  }
  const reset = () => {
    onModeChange('Balanced')
    onSortingChange('Recommended')
    onTopicPreferencesChange(defaultFeedTopicPreferences())
    onAdvancedChange(defaultAdvancedFeedPreferences())
    onHiddenPeopleChange([])
    setStatus('Feed preferences were reset. Account settings were not changed.')
  }
  const availableHiddenTopics = topicTaxonomy.filter(topic => !advanced.hiddenTopics.includes(topic.name))
  return <><PageTitle eyebrow="SETTINGS · PREFERENCES" title="Feed Preferences" description="Fine-tune what appears in your feed. Feed mode, topics, and sorting remain available as separate controls." />
    {status && <div className="management-status" role="status">{status}</div>}
    <ModestyShieldSettings enabled={modestyShield} onEnabledChange={onModestyShieldChange} preferences={settingsPreferences} onPreferencesChange={onSettingsPreferencesChange} />
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>Feed mode &amp; sorting</strong><small>Shared with the homepage feed controls and sorting menu.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body"><SettingRadioCards title="Feed Mode" description="Choose the source mix used on Home." name="settings-feed-mode" value={mode} options={feedModes.map(item => ({ value: item.value, title: item.value, description: item.description }))} onChange={value => onModeChange(value as FeedMode)} /><SettingSelect title="Default sorting" description="Choose the ordering used on Home." value={sorting} options={feedSortOptions.map(item => item.value)} onChange={value => onSortingChange(value as FeedSort)} /></div>
    </details>
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>Topics &amp; subtopics</strong><small>Search, select, reorder, and refine saved feed topics.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body settings-feed-topics"><FeedTopics topicPreferences={topicPreferences} onTopicPreferencesChange={onTopicPreferencesChange} /></div>
    </details>
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>People &amp; Sources</strong><small>Manage whose posts appear more or less frequently.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body">
        <Toggle title="Prioritize connections" description="Rank posts from your connections more highly in Recommended." value={advanced.prioritizeConnections} onChange={value => updateAdvanced('prioritizeConnections', value)} />
        <Toggle title="Prioritize followed people" description="Rank posts from people you follow more highly in Recommended." value={advanced.prioritizeFollowed} onChange={value => updateAdvanced('prioritizeFollowed', value)} />
      </div>
    </details>
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>Content Preferences</strong><small>Choose the post types that can appear in your feed.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body preference-choice-list">{feedContentTypes.map(type => <label key={type}><input type="checkbox" checked={advanced.preferredTypes.includes(type)} disabled={advanced.preferredTypes.includes(type) && advanced.preferredTypes.length === 1} onChange={() => toggleContentType(type)} /><span>{type}</span></label>)}</div>
    </details>
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>Recommendation Controls</strong><small>Configure the signals used to shape recommendations.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body">
        <Toggle title="Recommended content" description="Allow Recommended sorting to use personalization signals." value={advanced.recommendedContent} onChange={value => updateAdvanced('recommendedContent', value)} />
        <Toggle title="Suggested posts" description="Allow eligible posts beyond your network and selected topics." value={advanced.suggestedPosts} onChange={value => updateAdvanced('suggestedPosts', value)} />
        <Toggle title="Similar-content recommendations" description="Use topic similarity to rank related posts." value={advanced.similarContent} onChange={value => updateAdvanced('similarContent', value)} />
        <Toggle title="Personalization" description="Use your saved feed signals in Recommended ranking." value={advanced.personalization} onChange={value => updateAdvanced('personalization', value)} />
        <Toggle title="Use topic signals" description="Rank posts matching your selected topics more highly." value={advanced.useTopicSignals} onChange={value => updateAdvanced('useTopicSignals', value)} />
        <Toggle title="Use engagement signals" description="Use discussion, reaction, and view activity in Recommended ranking." value={advanced.useEngagementSignals} onChange={value => updateAdvanced('useEngagementSignals', value)} />
        <Toggle title="Include posts beyond selected topics" description="Allow a broader mix in Balanced mode. Topics Only remains strict." value={advanced.includeOutsideTopics} onChange={value => updateAdvanced('includeOutsideTopics', value)} />
        <SettingSelect title="Content relevance" description="Choose how tightly recommendations follow saved interests." value={advanced.contentRelevance} options={['Focused', 'Balanced', 'Broad']} onChange={value => updateAdvanced('contentRelevance', value as FeedAdvancedPreferences['contentRelevance'])} />
      </div>
    </details>
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>Muted &amp; Hidden Content</strong><small>Review accounts and topics excluded from your feed.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body">
        <div className="preference-management-group"><strong>Hidden accounts</strong>{hiddenPeople.length ? <div className="preference-chip-list">{hiddenPeople.map(name => <button onClick={() => onHiddenPeopleChange(hiddenPeople.filter(person => person !== name))} key={name}>{name}<Icon name="close" size={12} /></button>)}</div> : <small>No hidden accounts.</small>}</div>
        <div className="preference-management-group"><strong>Hidden topics</strong><div className="preference-topic-add"><NmSelect value="" aria-label="Choose a topic to hide" onChange={event => event.target.value && updateAdvanced('hiddenTopics', [...advanced.hiddenTopics, event.target.value])}><option value="">Choose a topic to hide</option>{availableHiddenTopics.map(topic => <option value={topic.name} key={topic.id}>{topicDisplayName(topic.name)}</option>)}</NmSelect></div>{advanced.hiddenTopics.length ? <div className="preference-chip-list">{advanced.hiddenTopics.map(topic => <button onClick={() => updateAdvanced('hiddenTopics', advanced.hiddenTopics.filter(item => item !== topic))} key={topic}>{topicDisplayName(topic)}<Icon name="close" size={12} /></button>)}</div> : <small>No hidden topics.</small>}</div>
        <div className="preference-management-group"><strong>Hidden posts &amp; snoozed content</strong><small>No hidden-post or snooze records are available. These controls require the feed-history service.</small></div>
      </div>
    </details>
    <details className="setting-card feed-preference-section" open>
      <summary><span><strong>Feed Presets</strong><small>Save and switch between custom feed preference profiles.</small></span><Icon name="chevron" size={16} /></summary>
      <div className="feed-preference-body"><div className="feed-preset-create"><NmInput value={presetName} onChange={event => setPresetName(event.target.value)} placeholder="Preset name" aria-label="Preset name" /><button disabled={!presetName.trim()} onClick={savePreset}><Icon name="bookmark" size={14} />Save current</button></div>{presets.length ? <div className="feed-preset-list">{presets.map(preset => <div key={preset.name}><span><strong>{preset.name}</strong><small>{preset.mode} · {preset.sorting} · {Object.keys(preset.topicPreferences).length} topics</small></span><button onClick={() => applyPreset(preset)}>Apply</button><button aria-label={`Delete ${preset.name}`} onClick={() => setPresets(current => current.filter(item => item.name !== preset.name))}><Icon name="close" size={13} /></button></div>)}</div> : <p className="feed-preference-empty">No presets saved yet.</p>}</div>
    </details>
    <section className="setting-card feed-reset-card"><div><h2>Reset All Preferences</h2><p>Restore feed mode, sorting, topics, and advanced controls. Account settings and saved presets are not affected.</p></div><button onClick={() => setConfirmReset(true)}><Icon name="refresh" size={15} />Reset All</button></section>
    <div className="saved-indicator">Changes save automatically</div>
    {confirmReset && <SettingsConfirm title="Reset all feed preferences?" description="Feed mode, sorting, topics, hidden content, and recommendation controls will return to their defaults." confirmLabel="Reset All" destructive onCancel={() => setConfirmReset(false)} onConfirm={() => { reset(); setConfirmReset(false) }} />}
  </>
}

const settingsCategories = [
  ['Account & Profile', 'account profile identity creator business status activate edit deactivate delete'],
  ['Security & Verification', 'password recovery two-factor email phone identity sessions devices login alerts suspicious security'],
  ['Privacy & Audience', 'visibility audience mention tag follow connect discoverability online active read receipts blocked restricted muted'],
  ['Feed & Recommendations', 'feed mode sorting topics subtopics recommendations hidden muted snoozed presets relevance modesty shield'],
  ['Content & Interaction', 'posting audience comments reactions sharing resharing mentions tags hidden words sensitive drafts saved archive deleted'],
  ['Notifications', 'push in-app email reactions comments mentions follows connections shares messages recommendations trending alerts digest quiet pause'],
  ['Messages & Connections', 'messages requests spam groups receipts active contacts follow connection blocked senders'],
  ['Ads & Personalization', 'ads interests activity history advertisers sensitive transparency'],
  ['Appearance & Accessibility', 'theme light dark system language text font motion animation contrast readability accessibility autoplay data'],
  ['Subscription & Billing', 'pro plan upgrade subscription renewal billing payment methods invoices receipts refunds promo offers support cancellation'],
  ['Your Data & Permissions', 'download export activity search history apps services contacts location permissions retention deactivate delete'],
  ['Wellbeing & Usage', 'screen time usage daily limits reminders breaks quiet pause feed session'],
  ['Help, Safety & Legal', 'help support report safety guidelines terms privacy cookies copyright restrictions appeals about version licenses'],
] as const

function SettingsGroup({ title, description, children, open = true }: { title: string; description?: string; children: ReactNode; open?: boolean }) {
  return <details className="setting-card settings-detail-group" open={open}><summary><span><strong>{title}</strong>{description && <small>{description}</small>}</span><Icon name="chevron" size={16} /></summary><div>{children}</div></details>
}

function SettingToggle({ title, description, value, onChange, disabled = false, controls }: { title: string; description: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; controls?: string }) {
  return <label className={`modern-setting-row${disabled ? ' disabled' : ''}`}><span><strong>{title}</strong><small>{description}</small></span><span className="settings-switch"><input type="checkbox" checked={value} disabled={disabled} aria-controls={controls} onChange={event => onChange(event.target.checked)} /><i /></span></label>
}

function SettingSelect({ title, description, value, options, onChange }: { title: string; description: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="modern-setting-row"><span><strong>{title}</strong><small>{description}</small></span><NmSelect value={value} onChange={event => onChange(event.target.value)}>{options.map(option => <option key={option}>{option}</option>)}</NmSelect></label>
}

function SettingRadioCards({ title, description, name, value, options, onChange, disabled = false, hideTitle = false }: {
  title: string
  description?: string
  name: string
  value: string
  options: { value: string; title: string; description: string }[]
  onChange: (value: string) => void
  disabled?: boolean
  hideTitle?: boolean
}) {
  return <fieldset className="modesty-option-group settings-radio-cards" disabled={disabled}>
    <legend className={hideTitle ? 'visually-hidden' : undefined}>{title}</legend>
    {description && <p className="modesty-option-note">{description}</p>}
    <div className={`radio-options${options.length === 2 ? ' modesty-behavior-options' : ''}`}>
      {options.map(option => <label className={value === option.value ? 'selected' : ''} key={option.value}>
        <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
        <span><strong>{option.title}</strong><small>{option.description}</small></span>
      </label>)}
    </div>
  </fieldset>
}

function ServiceUnavailable({ title, description, action = 'Unavailable' }: { title: string; description: string; action?: string }) {
  return <div className="modern-setting-row unavailable"><span><strong>{title}</strong><small>{description}</small></span><button disabled title="This service is not connected">{action}</button></div>
}

function ModestyShieldSettings({ enabled, onEnabledChange, preferences, onPreferencesChange }: {
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  preferences: SettingsPreferences
  onPreferencesChange: (preferences: SettingsPreferences) => void
}) {
  const options = {
    ...normalizeModestyShieldPreferences(preferences),
    modestyCoverProfilePictures: preferences.modestyCoverProfilePictures === true,
    modestyImageBlurMode: preferences.modestyImageBlurMode === 'regions' ? 'regions' : 'whole',
    modestyVideoBlurMode: preferences.modestyVideoBlurMode === 'whole' ? 'whole' : 'scenes',
  }
  const setOption = (key: keyof typeof options, value: string | boolean) => onPreferencesChange({ ...preferences, [key]: value })
  return <section className="setting-card modesty-shield-settings">
      <SettingToggle title="Modesty Shield" description="Choose how detected inappropriate content is blurred in supported media." value={enabled} onChange={onEnabledChange} controls="modesty-shield-options" />
      <div className="settings-service-note" role="status"><Icon name="info" size={16} /><span><strong>{isMediaScreeningConfigured ? 'Detection endpoint configured' : 'AI detection is not integrated'}</strong><small>{isMediaScreeningConfigured ? 'Media is sent to the configured analysis backend when the shield and its coverage are enabled. Only completed, media-specific results can trigger blurring; pending or failed analysis is not a safety classification.' : 'The AI model or inference API and video scene-processing backend are missing. Your choices are saved, but this app cannot detect exposed hair or body parts, tight-clothing contours, nudity, or suggestive content without that integration. No detection results are simulated.'}</small></span></div>
      <div id="modesty-shield-options" className="modesty-shield-options" hidden={!enabled}>
        <SettingRadioCards title="Blur Behavior" name="modesty-blur-behavior" value={options.modestyBlurBehavior} options={[
          { value: 'always', title: 'Always Blur', description: 'Keep detected content blurred. No reveal button.' },
          { value: 'tap', title: 'Tap to Unblur', description: 'Reveal only the image or scene you choose.' },
        ]} onChange={value => setOption('modestyBlurBehavior', value)} />
        <details className="modesty-option-group settings-detection-coverage" open>
          <summary><span>Detection Coverage</span><Icon name="chevron" size={16} /></summary>
          <dl className="settings-detection-details">
            <div><dt>Exposed hair or body parts (excluding the face)</dt><dd>Exposed hair and non-face body areas. A face alone does not trigger protection.</dd></div>
            <div><dt>Visible body contours through tight clothing</dt><dd>Body outlines visible through fitted or tight clothing.</dd></div>
            <div><dt>Nudity</dt><dd>Detected nude content in supported media.</dd></div>
            <div><dt>Sexually suggestive content</dt><dd>Detected sexually suggestive imagery or scenes.</dd></div>
          </dl>
        </details>
        <fieldset className="modesty-option-group">
          <legend>Content Coverage</legend>
          <SettingToggle title="Profile Pictures" description="Blur detected exposed hair or non-face body parts in profile pictures. Faces alone stay visible." value={options.modestyCoverProfilePictures} onChange={value => setOption('modestyCoverProfilePictures', value)} />
          <div className="settings-media-coverage">
            <div className="modern-setting-row"><span><strong>Feed Images</strong><small>Choose how inappropriate content in feed images should be blurred.</small></span></div>
            <SettingRadioCards title="Feed image blur mode" hideTitle name="modesty-image-blur-mode" value={options.modestyImageBlurMode} options={[
              { value: 'regions', title: 'Detected Body Regions', description: 'Blur only detected inappropriate body regions. Keep the rest of the image visible.' },
              { value: 'whole', title: 'Entire Image', description: 'Blur the entire image when inappropriate content is detected.' },
            ]} onChange={value => setOption('modestyImageBlurMode', value)} />
          </div>
          <div className="settings-media-coverage">
            <div className="modern-setting-row"><span><strong>Videos</strong><small>Choose how inappropriate content in videos should be blurred.</small></span></div>
            <SettingRadioCards title="Video blur mode" hideTitle name="modesty-video-blur-mode" value={options.modestyVideoBlurMode} options={[
              { value: 'scenes', title: 'Detected Scenes', description: 'Blur only detected inappropriate scenes. Other scenes stay visible.' },
              { value: 'whole', title: 'Entire Video', description: 'Blur the entire video when inappropriate content is detected.' },
            ]} onChange={value => setOption('modestyVideoBlurMode', value)} />
          </div>
          <SettingToggle title="Media previews" description="Apply protection to flagged thumbnails and creation previews." value={options.modestyCoverPreviews} onChange={value => setOption('modestyCoverPreviews', value)} />
          <p className="modesty-option-note">Profile-picture, body-region, and whole-video blurring are saved preferences awaiting screening and rendering support. Existing whole-image and detected-scene protection is unchanged.</p>
        </fieldset>
        <SettingRadioCards title="Sensitivity" name="modesty-sensitivity" value={options.modestySensitivity} options={[
          { value: 'low', title: 'Low', description: 'Only stronger detection signals.' },
          { value: 'balanced', title: 'Balanced', description: 'A balance of coverage and precision.' },
          { value: 'high', title: 'High', description: 'Include weaker signals; more content may be flagged.' },
        ]} onChange={value => setOption('modestySensitivity', value)} />
        <p className="modesty-option-note">Detection can miss content or flag it incorrectly. Sensitivity is a preference, not a guarantee.</p>
      </div>
      {!enabled && <p className="modesty-option-note">Modesty Shield is off. Your advanced preferences are saved for when you turn it back on.</p>}
  </section>
}

function SettingsTextList({ title, description, values, placeholder, onChange }: { title: string; description: string; values: string[]; placeholder: string; onChange: (values: string[]) => void }) {
  const [entry, setEntry] = useState('')
  const add = () => {
    const value = entry.trim()
    if (!value || values.some(item => item.toLowerCase() === value.toLowerCase())) return
    onChange([...values, value])
    setEntry('')
  }
  return <div className="settings-list-editor"><span><strong>{title}</strong><small>{description}</small></span><div><NmInput value={entry} onChange={event => setEntry(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add() } }} placeholder={placeholder} /><button onClick={add} disabled={!entry.trim()}>Add</button></div>{values.length ? <div className="preference-chip-list">{values.map(value => <button onClick={() => onChange(values.filter(item => item !== value))} key={value}>{value}<Icon name="close" size={12} /></button>)}</div> : <small className="settings-empty-inline">Nothing added.</small>}</div>
}

function SettingsConfirm({ title, description, confirmLabel, destructive = false, onCancel, onConfirm }: { title: string; description: string; confirmLabel: string; destructive?: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <div className="modal-backdrop settings-confirm-backdrop" onMouseDown={event => event.target === event.currentTarget && onCancel()}><section className="settings-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="settings-confirm-title"><span><Icon name={destructive ? 'ban' : 'refresh'} size={20} /></span><h2 id="settings-confirm-title">{title}</h2><p>{description}</p><div><button autoFocus onClick={onCancel}>Cancel</button><button className={destructive ? 'destructive' : ''} onClick={onConfirm}>{confirmLabel}</button></div></section></div>
}

function AccountStatusDialog({ value, onCancel, onSave }: { value: string; onCancel: () => void; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  const deactivating = draft === 'Deactivated'
  return <div className="modal-backdrop settings-confirm-backdrop" onMouseDown={event => event.target === event.currentTarget && onCancel()}><section className="settings-confirm-dialog account-status-dialog" role="dialog" aria-modal="true" aria-labelledby="account-status-title" aria-describedby="account-status-description"><span><Icon name={deactivating ? 'ban' : 'shield'} size={20} /></span><h2 id="account-status-title">Change account status</h2><p id="account-status-description">Choose whether this account is active.</p><div className="account-status-options">
    {[
      ['Active', 'Keep sign-in and account access available.'],
      ['Deactivated', 'Pause the account until it is reactivated.'],
    ].map(([option, description]) => <label className={draft === option ? 'selected' : ''} key={option}><input type="radio" name="account-status" checked={draft === option} onChange={() => setDraft(option)} /><span><strong>{option}</strong><small>{description}</small></span></label>)}
  </div>{deactivating && <p className="account-status-warning"><strong>Confirm deactivation.</strong> Profile types and content are not deleted.</p>}<div className="account-status-actions"><button autoFocus onClick={onCancel}>Cancel</button><button className={deactivating ? 'destructive' : ''} onClick={() => onSave(draft)}>Save status</button></div></section></div>
}

function currentSessionEmail() {
  try {
    const session = JSON.parse(window.localStorage.getItem('nmellow:demo-session') || '{}') as { user?: { email?: string } }
    return session.user?.email || 'Email unavailable'
  } catch {
    return 'Email unavailable'
  }
}

function SettingsCategoryContent({ section, preferences, onPreferencesChange, theme, onThemeChange, profiles, selectedProfileId, onProfilesChange, onSwitchProfile, onEditProfile, feedPage, hiddenPeople, onHiddenPeopleChange }: {
  section: string
  preferences: SettingsPreferences
  onPreferencesChange: (preferences: SettingsPreferences) => void
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
  profiles: UserProfile[]
  selectedProfileId: string
  onProfilesChange: (profiles: UserProfile[]) => void
  onSwitchProfile: (id: string) => void
  onEditProfile: () => void
  feedPage: ReactNode
  hiddenPeople: string[]
  onHiddenPeopleChange: (people: string[]) => void
}) {
  const [status, setStatus] = useState('')
  const [confirm, setConfirm] = useState<null | { title: string; description: string; label: string; destructive?: boolean; action: () => void }>(null)
  const [accountStatusOpen, setAccountStatusOpen] = useState(false)
  const setPreference = (key: string, value: boolean | string | string[]) => onPreferencesChange({ ...preferences, [key]: value })
  const bool = (key: string) => Boolean(preferences[key])
  const text = (key: string) => String(preferences[key] ?? '')
  const list = (key: string) => Array.isArray(preferences[key]) ? preferences[key] as string[] : []
  const page = (description: string, children: ReactNode) => <><PageTitle eyebrow="SETTINGS" title={section} description={description} />{status && <div className="management-status" role="status">{status}</div>}{children}<div className="saved-indicator">Toggle and menu changes save automatically</div>{confirm && <SettingsConfirm title={confirm.title} description={confirm.description} confirmLabel={confirm.label} destructive={confirm.destructive} onCancel={() => setConfirm(null)} onConfirm={() => { confirm.action(); setConfirm(null) }} />}</>
  if (section === 'Account & Profile') return <div className="account-profile-settings">{page('Manage profiles and account access.', <>
    <ProfileManagement profiles={profiles} selectedProfileId={selectedProfileId} onProfilesChange={onProfilesChange} onSwitchProfile={onSwitchProfile} onEditProfile={onEditProfile} embedded />
    <SettingsGroup title="Account status"><div className="settings-status-grid"><span><small>Account</small><strong>{text('accountStatus') || 'Active'}</strong></span><span><small>Email</small><strong>{currentSessionEmail() === 'Email unavailable' ? 'Unavailable' : 'Signed in'}</strong></span><span><small>Identity</small><strong>{profiles.find(profile => profile.id === selectedProfileId)?.identityStatus.replace('_', ' ')}</strong></span><span><small>Restrictions</small><strong>None</strong></span></div><button className="settings-status-action" onClick={() => setAccountStatusOpen(true)}>Change status</button></SettingsGroup>
    <SettingsGroup title="Account lifecycle"><div className="settings-danger-actions"><button onClick={() => setConfirm({ title: 'Deactivate account?', description: 'Deactivation requires confirmation. Profiles and content are not deleted.', label: 'Deactivate', destructive: true, action: () => { setPreference('accountStatus', 'Deactivated'); setStatus('Account status changed to Deactivated.') } })}>Deactivate account</button></div><div className="account-deletion-row"><p><strong>Profile deletion is separate from account deletion.</strong> Your Personal profile cannot be deleted here. Account deletion remains under Account settings.</p><button onClick={() => setConfirm({ title: 'Permanently delete account?', description: 'Permanent deletion requires identity confirmation and the account service. No data will be deleted in this preview.', label: 'Request deletion', destructive: true, action: () => setStatus('Account service unavailable. No account data was deleted.') })}>Permanently delete account</button></div></SettingsGroup>
    {accountStatusOpen && <AccountStatusDialog value={text('accountStatus') || 'Active'} onCancel={() => setAccountStatusOpen(false)} onSave={value => { setPreference('accountStatus', value); setAccountStatusOpen(false); setStatus(`Account status changed to ${value}.`) }} />}
  </>)}</div>
  if (section === 'Security & Verification') return page('Protect account access, recovery methods, verification, alerts, and active sessions.', <SecurityVerificationPanel />)
  if (section === 'Privacy & Audience') return page('Control visibility, discoverability, interactions, and shared safety preferences.', <>
    <SettingsGroup title="Visibility & audience"><SettingSelect title="Profile visibility" description="Choose who can view your profile." value={text('profileVisibility')} options={['Public', 'Connections', 'Private']} onChange={value => setPreference('profileVisibility', value)} /><SettingSelect title="Personal information" description="Control visibility of optional personal details." value={text('personalInfoVisibility')} options={['Only me', 'Connections', 'Public']} onChange={value => setPreference('personalInfoVisibility', value)} /><SettingSelect title="Followers & connections" description="Choose who can view your network." value={text('followersVisibility')} options={['Only me', 'Connections', 'Public']} onChange={value => setPreference('followersVisibility', value)} /><SettingSelect title="Default post audience" description="Shared with Content & Interaction." value={text('defaultAudience')} options={['Public', 'Connections', 'Only me']} onChange={value => setPreference('defaultAudience', value)} /></SettingsGroup>
    <SettingsGroup title="Mentions, tags & connections"><SettingSelect title="Who can mention you" description="Applies to supported posts and comments." value={text('mentionAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('mentionAudience', value)} /><SettingSelect title="Who can tag you" description="Control profile tags." value={text('tagAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('tagAudience', value)} /><SettingSelect title="Who can follow you" description="Control new followers." value={text('followAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('followAudience', value)} /><SettingSelect title="Who can connect with you" description="Control connection requests." value={text('connectAudience')} options={['Everyone', 'People you follow', 'No one']} onChange={value => setPreference('connectAudience', value)} /><SettingSelect title="Who can interact with you" description="Default access for supported profile interactions." value={text('interactionAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('interactionAudience', value)} /><SettingToggle title="Review tags before showing them" description="Require approval before supported tags appear on your profile." value={bool('tagReview')} onChange={value => setPreference('tagReview', value)} /></SettingsGroup>
    <SettingsGroup title="Discoverability"><SettingToggle title="Find me by email" description="Allow matching by your verified email." value={bool('discoverByEmail')} onChange={value => setPreference('discoverByEmail', value)} /><SettingToggle title="Find me by phone" description="Allow matching by your verified phone." value={bool('discoverByPhone')} onChange={value => setPreference('discoverByPhone', value)} /><SettingToggle title="Search engine visibility" description="Allow public profiles to be indexed." value={bool('searchEngineDiscovery')} onChange={value => setPreference('searchEngineDiscovery', value)} /></SettingsGroup>
    <SettingsGroup title="Activity privacy"><SettingToggle title="Active status" description="Shared with Messages & Connections." value={bool('activeStatus')} onChange={value => setPreference('activeStatus', value)} /><SettingToggle title="Read receipts" description="Shared with Messages & Connections." value={bool('readReceipts')} onChange={value => setPreference('readReceipts', value)} /><SettingToggle title="Activity visibility" description="Let connections see supported recent activity." value={bool('activityVisibility')} onChange={value => setPreference('activityVisibility', value)} /></SettingsGroup>
    <SettingsGroup title="Blocked, restricted & muted accounts"><div className="preference-management-group"><strong>Blocked or hidden accounts</strong>{hiddenPeople.length ? <div className="preference-chip-list">{hiddenPeople.map(name => <button onClick={() => onHiddenPeopleChange(hiddenPeople.filter(item => item !== name))} key={name}>{name}<Icon name="close" size={12} /></button>)}</div> : <small>No blocked or hidden accounts.</small>}</div><ServiceUnavailable title="Restricted and muted account lists" description="Account relationship lists require the relationship service." /></SettingsGroup>
  </>)
  if (section === 'Feed & Recommendations') return <>{feedPage}</>
  if (section === 'Content & Interaction') return page('Set defaults for publishing, interaction, sharing, and content management.', <>
    <SettingsGroup title="Posting & interaction defaults"><SettingSelect title="Default posting audience" description="Shared with Privacy & Audience." value={text('defaultAudience')} options={['Public', 'Connections', 'Only me']} onChange={value => setPreference('defaultAudience', value)} /><SettingSelect title="Who can comment" description="Default comment permission for supported posts." value={text('commentAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('commentAudience', value)} /><SettingSelect title="Who can react" description="Default reaction permission." value={text('reactionAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('reactionAudience', value)} /><SettingSelect title="Who can share" description="Default sharing permission." value={text('shareAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('shareAudience', value)} /><SettingSelect title="Who can reshare" description="Default resharing permission." value={text('reshareAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('reshareAudience', value)} /><SettingSelect title="Who can mention you" description="Shared with Privacy & Audience." value={text('mentionAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('mentionAudience', value)} /><SettingSelect title="Who can tag you" description="Shared with Privacy & Audience." value={text('tagAudience')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('tagAudience', value)} /><SettingToggle title="Allow content sharing" description="Allow supported posts to be shared when audience rules permit." value={bool('allowContentSharing')} onChange={value => setPreference('allowContentSharing', value)} /><SettingSelect title="Reaction visibility" description="Choose who can see reaction counts where supported." value={text('reactionVisibility')} options={['Everyone', 'Connections', 'Only me']} onChange={value => setPreference('reactionVisibility', value)} /></SettingsGroup>
    <SettingsGroup title="Words & sensitive content"><SettingsTextList title="Hidden words and phrases" description="Hide supported content containing exact saved terms." values={list('hiddenWords')} placeholder="Add a word or phrase" onChange={values => setPreference('hiddenWords', values)} /><SettingSelect title="Sensitive content" description="Controls supported sensitive-content presentation." value={text('sensitiveContent')} options={['Show', 'Blur', 'Hide']} onChange={value => setPreference('sensitiveContent', value)} /></SettingsGroup>
    <SettingsGroup title="Your content"><div className="settings-link-list"><button onClick={() => setStatus('Draft management is not connected. No drafts were changed.')}>Drafts <small>Service unavailable</small></button><button onClick={() => setStatus('Saved content remains available from the Saved page.')}>Saved content <small>Open from main navigation</small></button><button onClick={() => setStatus('Archive storage is not connected.')}>Archived posts <small>No archive service</small></button><button onClick={() => setStatus('Deleted-content recovery is not connected.')}>Deleted-content recovery <small>No recovery service</small></button></div></SettingsGroup>
  </>)
  if (section === 'Notifications') return page('Choose channels, notification types, frequency, quiet hours, and pauses.', <>
    <SettingsGroup title="Channels"><SettingToggle title="Push notifications" description="Use device push when a provider is connected." value={bool('pushNotifications')} onChange={value => setPreference('pushNotifications', value)} /><SettingToggle title="In-app notifications" description="Show notifications inside nmellow." value={bool('inAppNotifications')} onChange={value => setPreference('inAppNotifications', value)} /><SettingToggle title="Email notifications" description="Send eligible notifications by email." value={bool('emailNotifications')} onChange={value => setPreference('emailNotifications', value)} /></SettingsGroup>
    <SettingsGroup title="What you receive"><div className="settings-toggle-grid">{[['notifyReactions','Likes & reactions'],['notifyComments','Comments & replies'],['notifyMentions','Mentions & tags'],['notifyConnections','Follows & connections'],['notifyShares','Shares'],['notifyMessages','Messages'],['notifyMessageRequests','Message requests'],['notifyRecommendations','Recommendations'],['notifySuggestedPeople','Suggested people'],['notifyTrending','Trending topics'],['notifySecurity','Security alerts'],['notifyAccount','Account status'],['notifyProduct','Product updates']].map(([key, label]) => <SettingToggle key={key} title={label} description={`Receive ${label.toLowerCase()} notifications.`} value={bool(key)} onChange={value => setPreference(key, value)} />)}</div></SettingsGroup>
    <SettingsGroup title="Delivery schedule"><SettingSelect title="Frequency" description="Choose how quickly notifications are grouped." value={text('notificationFrequency')} options={['Real time', 'Hourly', 'Daily']} onChange={value => setPreference('notificationFrequency', value)} /><SettingSelect title="Digest" description="Email digest schedule when email notifications are enabled." value={text('digestFrequency')} options={['Off', 'Daily', 'Weekly']} onChange={value => setPreference('digestFrequency', value)} /><div className="settings-form-grid compact"><label><span>Quiet hours start</span><input type="time" value={text('quietHoursStart')} onChange={event => setPreference('quietHoursStart', event.target.value)} /></label><label><span>Quiet hours end</span><input type="time" value={text('quietHoursEnd')} onChange={event => setPreference('quietHoursEnd', event.target.value)} /></label></div><SettingToggle title="Pause notifications" description="Pause optional notifications until you turn them back on." value={bool('notificationsPaused')} onChange={value => setPreference('notificationsPaused', value)} /></SettingsGroup>
  </>)
  if (section === 'Messages & Connections') return page('Control messaging access, requests, connection permissions, and shared presence.', <>
    <SettingsGroup title="Messaging access"><SettingSelect title="Who can message you" description="Direct-message eligibility." value={text('whoCanMessage')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('whoCanMessage', value)} /><SettingSelect title="Who can send message requests" description="Eligibility for the request inbox." value={text('whoCanSendMessageRequests')} options={['Everyone', 'People you follow', 'No one']} onChange={value => setPreference('whoCanSendMessageRequests', value)} /><SettingSelect title="Message request filtering" description="Control how unknown senders are handled." value={text('messageRequestFiltering')} options={['Standard', 'Filtered', 'Strict']} onChange={value => setPreference('messageRequestFiltering', value)} /><SettingToggle title="Spam protection" description="Filter likely spam when supported." value={bool('spamProtection')} onChange={value => setPreference('spamProtection', value)} /><SettingSelect title="Group chat invitations" description="Choose who can add you to groups." value={text('groupInvites')} options={['Everyone', 'Connections', 'No one']} onChange={value => setPreference('groupInvites', value)} /><SettingToggle title="Unwanted-message filtering" description="Move likely unwanted requests out of the main inbox." value={bool('unwantedMessageFiltering')} onChange={value => setPreference('unwantedMessageFiltering', value)} /></SettingsGroup>
    <SettingsGroup title="Presence & contacts"><SettingToggle title="Read receipts" description="Shared with Privacy & Audience." value={bool('readReceipts')} onChange={value => setPreference('readReceipts', value)} /><SettingToggle title="Active status" description="Shared with Privacy & Audience." value={bool('activeStatus')} onChange={value => setPreference('activeStatus', value)} /><SettingToggle title="Contact syncing" description="Allow contact matching on this device. No contacts are uploaded in this preview." value={bool('contactSync')} onChange={value => setPreference('contactSync', value)} /><SettingSelect title="Follow and connection requests" description="Choose who can send requests." value={text('connectionRequests')} options={['Everyone', 'People you follow', 'No one']} onChange={value => setPreference('connectionRequests', value)} /></SettingsGroup>
    <SettingsGroup title="Blocked senders"><div className="preference-management-group">{hiddenPeople.length ? <div className="preference-chip-list">{hiddenPeople.map(name => <button onClick={() => onHiddenPeopleChange(hiddenPeople.filter(item => item !== name))} key={name}>{name}<Icon name="close" size={12} /></button>)}</div> : <small>No blocked senders.</small>}</div></SettingsGroup>
  </>)
  if (section === 'Ads & Personalization') return page('Keep advertising controls separate from organic feed preferences.', <>
    <SettingsGroup title="Ad personalization"><SettingToggle title="Personalized ads" description="Use saved ad preferences when advertising services are connected." value={bool('adPersonalization')} onChange={value => setPreference('adPersonalization', value)} /><SettingToggle title="Activity-based personalization" description="Allow eligible activity to influence ads, not organic feed ranking." value={bool('activityBasedAds')} onChange={value => setPreference('activityBasedAds', value)} /><SettingToggle title="Sensitive ad-topic restrictions" description="Restrict supported sensitive advertising topics." value={bool('sensitiveAdRestrictions')} onChange={value => setPreference('sensitiveAdRestrictions', value)} /><SettingToggle title="Advertiser interaction activity" description="Allow saved advertiser interactions to inform advertising." value={bool('advertiserActivity')} onChange={value => setPreference('advertiserActivity', value)} /></SettingsGroup>
    <SettingsGroup title="Ad topics & transparency"><SettingsTextList title="Ad topics and interests" description="Save topics you prefer advertising systems to consider." values={list('adTopics')} placeholder="Add an ad topic" onChange={values => setPreference('adTopics', values)} /><ServiceUnavailable title="Ad interaction history" description="No advertising history service is connected." /><ServiceUnavailable title="Advertiser preferences & explanations" description="Ad transparency details appear when an ad-delivery service is connected." /></SettingsGroup>
  </>)
  if (section === 'Appearance & Accessibility') return page('Adjust theme, language, readability, motion, and media behavior.', <>
    <SettingsGroup title="Appearance"><div className="radio-options theme-options">{(['light','dark','system'] as ThemePreference[]).map(value => <label className={theme === value ? 'selected' : ''} key={value}><input type="radio" checked={theme === value} onChange={() => onThemeChange(value)} /><span><strong>{value[0].toUpperCase() + value.slice(1)}</strong><small>{value === 'system' ? 'Match this device.' : `Use ${value} appearance.`}</small></span></label>)}</div><SettingSelect title="Language" description="Interface language preference." value={text('language')} options={['English', 'Bangla', 'Arabic', 'Spanish', 'French']} onChange={value => setPreference('language', value)} /><SettingSelect title="Text size" description="Scale interface text for readability." value={text('textSize')} options={['Small', 'Default', 'Large']} onChange={value => setPreference('textSize', value)} /></SettingsGroup>
    <SettingsGroup title="Accessibility"><SettingToggle title="Reduced motion" description="Reduce non-essential interface animation." value={bool('reducedMotion')} onChange={value => setPreference('reducedMotion', value)} /><SettingToggle title="High contrast" description="Increase border and text contrast." value={bool('highContrast')} onChange={value => setPreference('highContrast', value)} /><SettingToggle title="Readability mode" description="Increase comfortable line height and spacing." value={bool('readabilityMode')} onChange={value => setPreference('readabilityMode', value)} /><SettingSelect title="Media autoplay" description="Choose when supported media starts automatically." value={text('mediaAutoplay')} options={['Always', 'Wi-Fi only', 'Never']} onChange={value => setPreference('mediaAutoplay', value)} /><SettingToggle title="Data-saving media" description="Prefer lower-bandwidth media where available." value={bool('dataSaver')} onChange={value => setPreference('dataSaver', value)} /></SettingsGroup>
  </>)
  if (section === 'Subscription & Billing') return page('nmellow Pro is optional and separate from Personal, Creator, and Business profile types.', <>
    <section className="setting-card pro-overview"><span><Icon name="sparkle" size={21} /></span><div><small>NMELLOW PRO</small><h2>More tools, same profile.</h2><p>Planned benefits include expanded creation tools, advanced organization, and priority support. Available bonuses will be shown only when supplied by the subscription service.</p></div><button disabled title="Subscription service is not connected">Upgrade unavailable</button></section>
    <SettingsGroup title="Plan & subscription"><div className="settings-status-grid"><span><small>Current plan</small><strong>Free</strong></span><span><small>Status</small><strong>No subscription</strong></span><span><small>Renewal</small><strong>Not applicable</strong></span><span><small>Billing cycle</small><strong>Not applicable</strong></span></div><ServiceUnavailable title="Manage, change, or cancel Pro" description="Subscription management is not connected. Cancelling Pro would never change profile type or content." /></SettingsGroup>
    <SettingsGroup title="Payment methods"><div className="settings-empty-state"><Icon name="creditCard" size={22} /><strong>No saved payment methods</strong><small>Payment methods can be added when billing is connected.</small></div><button className="settings-secondary-action" disabled>Add payment method</button></SettingsGroup>
    <SettingsGroup title="Billing history & transactions"><div className="settings-empty-state"><Icon name="file" size={22} /><strong>No transactions</strong><small>Invoices, receipts, payment failures, and refund status will appear here when real billing activity exists.</small></div></SettingsGroup>
    <SettingsGroup title="Offers & billing support"><div className="feed-preset-create"><NmInput placeholder="Promo code" aria-label="Promo code" /><button disabled title="Billing service is not connected">Apply</button></div><ServiceUnavailable title="Billing support" description="Billing support and cancellation/refund policy links require the subscription provider." /></SettingsGroup>
  </>)
  if (section === 'Your Data & Permissions') return page('Export your locally available data and manage connected permissions.', <>
    <SettingsGroup title="Download your data"><div className="modern-setting-row"><span><strong>Local data export</strong><small>Download nmellow data currently stored in this browser. Server-side data is not available here.</small></span><button onClick={() => { const data = Object.fromEntries(Object.keys(window.localStorage).filter(key => key.startsWith('nmellow:')).map(key => [key, window.localStorage.getItem(key)])); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const link = document.createElement('a'); link.href = url; link.download = 'nmellow-local-data.json'; link.click(); URL.revokeObjectURL(url); setStatus('Local data export downloaded.') }}>Download JSON</button></div><ServiceUnavailable title="Server export status" description="A complete account export requires the data service." /></SettingsGroup>
    <SettingsGroup title="History & retention"><ServiceUnavailable title="Activity and search history" description="No history service is connected, so no remote history is shown." /><div className="modern-setting-row"><span><strong>Clear local interaction history</strong><small>Remove locally stored reaction, vote, and search-history entries only.</small></span><button onClick={() => setConfirm({ title: 'Clear local history?', description: 'This removes selected interaction history from this browser. Account and profile data remain.', label: 'Clear history', destructive: true, action: () => { Object.keys(window.localStorage).filter(key => /reaction|vote|search-history/.test(key)).forEach(key => window.localStorage.removeItem(key)); setStatus('Selected local history was cleared.') } })}>Clear</button></div><div className="settings-service-note"><Icon name="info" size={16} /><span><strong>Data retention</strong><small>Remote retention schedules are unavailable until the data service is connected.</small></span></div></SettingsGroup>
    <SettingsGroup title="Apps & permissions"><div className="settings-empty-state"><Icon name="link" size={21} /><strong>No connected apps</strong><small>Connected services and revoke controls will appear here.</small></div><SettingToggle title="Contact permission" description="Shared with Messages & Connections." value={bool('contactSync')} onChange={value => setPreference('contactSync', value)} /><SettingToggle title="Location permission" description="Allow optional location-aware features on this device." value={bool('locationPermission')} onChange={value => setPreference('locationPermission', value)} /><SettingToggle title="Data-use personalization" description="Allow non-ad product personalization. Ad controls remain separate." value={bool('dataPersonalization')} onChange={value => setPreference('dataPersonalization', value)} /></SettingsGroup>
    <SettingsGroup title="Account lifecycle"><div className="settings-danger-actions"><button onClick={() => setStatus('Account service unavailable. Your account was not deactivated.')}>Deactivate account</button><button onClick={() => setConfirm({ title: 'Permanently delete account?', description: 'Deletion requires the account service and identity confirmation. No data will be deleted here.', label: 'Request deletion', destructive: true, action: () => setStatus('Account service unavailable. No data was deleted.') })}>Permanently delete account</button></div></SettingsGroup>
  </>)
  if (section === 'Wellbeing & Usage') return page('Optional, user-controlled tools for healthier usage patterns.', <>
    <SettingsGroup title="Usage insights"><div className="settings-empty-state"><Icon name="chart" size={22} /><strong>Screen-time summary unavailable</strong><small>This app does not collect or invent usage analytics. Insights require a real usage service.</small></div></SettingsGroup>
    <SettingsGroup title="Reminders & limits"><SettingSelect title="Daily usage reminder" description="Choose an optional reminder threshold." value={text('dailyUsageLimit')} options={['Off', '30 minutes', '1 hour', '2 hours']} onChange={value => setPreference('dailyUsageLimit', value)} /><SettingToggle title="Break reminders" description="Show optional reminders during longer sessions." value={bool('breakReminders')} onChange={value => setPreference('breakReminders', value)} /><SettingToggle title="Feed-session reminders" description="Remind you when a feed session has continued for a while." value={bool('feedSessionReminders')} onChange={value => setPreference('feedSessionReminders', value)} /><SettingToggle title="Pause notifications" description="Shared with Notifications." value={bool('notificationsPaused')} onChange={value => setPreference('notificationsPaused', value)} /><div className="settings-form-grid compact"><label><span>Quiet hours start</span><input type="time" value={text('quietHoursStart')} onChange={event => setPreference('quietHoursStart', event.target.value)} /></label><label><span>Quiet hours end</span><input type="time" value={text('quietHoursEnd')} onChange={event => setPreference('quietHoursEnd', event.target.value)} /></label></div></SettingsGroup>
  </>)
  return page('Find support, safety information, policies, reports, and product details.', <>
    <SettingsGroup title="Help & support"><div className="settings-link-list"><button onClick={() => setStatus('Help Center is not connected in this preview.')}>Help Center <small>Unavailable</small></button><button onClick={() => setStatus('Support contact service is not connected.')}>Contact support <small>Unavailable</small></button><button onClick={() => setStatus('Problem reporting requires the support service.')}>Report a problem <small>Unavailable</small></button></div></SettingsGroup>
    <SettingsGroup title="Safety & reports"><div className="settings-empty-state"><Icon name="flag" size={21} /><strong>No report history available</strong><small>Report history and status require the moderation service.</small></div><div className="settings-link-list"><button onClick={() => setStatus('Safety Center content is not bundled in this preview.')}>Safety Center</button><button onClick={() => setStatus('Community Guidelines are not bundled in this preview.')}>Community Guidelines</button><button onClick={() => setStatus('Copyright and IP reporting requires the legal service.')}>Copyright / IP reporting</button><button onClick={() => setStatus('No account restriction or appeal service is connected.')}>Restrictions, appeals & reviews</button></div></SettingsGroup>
    <SettingsGroup title="Legal"><div className="settings-link-list"><button onClick={() => setStatus('Terms of Service are not bundled in this preview.')}>Terms of Service</button><button onClick={() => setStatus('Privacy Policy is not bundled in this preview.')}>Privacy Policy</button><button onClick={() => setStatus('Cookie Policy is not applicable to this local preview.')}>Cookie Policy</button></div></SettingsGroup>
    <SettingsGroup title="About nmellow"><div className="settings-status-grid"><span><small>Product</small><strong>nmellow</strong></span><span><small>Version</small><strong>1.0.0</strong></span></div><ServiceUnavailable title="Open-source licenses" description="A generated license manifest is not included in this build." /></SettingsGroup>
  </>)
}

function SettingsPage({ theme, onThemeChange, profiles, selectedProfileId, onProfilesChange, onSwitchProfile, onEditProfile, feedMode, feedSorting, feedTopicPreferences, advancedFeedPreferences, hiddenPeople, settingsPreferences, modestyShield, onFeedModeChange, onFeedSortingChange, onFeedTopicPreferencesChange, onAdvancedFeedPreferencesChange, onHiddenPeopleChange, onSettingsPreferencesChange, onModestyShieldChange, initialSection = 'Account & Profile' }: {
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
  profiles: UserProfile[]
  selectedProfileId: string
  onProfilesChange: (profiles: UserProfile[]) => void
  onSwitchProfile: (id: string) => void
  onEditProfile: () => void
  feedMode: FeedMode
  feedSorting: FeedSort
  feedTopicPreferences: TopicPreferences
  advancedFeedPreferences: FeedAdvancedPreferences
  hiddenPeople: string[]
  settingsPreferences: SettingsPreferences
  modestyShield: boolean
  onFeedModeChange: (mode: FeedMode) => void
  onFeedSortingChange: (sorting: FeedSort) => void
  onFeedTopicPreferencesChange: (preferences: TopicPreferences) => void
  onAdvancedFeedPreferencesChange: (preferences: FeedAdvancedPreferences) => void
  onHiddenPeopleChange: (people: string[]) => void
  onSettingsPreferencesChange: (preferences: SettingsPreferences) => void
  onModestyShieldChange: (value: boolean) => void
  initialSection?: string
}) {
  const [section, setSection] = useState(initialSection)
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const visibleCategories = settingsCategories.filter(([name, keywords]) => !normalizedQuery || `${name} ${keywords}`.toLowerCase().includes(normalizedQuery))
  const feedPage = <FeedPreferencesPage mode={feedMode} sorting={feedSorting} topicPreferences={feedTopicPreferences} advanced={advancedFeedPreferences} hiddenPeople={hiddenPeople} modestyShield={modestyShield} settingsPreferences={settingsPreferences} onModeChange={onFeedModeChange} onSortingChange={onFeedSortingChange} onTopicPreferencesChange={onFeedTopicPreferencesChange} onAdvancedChange={onAdvancedFeedPreferencesChange} onHiddenPeopleChange={onHiddenPeopleChange} onModestyShieldChange={onModestyShieldChange} onSettingsPreferencesChange={onSettingsPreferencesChange} />
  return <section className="settings-layout settings-system">
    <aside><span>SETTINGS</span><h1>Your nmellow</h1><SearchBox className="settings-search" value={query} onChange={setQuery} label="Search settings" options={settingsCategories.map(([name, keywords]) => ({ id: name, label: name, keywords, onSelect: () => { setSection(name); setQuery('') } }))} /><nav aria-label="Settings categories">{visibleCategories.map(([item]) => <button className={section === item ? 'active' : ''} onClick={() => setSection(item)} key={item}>{item}<Icon name="chevron" size={13} /></button>)}</nav>{!visibleCategories.length && <p className="settings-nav-empty">No settings match “{query.trim()}”.</p>}</aside>
    <div className="settings-content"><SettingsCategoryContent section={section} preferences={settingsPreferences} onPreferencesChange={onSettingsPreferencesChange} theme={theme} onThemeChange={onThemeChange} profiles={profiles} selectedProfileId={selectedProfileId} onProfilesChange={onProfilesChange} onSwitchProfile={onSwitchProfile} onEditProfile={onEditProfile} feedPage={feedPage} hiddenPeople={hiddenPeople} onHiddenPeopleChange={onHiddenPeopleChange} /></div>
  </section>
}

type CreatorRange = '7 days' | '30 days' | '90 days'

const creatorAnalyticsByRange = {
  '7 days': {
    comparison: 'vs previous 7 days', followers: 486, reach: 18600, impressions: 24700, views: 12840, engagement: 8.7, reactions: 2164, discussions: 284, shares: 391, saves: 628,
    changes: [12.4, 9.8, 11.2, 7.6, .6, 10.3, 8.1, 14.5, 16.2], series: [38, 46, 43, 57, 62, 71, 84],
  },
  '30 days': {
    comparison: 'vs previous 30 days', followers: 1842, reach: 68400, impressions: 92100, views: 47600, engagement: 8.2, reactions: 7840, discussions: 1126, shares: 1384, saves: 2247,
    changes: [8.4, 12.1, 10.6, 9.3, 1.4, 11.8, 6.9, 13.2, 15.7], series: [29, 36, 42, 39, 51, 58, 64, 61, 72, 79, 88, 94],
  },
  '90 days': {
    comparison: 'vs previous 90 days', followers: 5294, reach: 192600, impressions: 268400, views: 139800, engagement: 7.9, reactions: 21840, discussions: 3428, shares: 3891, saves: 6714,
    changes: [24.8, 28.2, 31.6, 26.4, 1.1, 29.7, 21.5, 32.8, 36.1], series: [24, 31, 29, 38, 45, 49, 57, 54, 63, 71, 78, 91],
  },
} satisfies Record<CreatorRange, { comparison: string; followers: number; reach: number; impressions: number; views: number; engagement: number; reactions: number; discussions: number; shares: number; saves: number; changes: number[]; series: number[] }>

function compactMetric(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}m`
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 1 : 2)}k`
  return value.toLocaleString()
}

function CreatorDashboardPage({ profile, onSelect }: { profile: UserProfile; onSelect: (page: string) => void }) {
  const [range, setRange] = useState<CreatorRange>('30 days')
  const [managementTab, setManagementTab] = useState<'Published' | 'Drafts'>('Published')
  const [hiddenPosts, setHiddenPosts] = useState<string[]>([])
  const analytics = creatorAnalyticsByRange[range]
  const posts = getProfileDemoPosts(profile)
  const metrics = [
    ['Followers gained', compactMetric(analytics.followers)],
    ['Reach', compactMetric(analytics.reach)],
    ['Impressions', compactMetric(analytics.impressions)],
    ['Post views', compactMetric(analytics.views)],
    ['Engagement rate', `${analytics.engagement}%`],
    ['Reactions', compactMetric(analytics.reactions)],
    ['Discussions', compactMetric(analytics.discussions)],
    ['Shares', compactMetric(analytics.shares)],
    ['Saves', compactMetric(analytics.saves)],
  ]
  const exportMetrics = () => {
    const rows = [['Metric', 'Value', 'Change', 'Comparison'], ...metrics.map((metric, index) => [metric[0], metric[1], `${analytics.changes[index]}%`, analytics.comparison])]
    const url = URL.createObjectURL(new Blob([rows.map(row => row.join(',')).join('\n')], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `creator-analytics-${range.replace(' ', '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }
  return <section className="product-page creator-dashboard-page">
    <PageTitle eyebrow="CREATOR TOOLS" title="Creator Analytics" description={`Understand how ${profile.displayName}'s content and audience are growing.`} action={<div className="creator-page-actions"><button onClick={() => onSelect('Edit Profile')}>Edit profile</button><button className="nm-text-action primary-page-action" onClick={() => onSelect('Profile')}>View profile</button></div>} />
    <div className="creator-dashboard-toolbar"><div className="creator-date-filters" aria-label="Analytics date range">{(['7 days', '30 days', '90 days'] as CreatorRange[]).map(item => <button className={range === item ? 'active' : ''} aria-pressed={range === item} onClick={() => setRange(item)} key={item}>{item}</button>)}</div><button className="creator-export" onClick={exportMetrics}><Icon name="file" size={15} />Export</button></div>
    <div className="creator-data-note"><Icon name="info" size={16} /><span><strong>Sample analytics</strong><small>Illustrative account data is shown because an analytics service is not connected. Connected metrics should replace this sample at the same dashboard boundary when available.</small></span></div>
    <div className="creator-metric-grid">{metrics.map((metric, index) => <article key={metric[0]}><span>{metric[0]}</span><strong>{metric[1]}</strong><small className={analytics.changes[index] >= 0 ? 'positive' : 'negative'}>{analytics.changes[index] >= 0 ? '+' : ''}{analytics.changes[index]}% <b>{analytics.comparison}</b></small></article>)}</div>

    <div className="creator-analytics-grid">
      <section className="creator-analytics-card creator-growth-card"><header><div><span>AUDIENCE GROWTH</span><h2>Followers over time</h2></div><strong>{(profile.followerCount || 24860).toLocaleString()} total</strong></header><div className="creator-chart" aria-label={`Follower growth for the last ${range}`}>{analytics.series.map((value, index) => <i key={index} style={{ height: `${value}%` }} />)}</div><footer><span>Start of period</span><span>Today</span></footer></section>
      <section className="creator-analytics-card"><header><div><span>AUDIENCE INSIGHTS</span><h2>Who is engaging</h2></div></header><div className="creator-demographics"><div><span>25–34</span><i><b style={{ width: '62%' }} /></i><strong>62%</strong></div><div><span>35–44</span><i><b style={{ width: '23%' }} /></i><strong>23%</strong></div><div><span>18–24</span><i><b style={{ width: '10%' }} /></i><strong>10%</strong></div><div><span>45+</span><i><b style={{ width: '5%' }} /></i><strong>5%</strong></div></div><div className="creator-audience-meta"><span><small>Top location</small><strong>United States · 41%</strong></span><span><small>Returning audience</small><strong>68%</strong></span></div></section>
      <section className="creator-analytics-card"><header><div><span>CONTENT PERFORMANCE</span><h2>Performance by format</h2></div></header><div className="creator-format-list"><div><span><strong>Video</strong><small>Highest average reach</small></span><b>12.8k</b></div><div><span><strong>Photo</strong><small>Most saves per post</small></span><b>8.4k</b></div><div><span><strong>Text</strong><small>Most discussions per post</small></span><b>6.1k</b></div></div></section>
      <section className="creator-analytics-card creator-top-posts"><header><div><span>TOP CONTENT</span><h2>Top-performing posts</h2></div></header>{posts.slice(0, 3).map((post, index) => <article key={post.id}><span>0{index + 1}</span><div><strong>{post.imageTitle || post.searchText?.split(' ').slice(0, 7).join(' ')}</strong><small>{compactMetric(post.views || 0)} views · {post.stats[0].toLocaleString()} reactions · {post.stats[2].toLocaleString()} saves</small></div><button onClick={() => onSelect('Profile')}>View</button></article>)}</section>
    </div>

    <section className="creator-management-card"><header><div><span>POST MANAGEMENT</span><h2>Manage content</h2><p>Review published work and continue drafts from one place.</p></div><button onClick={() => onSelect('Home')}><Icon name="plus" size={15} />Create post</button></header><div className="creator-management-tabs">{(['Published', 'Drafts'] as const).map(tab => <button className={managementTab === tab ? 'active' : ''} onClick={() => setManagementTab(tab)} key={tab}>{tab}</button>)}</div>{managementTab === 'Published' ? <div className="creator-post-management-list">{posts.slice(0, 4).map(post => <article className={hiddenPosts.includes(post.id) ? 'hidden' : ''} key={post.id}><div><strong>{post.imageTitle || post.searchText?.split(' ').slice(0, 8).join(' ')}</strong><small>{post.time} · {compactMetric(post.views || 0)} views · {post.stats[1]} discussions</small></div><span>{hiddenPosts.includes(post.id) ? 'Hidden' : 'Published'}</span><button onClick={() => setHiddenPosts(current => current.includes(post.id) ? current.filter(id => id !== post.id) : [...current, post.id])}>{hiddenPosts.includes(post.id) ? 'Restore' : 'Hide'}</button></article>)}</div> : <div className="creator-management-empty"><Icon name="file" size={21} /><strong>No drafts right now</strong><span>Draft posts will appear here when you save unfinished work.</span><button onClick={() => onSelect('Home')}>Create a post</button></div>}</section>
  </section>
}

function DashboardPage({ type, onSelect }: { type: 'Business'; onSelect: (page: string) => void }) {
  const metrics = [['Followers', '2,418', '+5.2%'], ['Profile visits', '4,102', '+9.1%'], ['Post engagement', '6.8%', '+.8%'], ['Contact clicks', '184', '+14.3%']]
  const exportMetrics = () => {
    const rows = [['Metric', 'Value', 'Change'], ...metrics]
    const blob = new Blob([rows.map(row => row.join(',')).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${type.toLowerCase()}-dashboard.csv`
    link.click()
    URL.revokeObjectURL(url)
  }
  return <section className="product-page dashboard-page">
    <PageTitle eyebrow={`${type.toUpperCase()} TOOLS`} title={`${type} Dashboard`} description="A clear view of your presence, content, and customer interest." action={<button className="primary-page-action" onClick={() => onSelect('Profile')}>View public profile</button>} />
    <div className="metric-grid">{metrics.map(metric => <article key={metric[0]}><span>{metric[0]}</span><strong>{metric[1]}</strong><small>{metric[2]} this month</small></article>)}</div>
    <div className="dashboard-grid"><section className="analytics-card"><header><div><span>LAST 30 DAYS</span><h2>Reach over time</h2></div><button onClick={exportMetrics}>Export</button></header><div className="chart"><i style={{height:'35%'}} /><i style={{height:'48%'}} /><i style={{height:'41%'}} /><i style={{height:'62%'}} /><i style={{height:'55%'}} /><i style={{height:'73%'}} /><i style={{height:'86%'}} /><i style={{height:'78%'}} /><i style={{height:'94%'}} /></div><div className="chart-legend"><span>May 1</span><span>May 30</span></div></section>
      <section className="dashboard-list"><header><h2>Top-performing posts</h2><button className="nm-text-action" disabled title="A detailed analytics route is not included">See all</button></header><article><span>01</span><div><strong>What calm technology looks like in practice</strong><small>8.2k reach · 684 interactions</small></div></article><article><span>02</span><div><strong>Designing for enough</strong><small>5.7k reach · 492 interactions</small></div></article><article><span>03</span><div><strong>Notes from a slower product process</strong><small>4.1k reach · 316 interactions</small></div></article></section></div>
    <section className="future-panel"><div><span>FUTURE CAPABILITY</span><h2>Promotion tools</h2><p>Promoted posts, budget controls, and campaign reports are planned for a future release.</p></div><button disabled>Not yet available</button></section>
  </section>
}

function EmptyState({ icon, title, description, action, onAction }: { icon: IconName; title: string; description: string; action: string; onAction?: () => void }) {
  return <section className="empty-state"><span><Icon name={icon} size={23} /></span><h2>{title}</h2><p>{description}</p><button disabled={!onAction} title={!onAction ? 'This action requires a service that is not available' : undefined} onClick={onAction}>{action}</button></section>
}

function postMatchesTopics(post: PostData, selectedTopics: string[]) {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const canonicalTopics = (post.topicIds || []).map(id => topicNameById.get(id)).filter((value): value is string => !!value)
  const candidates = [post.category, ...canonicalTopics, ...(post.topicLabels || []), ...(post.tags || [])].filter((value): value is string => !!value).map(normalize)
  return selectedTopics.some(topic => {
    const normalizedTopic = normalize(topic)
    return candidates.some(candidate => candidate === normalizedTopic || (normalizedTopic.length > 2 && candidate.includes(normalizedTopic)))
  })
}

function postAgeMinutes(time: string) {
  if (time === 'now') return 0
  const amount = Number.parseInt(time, 10)
  if (!Number.isFinite(amount)) return Number.MAX_SAFE_INTEGER
  if (time.endsWith('m')) return amount
  if (time.endsWith('h')) return amount * 60
  if (time.endsWith('d')) return amount * 60 * 24
  if (time.endsWith('w')) return amount * 60 * 24 * 7
  return amount
}

function sortFeedPosts(items: PostData[], sorting: FeedSort, selectedTopics: string[], connections: string[], followedPeople: string[], advanced: FeedAdvancedPreferences) {
  const score = (post: PostData) => {
    const engagement = post.stats[0] + post.stats[1] * 3 + post.stats[2] * 2
    if (sorting === 'Latest') return -postAgeMinutes(post.time)
    if (sorting === 'Popular') return engagement
    if (sorting === 'Trending') return post.trendScore ?? engagement / Math.max(2, postAgeMinutes(post.time) / 60 + 2)
    if (sorting === 'Most Discussed') return post.stats[1]
    if (sorting === 'Most Liked') return post.likes ?? post.stats[0]
    if (sorting === 'Most Viewed') return post.views || 0
    if (!advanced.recommendedContent) return -postAgeMinutes(post.time)
    const relevanceMultiplier = advanced.contentRelevance === 'Focused' ? 1.35 : advanced.contentRelevance === 'Broad' ? .65 : 1
    return (advanced.personalization && advanced.useTopicSignals && advanced.similarContent && postMatchesTopics(post, selectedTopics) ? 500 * relevanceMultiplier : 0)
      + (advanced.personalization && advanced.prioritizeConnections && connections.includes(post.name) ? 260 : 0)
      + (advanced.personalization && advanced.prioritizeFollowed && followedPeople.includes(post.name) ? 220 : 0)
      + (post.verified ? 35 : 0)
      + (advanced.personalization && advanced.useEngagementSignals ? Math.min(engagement, 180) : 0)
      + 90 / Math.max(1, postAgeMinutes(post.time) / 60 + 1)
  }
  return [...items].sort((a, b) => score(b) - score(a))
}

function MobileNav({ active, onSelect }: { active: string; onSelect: (item: string) => void }) {
  return <nav className="mobile-nav">{headerNav.map(item => <button className={active === item.label ? 'active' : ''} key={item.label} onClick={() => onSelect(item.label)}><HeaderNavGlyph item={item} selected={active === item.label} /><span>{item.label}</span></button>)}</nav>
}

function PlatformApp({ onSignOut, theme, onThemeChange, pagesEntry, initialPages, initialPage, initialSlug, communitiesEntry, initialCommunities, initialCommunity, initialCommunitySlug, guest = false, onSignIn }: PagesEntryProps & { guest?: boolean; onSignIn?: () => void; onSignOut: () => Promise<void>; theme: ThemePreference; onThemeChange: (theme: ThemePreference) => void }) {
  const [active, setActiveView] = useState(pagesEntry ? 'Pages' : communitiesEntry ? 'Communities' : 'Home')
  const [notifications, setNotifications] = useState(initialNotifications)
  const [followedBack, setFollowedBack] = useState(false)
  const readNotifications = (id?: string) => setNotifications(items => markNotificationsRead(items, id))
  const [pagesVisit, setPagesVisit] = useState(0)
  const [communitiesVisit, setCommunitiesVisit] = useState(0)
  useEffect(() => {
    // Every destination starts in Home's shared frame, even after a long page.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [active])
  const [profileEditDirty, setProfileEditDirty] = useState(false)
  const [pendingProfileNavigation, setPendingProfileNavigation] = useState<string | null>(null)
  const commitNavigation = (page: string) => {
    if (page === 'Pages') {
      setPagesVisit(value => value + 1)
    }
    if (page === 'Communities' && (active !== 'Communities' || /^\/communities\/[^/]+$/.test(window.location.pathname))) {
      setCommunitiesVisit(value => value + 1)
    }
    updateAppUrl(pageUrl(page))
    setActiveView(page)
    if (guest && page !== 'Pages' && page !== 'Communities') onSignIn?.()
  }
  const navigate = (page: string) => {
    if (active === 'Edit Profile' && profileEditDirty && page !== active) setPendingProfileNavigation(page)
    else commitNavigation(page)
  }
  // The original content views remain local state; header navigation shares '/'.
  const setActive = commitNavigation
  const [discoverDestination, setDiscoverDestination] = useState<{ filter: DiscoverFilter; query: string }>({ filter: 'Recommended', query: '' })
  const [peopleDestination, setPeopleDestination] = useState<PeopleTab>('Connected')
  const [peopleSearch, setPeopleSearch] = useState('')
  const [communitySearch, setCommunitySearch] = useState('')
  const [profiles, setProfiles] = useState<UserProfile[]>(() => loadProfiles())
  const [selectedProfileId, setSelectedProfileId] = useState(() => loadSelectedProfileId())
  const [controlsOpen, setControlsOpen] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [feedPosts, setFeedPosts] = useState(demoPosts)
  const [followedPeople, setFollowedPeople] = useState<string[]>(['Priya Nair'])
  const [connections, setConnections] = useState<string[]>(['Maya Chen', 'Jonas Lind'])
  const [followers] = useState<string[]>(['Priya Nair'])
  const [peopleRequests, setPeopleRequests] = useState<string[]>(['Sarah Khan', 'Daniel Lee', 'Mina Okafor'])
  const [pendingConnections, setPendingConnections] = useState<string[]>([])
  const [modestyShield, setModestyShield] = useState(() => window.localStorage.getItem('nmellow:modesty-shield') !== 'off')
  const [settingsPreferences, setSettingsPreferences] = useState<SettingsPreferences>(() => {
    try {
      return normalizeSettingsPreferences(JSON.parse(window.localStorage.getItem('nmellow:settings-preferences') || 'null'))
    } catch {
      return defaultSettingsPreferences()
    }
  })
  const [hiddenPeople, setHiddenPeople] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem('nmellow:hidden-people') || '[]')
      return Array.isArray(stored) ? stored.filter(name => typeof name === 'string') : []
    } catch {
      return []
    }
  })
  const [feedMode, setFeedMode] = useState<FeedMode>(() => {
    const saved = window.localStorage.getItem('nmellow:feed-mode')
    return feedModes.some(mode => mode.value === saved) ? saved as FeedMode : 'Balanced'
  })
  const [feedSorting, setFeedSorting] = useState<FeedSort>(() => {
    const saved = window.localStorage.getItem('nmellow:feed-sort')
    return feedSortOptions.some(option => option.value === saved) ? saved as FeedSort : 'Recommended'
  })
  const [feedTopicPreferences, setFeedTopicPreferences] = useState<TopicPreferences>(() => {
    try {
      const storedPreferences = window.localStorage.getItem('nmellow:feed-topic-preferences')
      if (storedPreferences !== null) {
        return normalizeTopicPreferences(JSON.parse(storedPreferences))
      }
      const legacyTopics = window.localStorage.getItem('nmellow:feed-topics')
      return legacyTopics === null ? defaultFeedTopicPreferences() : migrateLegacyFeedTopics(JSON.parse(legacyTopics))
    } catch {
      return defaultFeedTopicPreferences()
    }
  })
  const [advancedFeedPreferences, setAdvancedFeedPreferences] = useState<FeedAdvancedPreferences>(() => {
    try {
      return normalizeAdvancedFeedPreferences(JSON.parse(window.localStorage.getItem('nmellow:advanced-feed-preferences') || 'null'))
    } catch {
      return defaultAdvancedFeedPreferences()
    }
  })
  const effectiveFeedTopics = effectiveTopicNames(feedTopicPreferences)
  const selectedProfile = profiles.find(profile => profile.id === selectedProfileId) || profiles[0]
  useEffect(() => {
    let current = true
    profileRequest<{ profiles: EditableProfile[] }>('/api/profile').then(result => {
      if (!current || !result.profiles.length) return
      setProfiles(previous => {
        const migrated = result.profiles.map(record => editableToLegacy(record, previous.find(item => item.id === record.legacyId)))
        return [...migrated, ...previous.filter(item => !migrated.some(saved => saved.id === item.id))]
      })
    }).catch(() => {})
    return () => { current = false }
  }, [])
  useEffect(() => {
    window.localStorage.setItem('nmellow:feed-mode', feedMode)
  }, [feedMode])
  useEffect(() => {
    window.localStorage.setItem('nmellow:feed-sort', feedSorting)
  }, [feedSorting])
  useEffect(() => {
    window.localStorage.setItem('nmellow:feed-topics', JSON.stringify(Object.keys(feedTopicPreferences)))
    window.localStorage.setItem('nmellow:feed-topic-preferences', JSON.stringify(feedTopicPreferences))
  }, [feedTopicPreferences])
  useEffect(() => {
    window.localStorage.setItem('nmellow:advanced-feed-preferences', JSON.stringify(advancedFeedPreferences))
  }, [advancedFeedPreferences])
  useEffect(() => {
    window.localStorage.setItem('nmellow:hidden-people', JSON.stringify(hiddenPeople))
  }, [hiddenPeople])
  useEffect(() => {
    window.localStorage.setItem('nmellow:modesty-shield', modestyShield ? 'on' : 'off')
  }, [modestyShield])
  useEffect(() => {
    window.localStorage.setItem('nmellow:settings-preferences', JSON.stringify(settingsPreferences))
    document.documentElement.dataset.textSize = String(settingsPreferences.textSize || 'Default').toLowerCase()
    document.documentElement.dataset.reducedMotion = settingsPreferences.reducedMotion ? 'true' : 'false'
    document.documentElement.dataset.highContrast = settingsPreferences.highContrast ? 'true' : 'false'
    document.documentElement.dataset.readability = settingsPreferences.readabilityMode ? 'true' : 'false'
  }, [settingsPreferences])
  const switchProfile = (profileId: string) => {
    setSelectedProfileId(profileId)
    saveSelectedProfileId(profileId)
    const nextProfile = profiles.find(profile => profile.id === profileId)
    if (active.endsWith('Dashboard') && nextProfile?.kind === 'Personal') setActive('Profile')
    else if (active.endsWith('Dashboard') && nextProfile?.kind === 'Creator') setActive('Creator Dashboard')
  }
  const updateProfiles = (next: UserProfile[]) => {
    setProfiles(next)
    if (!next.some(profile => profile.id === selectedProfileId)) {
      setSelectedProfileId(next[0].id)
      saveSelectedProfileId(next[0].id)
    }
  }
  const confirmLogout = async () => {
    setSigningOut(true)
    setSignOutError('')
    try {
      await onSignOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'We could not sign you out. Please try again.')
      setSigningOut(false)
    }
  }
  const toggleFollow = (name: string) => setFollowedPeople(current => current.includes(name) ? current.filter(person => person !== name) : [...current, name])
  const connectToPerson = (name: string) => {
    if (connections.includes(name)) return
    setPendingConnections(current => current.includes(name) ? current : [...current, name])
  }
  const hidePerson = (name: string) => setHiddenPeople(current => current.includes(name) ? current : [...current, name])
  const respondToRequest = (name: string, accept: boolean) => {
    setPeopleRequests(current => current.filter(person => person !== name))
    if (accept) {
      setConnections(current => current.includes(name) ? current : [...current, name])
      setPendingConnections(current => current.filter(person => person !== name))
    }
  }
  const openTrendingTopics = (topic = '') => {
    setDiscoverDestination({ filter: 'Trending Topics', query: topic })
    setActive('Explore')
  }
  const openPeopleTab = (tab: PeopleTab) => {
    setPeopleDestination(tab)
    setPeopleSearch('')
    setActive('People')
  }
  const notificationActions: NotificationActions = {
    notifications, followedBack, onRead: readNotifications,
    onFollowBack: () => {
      setFollowedBack(true)
      setFollowedPeople(current => current.includes('Priya Nair') ? current : [...current, 'Priya Nair'])
    },
    onOpenNotification: (item: NotificationItem) => {
      readNotifications(item.id)
      // Legacy records have no post/discussion IDs. Use their existing named
      // destinations instead of manufacturing content URLs.
      if (item.category === 'Communities') {
        setCommunitySearch(item.sender)
        navigate('Communities')
      } else {
        setPeopleDestination(item.category === 'Follows' ? 'Followers' : 'Connected')
        setPeopleSearch(item.sender)
        navigate('People')
      }
    },
  }
  const renderPage = () => {
    if (active === 'Pages') return <PagesFeature key={pagesVisit} initialPages={initialPages} initialPage={pagesVisit === 0 ? initialPage : undefined} initialSlug={pagesVisit === 0 ? initialSlug : undefined} onSignIn={onSignIn} />
    if (active === 'Explore') return <ExplorePage followed={followedPeople} onToggleFollow={toggleFollow} initialFilter={discoverDestination.filter} initialQuery={discoverDestination.query} key={`discover-${discoverDestination.filter}-${discoverDestination.query}`} />
    if (active === 'Communities') return <CommunityFeature key={`communities-${communitiesVisit}-${communitySearch}`} initialCommunities={initialCommunities} initialCommunity={communitiesVisit === 0 ? initialCommunity : undefined} initialSlug={communitiesVisit === 0 ? initialCommunitySlug : undefined} onSignIn={onSignIn} renderDirectory={props => <CommunitiesPage {...props} initialQuery={communitySearch} />} />
    if (active === 'Messages') return <MessagesPage profile={selectedProfile} />
    if (active === 'People') return <PeoplePage followed={followedPeople} onToggleFollow={toggleFollow} connections={connections} followers={followers} requests={peopleRequests} pendingConnections={pendingConnections} hiddenPeople={hiddenPeople} onConnect={connectToPerson} onHide={hidePerson} onRespondRequest={respondToRequest} onSelect={setActive} initialTab={peopleDestination} initialQuery={peopleSearch} key={`people-${peopleDestination}-${peopleSearch}`} />
    if (active === 'Notifications') return <NotificationsPage {...notificationActions} />
    if (active === 'Saved') return <SavedPage followed={followedPeople} onToggleFollow={toggleFollow} />
    if (active === 'Edit Profile') return <EditProfilePage profile={selectedProfile} onDirtyChange={setProfileEditDirty} onSave={profile => updateProfiles(saveProfiles([...profiles.filter(item => item.id !== profile.id), profile]))} onCancel={() => { setProfileEditDirty(false); commitNavigation('Profile') }} />
    if (active === 'Profile') return <ProfilePage key={selectedProfile.id} profile={selectedProfile} onSelect={setActive} followed={followedPeople} onToggleFollow={toggleFollow} />
    if (active === 'Settings' || active === 'Profile Settings' || active === 'Appearance Settings' || active === 'Feed Preferences') return <SettingsPage theme={theme} onThemeChange={onThemeChange} profiles={profiles} selectedProfileId={selectedProfile.id} onProfilesChange={updateProfiles} onSwitchProfile={switchProfile} onEditProfile={() => setActive('Edit Profile')} feedMode={feedMode} feedSorting={feedSorting} feedTopicPreferences={feedTopicPreferences} advancedFeedPreferences={advancedFeedPreferences} hiddenPeople={hiddenPeople} settingsPreferences={settingsPreferences} modestyShield={modestyShield} onFeedModeChange={setFeedMode} onFeedSortingChange={setFeedSorting} onFeedTopicPreferencesChange={setFeedTopicPreferences} onAdvancedFeedPreferencesChange={setAdvancedFeedPreferences} onHiddenPeopleChange={setHiddenPeople} onSettingsPreferencesChange={setSettingsPreferences} onModestyShieldChange={setModestyShield} initialSection={active === 'Profile Settings' ? 'Account & Profile' : active === 'Appearance Settings' ? 'Appearance & Accessibility' : active === 'Feed Preferences' ? 'Feed & Recommendations' : 'Account & Profile'} />
    if (active === 'Creator Dashboard') return <CreatorDashboardPage profile={selectedProfile} onSelect={setActive} />
    if (active === 'Business Dashboard') return <DashboardPage type="Business" onSelect={setActive} />
    const hiddenWords = Array.isArray(settingsPreferences.hiddenWords) ? settingsPreferences.hiddenWords.map(word => word.toLowerCase()).filter(Boolean) : []
    const permissionEligiblePosts = feedPosts.filter(post => !hiddenPeople.includes(post.name)
      && !postMatchesTopics(post, advancedFeedPreferences.hiddenTopics)
      && advancedFeedPreferences.preferredTypes.includes(post.type || 'Post')
      && !hiddenWords.some(word => [post.category, post.searchText, post.imageTitle, ...(post.topicLabels || []), ...(post.tags || [])].filter(Boolean).join(' ').toLowerCase().includes(word))
      && (post.audience !== 'Only me' || post.owned)
      && (post.audience !== 'Connections' || post.owned || connections.includes(post.name)))
    const modeEligiblePosts = feedMode === 'Topics Only'
      ? permissionEligiblePosts.filter(post => postMatchesTopics(post, effectiveFeedTopics))
      : feedMode === 'Balanced' && (!advancedFeedPreferences.includeOutsideTopics || !advancedFeedPreferences.suggestedPosts)
        ? permissionEligiblePosts.filter(post => post.owned || postMatchesTopics(post, effectiveFeedTopics) || connections.includes(post.name) || followedPeople.includes(post.name))
        : permissionEligiblePosts
    const visibleFeedPosts = sortFeedPosts(modeEligiblePosts, feedSorting, effectiveFeedTopics, connections, followedPeople, advancedFeedPreferences)
    const aboveFoldMediaId = visibleFeedPosts.find(post => post.image || post.videoSrc)?.id
    const emptyState = feedMode === 'Topics Only'
      ? { title: 'No posts match your selected topics', description: 'Topics Only never fills your feed with unrelated posts. Update your topics to see matching posts.', action: 'Manage topics', onAction: () => setControlsOpen(true) }
      : { title: 'No eligible posts right now', description: 'Adjust your Feed Controls or check back when new posts are available.', action: 'Adjust feed', onAction: () => setControlsOpen(true) }
    return <><LeftSidebar onSelect={setActive} profile={selectedProfile} /><main className="main-feed"><FeedHeader sorting={feedSorting} onSortingChange={setFeedSorting} onCustomize={() => setControlsOpen(true)} />{modestyShield && !isMediaScreeningConfigured && <div className="settings-service-note" role="status"><Icon name="info" size={16} /><span><strong>Modesty Shield: AI detection unavailable</strong><small>No image-detection API or video scene-processing backend is integrated. Your preferences are saved, but unscreened feed media cannot be automatically blurred.</small></span></div>}{visibleFeedPosts.map(post => <Post key={post.id} data={post} followed={followedPeople} onToggleFollow={toggleFollow} onBlockProfile={hidePerson} eagerMedia={post.id === aboveFoldMediaId} />)}{!visibleFeedPosts.length && <EmptyState icon="sliders" {...emptyState} />}{!!visibleFeedPosts.length && <section className="caught-up"><span><AssetImage src="/assets/f3625.png" alt="" /></span><h2>You’re all caught up.</h2><p>Explore something new or adjust your feed preferences.</p><div><button onClick={() => setActive('Explore')}>Explore topics</button><button onClick={() => setControlsOpen(true)}>Adjust feed</button></div></section>}</main><RightSidebar onOpenTrending={openTrendingTopics} onOpenPeople={openPeopleTab} followed={followedPeople} onToggleFollow={toggleFollow} connections={connections} followers={followers} requests={peopleRequests} pendingConnections={pendingConnections} hiddenPeople={hiddenPeople} onConnect={connectToPerson} onHide={hidePerson} onRespondRequest={respondToRequest} /></>
  }
  const searchDiscover = (query: string) => {
    setDiscoverDestination({ filter: 'Recommended', query })
    navigate('Explore')
  }
  const searchPeople = (name: string) => {
    const groups: [PeopleTab, readonly string[]][] = [
      ['Connected', [...connections, ...peopleDemoGroups.connected]],
      ['Followers', [...followers, ...peopleDemoGroups.followers]],
      ['Following', [...followedPeople, ...peopleDemoGroups.following]],
      ['People Want to Connect', [...peopleRequests, ...peopleDemoGroups.incoming]],
      ['You Want to Connect', [...pendingConnections, ...peopleDemoGroups.outgoing]],
      ['People You May Know', peopleDemoGroups.suggested],
      ['People With Similar Interests', peopleDemoGroups.similar],
      ['People in Your Communities', peopleDemoGroups.communities],
    ]
    setPeopleDestination(groups.find(([, names]) => names.includes(name))?.[0] || 'People You May Know')
    setPeopleSearch(name)
    navigate('People')
  }
  const globalSearchOptions: SearchOption[] = [
    { id: 'page-pages', label: 'Pages', description: 'Discover and manage pages', onSelect: () => navigate('Pages') },
    ...headerNav.map(item => ({ id: `page-${item.label}`, label: item.displayLabel || item.label, description: 'Page', onSelect: () => navigate(item.label) })),
    ...peopleDirectory.filter(person => !hiddenPeople.includes(person.name)).map(person => ({ id: `person-${person.name}`, label: person.name, description: person.role, keywords: [...person.interests, ...person.communities].join(' '), onSelect: () => searchPeople(person.name) })),
    ...demoCommunityDirectory.map(community => ({ id: `community-${community.id}`, label: community.name, description: `Community · ${community.topic}`, keywords: community.description, onSelect: () => { setCommunitySearch(community.name); navigate('Communities') } })),
    ...trendingTopics.map(topic => ({ id: `trending-${topic.name}`, label: topic.name, topicLabel: true, description: 'Trending topic', onSelect: () => searchDiscover(topic.name) })),
  ]
  const fullWidthPage = active !== 'Home'
  return <ModestyShieldProvider enabled={modestyShield} preferences={normalizeModestyShieldPreferences(settingsPreferences)}><div className={active === 'Messages' ? 'app messages-active' : 'app'}>
    <MobileStatusBar />
    <Header {...notificationActions} guest={guest} active={active} onSelect={navigate} onSignOut={() => setConfirmSignOut(true)} onCreate={() => guest ? onSignIn?.() : setCreateOpen(true)} onFeedControls={() => setControlsOpen(true)} profile={selectedProfile} profiles={profiles} onSwitchProfile={switchProfile} searchOptions={globalSearchOptions} onSearch={searchDiscover} />
    <NmPage className={fullWidthPage ? 'page-grid page-grid-full' : 'page-grid home-layout'}>{renderPage()}</NmPage>
    {active !== 'Edit Profile' && <button className="floating-create" onClick={() => guest ? onSignIn?.() : setCreateOpen(true)}><Icon name="plus" size={18} tone="inherit" />Create</button>}
    <MobileNav active={active} onSelect={navigate} />
    {pendingProfileNavigation && <DiscardChangesDialog onKeep={() => setPendingProfileNavigation(null)} onDiscard={() => { setProfileEditDirty(false); commitNavigation(pendingProfileNavigation); setPendingProfileNavigation(null) }} />}
    {controlsOpen && <FeedControls modestyShield={modestyShield} onModestyShieldChange={setModestyShield} mode={feedMode} onModeChange={setFeedMode} topicPreferences={feedTopicPreferences} onTopicPreferencesChange={setFeedTopicPreferences} onClose={() => setControlsOpen(false)} onMoreControls={() => { setControlsOpen(false); setActive('Feed Preferences') }} onResetAll={() => {
      setModestyShield(true)
      setSettingsPreferences(current => ({ ...current, ...defaultModestyShieldPreferences }))
      setFeedMode('Balanced')
      setFeedSorting('Recommended')
      setFeedTopicPreferences(defaultFeedTopicPreferences())
      setAdvancedFeedPreferences(defaultAdvancedFeedPreferences())
      setHiddenPeople([])
      window.localStorage.removeItem('nmellow:feed-presets')
    }} />}
    <CreatePopup profile={selectedProfile} avatar={<ProfileAvatar profile={selectedProfile} />} recentTopics={[...feedPosts.filter(post => post.owned).flatMap(post => [...(post.topicLabels || []), ...(post.category ? [post.category] : [])]), ...effectiveFeedTopics]} defaultAudience={String(settingsPreferences.defaultAudience || 'Public')} renderIcon={renderIcon} open={createOpen} onClose={() => setCreateOpen(false)} onVerification={() => { setCreateOpen(false); setActive('Profile Settings') }} onPublish={post => {
      setFeedPosts(current => [post, ...current])
      setActive('Home')
    }} />
    {confirmSignOut && <div className="modal-backdrop"><section className="signout-dialog"><span><Icon name="info" size={21} /></span><h2>Sign out of nmellow?</h2><p>You’ll need to sign in again to access your feed, messages, and saved posts.</p>{signOutError && <p className="signout-error">{signOutError}</p>}<div><button disabled={signingOut} onClick={() => setConfirmSignOut(false)}>Stay signed in</button><button disabled={signingOut} onClick={confirmLogout}>{signingOut ? 'Signing out...' : 'Sign out'}</button></div></section></div>}
  </div></ModestyShieldProvider>
}

export default function App(props: PagesEntryProps = {}) {
  // NmellowClient mounts this entry client-side. Keep public CMS routes and
  // the default app independent of the explicitly requested staging entry.
  if (typeof window !== 'undefined' && !props.pagesEntry && !props.communitiesEntry && isSocialStagingEntry(window.location)) {
    return <Suspense fallback={<div className="session-loading" role="status"><span />Opening account staging…</div>}>
      <StagingAccount />
    </Suspense>
  }
  return <ExistingApp {...props} />
}

function ExistingApp(props: PagesEntryProps) {
  const [authenticated, setAuthenticated] = useState(false)
  const [requiresOnboarding, setRequiresOnboarding] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [theme, setTheme] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'system'
    const savedTheme = window.localStorage.getItem('nmellow:theme')
    return savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system' ? savedTheme : 'dark'
  })

  useEffect(() => {
    const timers = new Map<Element, number>()
    const showScrollbar = (event: Event) => {
      const target = event.target === document ? document.scrollingElement : event.target
      if (!(target instanceof Element)) return
      target.classList.add('scrollbar-active')
      const existingTimer = timers.get(target)
      if (existingTimer) window.clearTimeout(existingTimer)
      timers.set(target, window.setTimeout(() => {
        target.classList.remove('scrollbar-active')
        timers.delete(target)
      }, 650))
    }
    document.addEventListener('scroll', showScrollbar, true)
    return () => {
      document.removeEventListener('scroll', showScrollbar, true)
      timers.forEach(timer => window.clearTimeout(timer))
      timers.forEach((_, target) => target.classList.remove('scrollbar-active'))
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolvedTheme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolvedTheme
      document.documentElement.style.colorScheme = resolvedTheme
    }
    window.localStorage.setItem('nmellow:theme', theme)
    applyTheme()
    if (theme !== 'system') return
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])

  useEffect(() => {
    let active = true
    getSession()
      .then(session => {
        if (!active) return
        if ('requiresOnboarding' in session && session.requiresOnboarding) setRequiresOnboarding(true)
        else setAuthenticated(true)
      })
      .catch(() => {})
      .finally(() => { if (active) setSessionChecked(true) })
    return () => { active = false }
  }, [])

  if (!sessionChecked) return <div className="session-loading" role="status"><span />Checking session...</div>

  const publicEntry = props.pagesEntry || props.communitiesEntry
  return authenticated || (publicEntry && !showAuth)
    ? <PlatformApp {...props} guest={!authenticated} onSignIn={() => { setAuthenticated(false); setShowAuth(true); updateAppUrl('/') }} onSignOut={async () => { await signOut(); setAuthenticated(false); setShowAuth(true) }} theme={theme} onThemeChange={setTheme} />
    : <AuthExperience startWithProfile={requiresOnboarding} onAuthenticated={() => { setRequiresOnboarding(false); setAuthenticated(true); const communityReturn = window.sessionStorage.getItem('nmellow:return-to-communities'); window.sessionStorage.removeItem('nmellow:return-to-communities'); if (communityReturn && /^\/communities(?:\/[a-z0-9-]+)?$/.test(communityReturn)) { window.location.assign(appUrl(communityReturn, window.location.search)); return } const returnTo = window.sessionStorage.getItem('nmellow:return-to-pages'); window.sessionStorage.removeItem('nmellow:return-to-pages'); if (returnTo && /^\/pages(?:\/[a-z0-9-]+)?$/.test(returnTo)) window.location.assign(appUrl(returnTo, window.location.search)) }} />
}
