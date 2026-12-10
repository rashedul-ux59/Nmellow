import { NmSelect, NmTextarea, NmInput } from '@/nmellow/design-system/nm-Input'
import { AssetImage } from './AssetImage'
import { SearchBox } from './SearchBox'
import type { IconRenderer, IconName } from './icons'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { profileInitials, type UserProfile } from './profileStore'
import { postTopics, resolveCanonicalTopicName, topicDisplayName, topicIdForName, topicSelectionLabels } from './topics'
import type { PostData } from './App'
import { mediaScreeningStatusMessage, MediaProtectionNotice, useMediaProtection } from './ModestyShield'
import type { MediaScreeningResult } from './modestyShieldPolicy'

type ContentType = 'Post' | 'Question' | 'Poll' | 'Event' | 'Showcase' | 'Help / Support' | 'Fundraiser' | 'Announcement'
type MediaAttachment = { id: string; name: string; kind: 'image' | 'video'; preview?: string; screening?: MediaScreeningResult }
type PollOption = { id: string; value: string; image?: MediaAttachment }
type Draft = {
  title: string
  body: string
  details: string
  topics: string[]
  topicDisplayLabels: Record<string, string>
  audience: string
  attachments: MediaAttachment[]
  link: string
  showLink: boolean
  options: PollOption[]
  choice: 'Single choice' | 'Multiple choice'
  duration: string
  eventMode: 'Online' | 'In person'
  date: string
  time: string
  location: string
  tools: string
  url: string
  category: string
  amount: string
  hasFundraisingTarget: boolean
  targetPublic: boolean
  raisedPublic: boolean
  beneficiary: string
  campaignDuration: 'ongoing' | 'end_date'
  endDate: string
  expiryDate: string
}

const contentTypes: { type: ContentType; icon: IconName }[] = [
  { type: 'Post', icon: 'post' },
  { type: 'Question', icon: 'question' },
  { type: 'Poll', icon: 'poll' },
  { type: 'Event', icon: 'calendar' },
  { type: 'Showcase', icon: 'image' },
  { type: 'Help / Support', icon: 'question' },
  { type: 'Fundraiser', icon: 'creditCard' },
  { type: 'Announcement', icon: 'megaphone' },
]

const makeOption = (): PollOption => ({ id: `option-${crypto.randomUUID()}`, value: '' })
const makeDraft = (defaultAudience = 'Public'): Draft => ({
  title: '',
  body: '',
  details: '',
  topics: [],
  topicDisplayLabels: {},
  audience: defaultAudience,
  attachments: [],
  link: '',
  showLink: false,
  options: [makeOption(), makeOption()],
  choice: 'Single choice',
  duration: '1 day',
  eventMode: 'Online',
  date: '',
  time: '',
  location: '',
  tools: '',
  url: '',
  category: '',
  amount: '',
  hasFundraisingTarget: true,
  targetPublic: true,
  raisedPublic: true,
  beneficiary: '',
  campaignDuration: 'ongoing',
  endDate: '',
  expiryDate: '',
})
const makeDrafts = (defaultAudience = 'Public') => Object.fromEntries(contentTypes.map(({ type }) => [type, makeDraft(defaultAudience)])) as Record<ContentType, Draft>

function readAttachment(file: File): Promise<MediaAttachment> {
  return new Promise(resolve => {
    const attachment: MediaAttachment = {
      id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      name: file.name,
      kind: file.type.startsWith('video/') ? 'video' : 'image',
    }
    if (!file.type.startsWith('image/')) {
      resolve(attachment)
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve({ ...attachment, preview: typeof reader.result === 'string' ? reader.result : undefined })
    reader.onerror = () => resolve(attachment)
    reader.readAsDataURL(file)
  })
}

function MediaPicker({ label, icon, accept, multiple = false, attachments, onChange, renderIcon }: {
  label: string
  icon: IconName
  accept: string
  multiple?: boolean
  attachments: MediaAttachment[]
  onChange: (attachments: MediaAttachment[]) => void
  renderIcon: IconRenderer
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState('')
  const chooseFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const candidates = Array.from(files)
    const invalidType = candidates.some(file => (file.type.startsWith('image/') && !accept.includes('image')) || (file.type.startsWith('video/') && !accept.includes('video')) || (!file.type.startsWith('image/') && !file.type.startsWith('video/')))
    const oversized = candidates.some(file => file.size > (file.type.startsWith('video/') ? 20 : 8) * 1024 * 1024)
    if (invalidType || oversized) {
      setFileError(invalidType ? 'Choose a supported image or video file.' : 'Images must be under 8MB and videos under 20MB.')
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    setFileError('')
    const selected = await Promise.all(candidates.map(readAttachment))
    onChange(multiple ? [...attachments, ...selected] : selected.slice(0, 1))
    if (inputRef.current) inputRef.current.value = ''
  }
  return <>
    <button className="create-media-action" type="button" onClick={() => inputRef.current?.click()}>{renderIcon(icon, 16)}<span>{attachments.length && !multiple ? `Replace ${label}` : label}</span></button>
    <input ref={inputRef} className="visually-hidden" type="file" accept={accept} multiple={multiple} onChange={event => chooseFiles(event.target.files)} />
    {fileError && <small className="create-media-error" role="alert">{fileError}</small>}
  </>
}

function MediaThumbnail({ attachment, renderIcon }: {
  attachment: MediaAttachment
  renderIcon: IconRenderer
}) {
  const protection = useMediaProtection({ source: attachment.preview || '', kind: 'image', surface: 'preview', screening: attachment.screening })
  return <span title={mediaScreeningStatusMessage(protection) || undefined} data-screening-status={protection.screeningStatus} className={`create-media-thumbnail${protection.blurred ? ' modesty-protected' : ''}`}>
    {attachment.preview ? <AssetImage src={attachment.preview} alt="" /> : renderIcon(attachment.kind === 'video' ? 'video' : 'image', 18)}
    <MediaProtectionNotice protection={protection} kind="image" compact renderIcon={renderIcon} />
  </span>
}

function MediaPreviews({ attachments, onChange, renderIcon, cover = false }: {
  attachments: MediaAttachment[]
  onChange: (attachments: MediaAttachment[]) => void
  renderIcon: IconRenderer
  cover?: boolean
}) {
  if (!attachments.length) return null
  return <div className={`create-media-previews${cover ? ' cover-media-preview' : ''}`}>
    {attachments.map(attachment => <div className={`create-media-preview${cover ? ' cover-image-container' : ''}`} key={attachment.id}>
      <MediaThumbnail attachment={attachment} renderIcon={renderIcon} />
      <small title={attachment.name}>{attachment.name}</small>
      <button type="button" onClick={() => onChange(attachments.filter(item => item.id !== attachment.id))} aria-label={`Remove ${attachment.name}`}>{renderIcon('close', 13)}</button>
    </div>)}
  </div>
}

const normalizedWords = (value: string) => value.toLowerCase().match(/[a-z0-9]+/g) || []

function TopicSelector({ selected, displayLabels, recentTopics, context, onChange, onDisplayLabelsChange, renderIcon }: {
  selected: string[]
  displayLabels: Record<string, string>
  recentTopics: string[]
  context: string
  onChange: (topics: string[]) => void
  onDisplayLabelsChange: (labels: Record<string, string>) => void
  renderIcon: IconRenderer
}) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return []
    return postTopics.flatMap((topic, topicIndex) => {
      const labels = topicSelectionLabels(topic)
      if (!labels.some(label => label.toLowerCase().includes(normalizedQuery))) return []
      return labels.map((label, labelIndex) => {
        const normalizedLabel = label.toLowerCase()
        const rank = normalizedLabel === normalizedQuery ? 0 : normalizedLabel.startsWith(normalizedQuery) ? 1 : normalizedLabel.includes(normalizedQuery) ? 2 : 3
        return { topic, label, rank, topicIndex, labelIndex }
      })
    }).sort((a, b) => a.rank - b.rank || a.topicIndex - b.topicIndex || a.labelIndex - b.labelIndex)
  }, [normalizedQuery])
  const suggestions = useMemo(() => {
    const normalizedContext = context.toLowerCase()
    const contextWords = new Set(normalizedWords(context))
    const recentCanonicalTopics = recentTopics.map(resolveCanonicalTopicName)
    return postTopics
      .filter(topic => !selected.includes(topic))
      .map((topic, topicIndex) => {
        const labels = topicSelectionLabels(topic)
        const contextScore = labels.reduce((highest, label) => {
          const normalizedLabel = label.toLowerCase()
          const words = normalizedWords(label)
          const phraseScore = normalizedLabel.length > 2 && normalizedContext.includes(normalizedLabel) ? 20 : 0
          const wordScore = words.reduce((score, word) => score + (word.length > 1 && [...contextWords].some(contextWord => contextWord === word || (word.length > 3 && (contextWord.startsWith(word) || word.startsWith(contextWord)))) ? 3 : 0), 0)
          return Math.max(highest, phraseScore + wordScore)
        }, 0)
        const recentIndex = recentCanonicalTopics.indexOf(topic)
        return { topic, topicIndex, contextScore, recentIndex }
      })
      .sort((a, b) => b.contextScore - a.contextScore
        || (a.recentIndex < 0 ? Number.MAX_SAFE_INTEGER : a.recentIndex) - (b.recentIndex < 0 ? Number.MAX_SAFE_INTEGER : b.recentIndex)
        || a.topicIndex - b.topicIndex)
      .slice(0, 6)
  }, [context, recentTopics, selected])
  const selectTopic = (topic: string, label: string) => {
    if (!selected.includes(topic) && selected.length < 3) {
      onChange([...selected, topic])
    }
    if (selected.includes(topic) || selected.length < 3) onDisplayLabelsChange({ ...displayLabels, [topic]: label })
  }
  const removeTopic = (topic: string) => {
    onChange(selected.filter(item => item !== topic))
    const nextLabels = { ...displayLabels }
    delete nextLabels[topic]
    onDisplayLabelsChange(nextLabels)
  }
  return <section className="create-topics">
    <div className="create-section-heading"><div><strong>Topics</strong><small>Select 1–3 topics</small></div><span>{selected.length}/3 selected</span></div>
    {!!selected.length && <div className="create-topic-chips">
      {selected.map(topic => {
        const label = displayLabels[topic] || topicDisplayName(topic)
        return <button type="button" title={label} aria-label={`Remove ${label}`} aria-pressed="true" className="selected" onClick={() => removeTopic(topic)} key={topic}><span>{label}</span>{renderIcon('close', 12)}</button>
      })}
    </div>}
    <SearchBox className="create-topic-search" value={query} onChange={setQuery} label="Search topics" placeholder="Search topics…" prefiltered options={searchResults.map(({ topic, label }) => ({ id: `${topic}-${label}`, label, value: query, selected: selected.includes(topic) && (displayLabels[topic] || topicDisplayName(topic)) === label, disabled: !selected.includes(topic) && selected.length === 3, onSelect: () => selectTopic(topic, label) }))} />
    {!normalizedQuery && <div className="create-suggested-topics"><strong>Suggested topics</strong><div>{suggestions.map(({ topic }) => {
      const label = topicDisplayName(topic)
      return <button type="button" title={label} aria-label={`Select ${label}`} disabled={selected.length === 3} onClick={() => selectTopic(topic, label)} key={topic}>{label}</button>
    })}</div></div>}
    {!selected.length && <p className="create-validation">Choose at least one topic to publish.</p>}
  </section>
}

function AudienceSelector({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="create-field create-audience"><span>Audience / visibility</span><NmSelect value={value} onChange={event => onChange(event.target.value)}><option>Public</option><option>Connections</option><option>Only me</option></NmSelect></label>
}

function Field({ label, required = false, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return <label className={`create-field${error ? ' invalid' : ''}`}><span>{label}{required && <b>Required</b>}</span>{children}{error && <small className="create-field-error">{error}</small>}</label>
}

export function CreatePopup({ open, onClose, onPublish, onVerification, profile, avatar, recentTopics, defaultAudience = 'Public', renderIcon }: {
  open: boolean
  onClose: () => void
  onPublish: (post: PostData) => void
  onVerification: () => void
  profile: UserProfile
  avatar: ReactNode
  recentTopics: string[]
  defaultAudience?: string
  renderIcon: IconRenderer
}) {
  const [activeType, setActiveType] = useState<ContentType>('Post')
  const [drafts, setDrafts] = useState<Record<ContentType, Draft>>(() => makeDrafts(defaultAudience))
  const [attempted, setAttempted] = useState(false)
  const modalRef = useRef<HTMLElement>(null)
  const draft = drafts[activeType]
  const hasFundraisingTarget = draft.hasFundraisingTarget ?? true
  const targetPublic = draft.targetPublic ?? true
  const raisedPublic = draft.raisedPublic ?? true
  const campaignDuration = draft.campaignDuration ?? 'ongoing'
  const campaignEndDate = draft.endDate ? new Date(`${draft.endDate}T23:59:59`) : null
  const campaignEndDateValid = !!campaignEndDate && Number.isFinite(campaignEndDate.getTime()) && campaignEndDate.getTime() > Date.now()
  const minimumCampaignEndDate = (() => {
    const date = new Date()
    date.setDate(date.getDate() + 1)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  })()
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => setDrafts(current => ({ ...current, [activeType]: { ...current[activeType], [key]: value } }))
  const reset = useCallback(() => {
    setActiveType('Post')
    setDrafts(makeDrafts(defaultAudience))
    setAttempted(false)
  }, [defaultAudience])
  const hasDraft = Object.values(drafts).some(item => item.title.trim() || item.body.trim() || item.details.trim() || item.topics.length || item.attachments.length || item.link.trim() || item.date || item.time || item.location.trim() || item.tools.trim() || item.url.trim() || item.category || item.amount || item.beneficiary.trim() || item.endDate || item.expiryDate || item.options.some(option => option.value.trim() || option.image))
  const requestClose = useCallback(() => {
    if (hasDraft && !window.confirm('Discard your unfinished creation?')) return
    reset()
    onClose()
  }, [hasDraft, onClose, reset])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => modalRef.current?.querySelector<HTMLElement>('[data-create-primary]')?.focus(), 50)
    return () => {
      window.clearTimeout(focusTimer)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  useEffect(() => {
    if (!open) setDrafts(makeDrafts(defaultAudience))
  }, [defaultAudience, open])

  useEffect(() => {
    if (!open) return
    const handleKeyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose()
        return
      }
      if (event.key !== 'Tab' || !modalRef.current) return
      const focusable = Array.from(modalRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'))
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
    document.addEventListener('keydown', handleKeyboard)
    return () => document.removeEventListener('keydown', handleKeyboard)
  }, [open, requestClose])

  const switchType = (type: ContentType) => {
    setActiveType(type)
    setAttempted(false)
  }
  const updateOption = (id: string, changes: Partial<PollOption>) => update('options', draft.options.map(option => option.id === id ? { ...option, ...changes } : option))
  const removeOption = (id: string) => {
    if (draft.options.length <= 2) return
    update('options', draft.options.filter(option => option.id !== id))
  }
  const requiredFieldsValid = () => {
    if (activeType === 'Post') return !!draft.body.trim()
    if (activeType === 'Question') return !!draft.title.trim()
    if (activeType === 'Poll') return !!draft.title.trim() && draft.options.filter(option => option.value.trim()).length >= 2
    if (activeType === 'Event') return !!draft.title.trim() && !!draft.date && !!draft.time && !!draft.location.trim()
    if (activeType === 'Showcase') return !!draft.title.trim()
    if (activeType === 'Help / Support') return !!draft.title.trim() && !!draft.body.trim() && !!draft.category
    if (activeType === 'Fundraiser') return !!draft.title.trim() && !!draft.body.trim() && (!hasFundraisingTarget || Number(draft.amount) > 0) && !!draft.beneficiary.trim() && (campaignDuration === 'ongoing' || campaignEndDateValid)
    return !!draft.title.trim() && !!draft.body.trim() && !!draft.category
  }
  const error = (value: string, message: string) => attempted && !value.trim() ? message : undefined
  const publish = () => {
    setAttempted(true)
    if (!draft.topics.length || !requiredFieldsValid()) return
    if (activeType === 'Fundraiser' && (profile.identityStatus !== 'verified' || profile.paymentStatus !== 'verified')) {
      reset()
      onVerification()
      return
    }
    const heading = draft.title.trim()
    const copy = draft.body.trim() || draft.details.trim()
    const attachmentNames = draft.attachments.map(item => `${item.kind === 'video' ? 'Video' : 'Photo'}: ${item.name}`)
    const eventCover = activeType === 'Event' ? draft.attachments.find(item => item.kind === 'image' && item.preview) : undefined
    onPublish({
      id: `post-${Date.now()}`,
      entityType: profile.kind === 'Creator' ? 'creator' : profile.kind === 'Business' ? 'business' : 'user',
      initials: profileInitials(profile),
      tone: 'clay',
      name: profile.displayName,
      meta: `${profile.occupation || profile.category || profile.kind} · ${profile.kind}`,
      time: 'now',
      category: draft.topics[0],
      text: <>{heading && <p><strong>{heading}</strong></p>}{copy && <p>{copy}</p>}</>,
      type: activeType,
      pollOptions: activeType === 'Poll' ? draft.options.map(option => option.value.trim()).filter(Boolean) : undefined,
      attachment: attachmentNames[0] || (draft.link ? `Link: ${draft.link}` : undefined),
      image: eventCover?.preview,
      imageScreening: eventCover?.screening,
      imageAlt: eventCover ? `Event cover for ${heading}` : undefined,
      imageLabel: eventCover ? 'EVENT' : undefined,
      imageTitle: eventCover ? heading : undefined,
      topicIds: draft.topics.map(topicIdForName),
      topicLabels: draft.topics.map(topic => draft.topicDisplayLabels[topic] || topicDisplayName(topic)),
      audience: draft.audience,
      fundraiser: activeType === 'Fundraiser' ? {
        hasTarget: hasFundraisingTarget,
        targetAmount: hasFundraisingTarget ? Number(draft.amount) : undefined,
        targetPublic: hasFundraisingTarget && targetPublic,
        raisedPublic,
        currency: 'USD',
        verificationStatus: 'not_verified',
        paymentEligible: false,
        durationMode: campaignDuration,
        endDate: campaignDuration === 'end_date' ? draft.endDate : undefined,
        transparency: {
          recipient: { disclosureApproved: false, verified: false },
          organizer: { displayName: profile.displayName, disclosureApproved: true, sameAsRecipient: false },
          purposeOfFunds: { summary: draft.body.trim(), disclosureApproved: true },
          verificationSummary: 'Campaign verification checks have not been completed.',
        },
      } : undefined,
      stats: [0, 0, 0],
      owned: true,
    })
    reset()
    onClose()
  }

  const mediaControls = (allowed: ('image' | 'video')[], label = '', multiple = false, cover = false) => <div className="create-media-section">
    {label && <div className="create-section-heading"><div><strong>{label}</strong><small>Optional</small></div></div>}
    <div className="create-media-actions">
      {allowed.includes('image') && <MediaPicker label={label || 'Photo'} icon="image" accept="image/*" multiple={multiple} attachments={draft.attachments} onChange={value => update('attachments', value)} renderIcon={renderIcon} />}
      {allowed.includes('video') && <MediaPicker label={label || 'Video'} icon="video" accept="video/*" multiple={multiple} attachments={draft.attachments} onChange={value => update('attachments', value)} renderIcon={renderIcon} />}
    </div>
    <MediaPreviews attachments={draft.attachments} onChange={value => update('attachments', value)} renderIcon={renderIcon} cover={cover} />
  </div>

  const topicContext = [draft.title, draft.body, draft.details, draft.tools, draft.category].filter(Boolean).join(' ')
  const sharedFields = <>
    <TopicSelector selected={draft.topics} displayLabels={draft.topicDisplayLabels} recentTopics={recentTopics} context={topicContext} onChange={value => update('topics', value)} onDisplayLabelsChange={value => update('topicDisplayLabels', value)} renderIcon={renderIcon} />
    <AudienceSelector value={draft.audience} onChange={value => update('audience', value)} />
  </>
  const textArea = (label: string, key: 'body' | 'details', placeholder: string, required = false) => <Field label={label} required={required} error={required ? error(draft[key], `Enter ${label.toLowerCase()}.`) : undefined}><NmTextarea value={draft[key]} onChange={event => update(key, event.target.value)} placeholder={placeholder} data-create-primary={activeType === 'Post' ? '' : undefined} /></Field>
  const titleField = (label: string, placeholder: string) => <Field label={label} required error={error(draft.title, `Enter ${label.toLowerCase()}.`)}><NmInput value={draft.title} onChange={event => update('title', event.target.value)} placeholder={placeholder} data-create-primary /></Field>

  let form: ReactNode
  if (activeType === 'Post') form = <>
    {textArea('Post', 'body', 'What’s on your mind?', true)}
    <div className="create-media-section"><div className="create-section-heading"><div><strong>Add to your post</strong><small>Optional</small></div></div><div className="create-media-actions">
      <MediaPicker label="Photo" icon="image" accept="image/*" multiple attachments={draft.attachments} onChange={value => update('attachments', value)} renderIcon={renderIcon} />
      <MediaPicker label="Video" icon="video" accept="video/*" multiple attachments={draft.attachments} onChange={value => update('attachments', value)} renderIcon={renderIcon} />
      <button className="create-media-action" type="button" onClick={() => update('showLink', true)}>{renderIcon('link', 16)}Link</button>
    </div>{draft.showLink && <Field label="Link"><NmInput type="url" value={draft.link} onChange={event => update('link', event.target.value)} placeholder="https://" /></Field>}<MediaPreviews attachments={draft.attachments} onChange={value => update('attachments', value)} renderIcon={renderIcon} /></div>
    {sharedFields}
  </>
  else if (activeType === 'Question') form = <>
    {titleField('Question title', 'What would you like to ask?')}
    {textArea('Additional details', 'details', 'Add helpful context (optional)')}
    {mediaControls(['image', 'video'], 'Attachments', true)}
    {sharedFields}
  </>
  else if (activeType === 'Poll') form = <>
    {titleField('Poll question', 'Ask a clear question')}
    <fieldset className="poll-option-list"><legend>Answer options <b>Required</b></legend>{draft.options.map((option, index) => <div className="poll-option-row" key={option.id}><div><NmInput value={option.value} onChange={event => updateOption(option.id, { value: event.target.value })} placeholder={`Option ${index + 1}`} aria-label={`Poll option ${index + 1}`} /><MediaPicker label="Image" icon="image" accept="image/*" attachments={option.image ? [option.image] : []} onChange={value => updateOption(option.id, { image: value[0] })} renderIcon={renderIcon} />{option.image && <MediaPreviews attachments={[option.image]} onChange={() => updateOption(option.id, { image: undefined })} renderIcon={renderIcon} />}</div><button type="button" disabled={draft.options.length <= 2} onClick={() => removeOption(option.id)} aria-label={`Remove option ${index + 1}`}>{renderIcon('close', 15)}</button></div>)}
      {attempted && draft.options.filter(option => option.value.trim()).length < 2 && <small className="create-field-error">Enter at least two answer options.</small>}
      <button className="add-poll-option" type="button" onClick={() => update('options', [...draft.options, makeOption()])}>{renderIcon('plus', 15)}Add option</button>
    </fieldset>
    <div className="create-field-row"><Field label="Answer setting"><NmSelect value={draft.choice} onChange={event => update('choice', event.target.value as Draft['choice'])}><option>Single choice</option><option>Multiple choice</option></NmSelect></Field><Field label="Poll duration"><NmSelect value={draft.duration} onChange={event => update('duration', event.target.value)}><option>1 day</option><option>3 days</option><option>1 week</option><option>2 weeks</option></NmSelect></Field></div>
    {mediaControls(['image'], 'Poll image')}
    {sharedFields}
  </>
  else if (activeType === 'Event') form = <>
    {titleField('Event name', 'Name your event')}
    {textArea('Event description', 'body', 'Tell people what to expect')}
    <div className="create-choice-group" role="group" aria-label="Event type">{(['Online', 'In person'] as const).map(value => <button type="button" className={draft.eventMode === value ? 'selected' : ''} aria-pressed={draft.eventMode === value} onClick={() => update('eventMode', value)} key={value}>{value}</button>)}</div>
    <div className="create-field-row"><Field label="Date" required error={error(draft.date, 'Choose an event date.')}><input type="date" value={draft.date} onChange={event => update('date', event.target.value)} /></Field><Field label="Start time" required error={error(draft.time, 'Choose a start time.')}><input type="time" value={draft.time} onChange={event => update('time', event.target.value)} /></Field></div>
    <Field label={draft.eventMode === 'Online' ? 'Meeting URL' : 'Location'} required error={error(draft.location, `Enter ${draft.eventMode === 'Online' ? 'a meeting URL' : 'a location'}.`)}><NmInput type={draft.eventMode === 'Online' ? 'url' : 'text'} value={draft.location} onChange={event => update('location', event.target.value)} placeholder={draft.eventMode === 'Online' ? 'https://' : 'Venue or address'} /></Field>
    {mediaControls(['image'], 'Event cover image', false, true)}
    {sharedFields}
  </>
  else if (activeType === 'Showcase') form = <>
    {titleField('Project or work title', 'Name your work')}
    {mediaControls(['image', 'video'], 'Gallery', true)}
    {textArea('Project description', 'body', 'Describe the work and your process')}
    <Field label="Tools or skills"><NmInput value={draft.tools} onChange={event => update('tools', event.target.value)} placeholder="Figma, research, prototyping…" /></Field>
    <Field label="Project URL"><NmInput type="url" value={draft.url} onChange={event => update('url', event.target.value)} placeholder="https://" /></Field>
    {sharedFields}
  </>
  else if (activeType === 'Help / Support') form = <>
    {titleField('Help request title', 'What do you need help with?')}
    {textArea('Description', 'body', 'Describe the problem or request', true)}
    <Field label="Support category" required error={error(draft.category, 'Choose a support category.')}><NmSelect value={draft.category} onChange={event => update('category', event.target.value)}><option value="">Select category</option><option>Advice</option><option>Technical help</option><option>Resources</option><option>Community support</option></NmSelect></Field>
    {mediaControls(['image', 'video'], 'Attachments', true)}
    {sharedFields}
  </>
  else if (activeType === 'Fundraiser') form = <>
    {titleField('Campaign title', 'Name your fundraiser')}
    {textArea('Purpose and description', 'body', 'Explain what the funds will support', true)}
    <fieldset className="fundraiser-setting"><legend>Would you like to set a fundraising target?</legend><div className="compact-radio-options"><label className={hasFundraisingTarget ? 'selected' : ''}><input type="radio" name="fundraiser-target" checked={hasFundraisingTarget} onChange={() => update('hasFundraisingTarget', true)} /><span>Yes, set a target</span></label><label className={!hasFundraisingTarget ? 'selected' : ''}><input type="radio" name="fundraiser-target" checked={!hasFundraisingTarget} onChange={() => update('hasFundraisingTarget', false)} /><span>No target</span></label></div></fieldset>
    {hasFundraisingTarget && <><Field label="Target amount" required error={attempted && Number(draft.amount) <= 0 ? 'Enter a target amount greater than zero.' : undefined}><div className="currency-input"><span aria-hidden="true">$</span><NmInput aria-label="Target amount in US dollars" type="number" min="1" step="0.01" value={draft.amount} onChange={event => update('amount', event.target.value)} placeholder="0.00" /></div></Field>
      <fieldset className="fundraiser-setting"><legend>Show target amount publicly?</legend><div className="compact-radio-options"><label className={targetPublic ? 'selected' : ''}><input type="radio" name="target-visibility" checked={targetPublic} onChange={() => update('targetPublic', true)} /><span>Yes, show target amount</span></label><label className={!targetPublic ? 'selected' : ''}><input type="radio" name="target-visibility" checked={!targetPublic} onChange={() => update('targetPublic', false)} /><span>No, keep target amount private</span></label></div></fieldset></>}
    <fieldset className="fundraiser-setting"><legend>Show amount raised publicly?</legend><div className="compact-radio-options"><label className={raisedPublic ? 'selected' : ''}><input type="radio" name="raised-visibility" checked={raisedPublic} onChange={() => update('raisedPublic', true)} /><span>Yes, show amount raised</span></label><label className={!raisedPublic ? 'selected' : ''}><input type="radio" name="raised-visibility" checked={!raisedPublic} onChange={() => update('raisedPublic', false)} /><span>No, keep amount raised private</span></label></div></fieldset>
    <fieldset className="fundraiser-setting"><legend>Campaign Duration</legend><div className="compact-radio-options"><label className={campaignDuration === 'end_date' ? 'selected' : ''}><input type="radio" name="campaign-duration" checked={campaignDuration === 'end_date'} onChange={() => update('campaignDuration', 'end_date')} /><span>Set an end date</span></label><label className={campaignDuration === 'ongoing' ? 'selected' : ''}><input type="radio" name="campaign-duration" checked={campaignDuration === 'ongoing'} onChange={() => { update('campaignDuration', 'ongoing'); update('endDate', '') }} /><span>No end date (Run indefinitely)</span></label></div></fieldset>
    {campaignDuration === 'end_date' && <Field label="End date" required error={attempted && !campaignEndDateValid ? 'Choose a valid future end date.' : undefined}><input type="date" min={minimumCampaignEndDate} value={draft.endDate} onChange={event => update('endDate', event.target.value)} /></Field>}
    <Field label="Beneficiary information" required error={error(draft.beneficiary, 'Enter beneficiary information.')}><NmInput value={draft.beneficiary} onChange={event => update('beneficiary', event.target.value)} placeholder="Who will receive the funds?" /></Field>
    {mediaControls(['image', 'video'], 'Campaign media', true)}
    <div className="fundraiser-verification">{renderIcon('info', 17)}<div><strong>Verification required</strong><small>Identity verification and payment setup must be completed before fundraising can begin.</small></div></div>
    {sharedFields}
  </>
  else form = <>
    {titleField('Announcement title', 'Add a clear headline')}
    {textArea('Announcement message', 'body', 'Write your announcement', true)}
    <Field label="Announcement category" required error={error(draft.category, 'Choose an announcement category.')}><NmSelect value={draft.category} onChange={event => update('category', event.target.value)}><option value="">Select category</option><option>Community update</option><option>Milestone</option><option>Opportunity</option><option>Important notice</option></NmSelect></Field>
    {mediaControls(['image'], 'Announcement image')}
    <Field label="Expiry date"><input type="date" value={draft.expiryDate} onChange={event => update('expiryDate', event.target.value)} /></Field>
    {sharedFields}
  </>

  const actionLabels: Record<ContentType, string> = {
    Post: 'Publish Post',
    Question: 'Publish Question',
    Poll: 'Publish Poll',
    Event: 'Create Event',
    Showcase: 'Publish Showcase',
    'Help / Support': 'Publish Request',
    Fundraiser: 'Continue to Verification',
    Announcement: 'Publish Announcement',
  }

  if (!open) return null
  return <div className="create-post-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) requestClose() }}>
    <section ref={modalRef} className="create-post-modal create-popup" role="dialog" aria-modal="true" aria-labelledby="create-popup-title">
      <header><div><h2 id="create-popup-title">Create</h2><small>Choose a format and share something meaningful.</small></div><button type="button" onClick={requestClose} aria-label="Close create popup">{renderIcon('close', 20)}</button></header>
      <div className="create-kind-panel">
        <div className="create-kind-grid" role="tablist" aria-label="Content type">{contentTypes.map(({ type, icon }) => <button role="tab" type="button" aria-selected={activeType === type} className={activeType === type ? 'selected' : ''} onClick={() => switchType(type)} key={type}>{renderIcon(icon, 18)}<span>{type}</span></button>)}</div>
      </div>
      <div className="create-popup-body">
        <div className="create-post-identity">{avatar}<span><strong>{profile.displayName}</strong><small>Creating as @{profile.username}</small></span></div>
        <form onSubmit={event => { event.preventDefault(); publish() }} noValidate>
          <div className="create-dynamic-form" role="tabpanel" aria-label={`${activeType} form`}>{form}</div>
          <footer className="create-post-footer"><div><strong>{activeType}</strong><small>{draft.audience}</small></div><button className="publish" type="submit" disabled={!draft.topics.length}>{actionLabels[activeType]}</button></footer>
        </form>
      </div>
    </section>
  </div>
}
