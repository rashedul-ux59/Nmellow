import { NmInput, NmTextarea } from '@/nmellow/design-system/nm-Input'
import { AssetImage } from './AssetImage'
import type { IconRenderer } from './icons'
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import type { PostData } from './App'

const reportReasons = [
  'Topic Mismatch',
  'Spam',
  'Harassment or Bullying',
  'Hate or Discrimination',
  'Violence or Dangerous Content',
  'Scam or Fraud',
  'Inappropriate Content',
  'False or Misleading Information',
  'Copyright or Intellectual Property',
  'Other',
] as const

type ReportReason = (typeof reportReasons)[number]
type Evidence = { id: string; name: string; preview: string }

const subcategories: Partial<Record<ReportReason, string[]>> = {
  Spam: ['Repetitive Content', 'Unwanted Promotion', 'Fake Engagement', 'Other'],
  'Harassment or Bullying': ['Insults or Humiliation', 'Targeted Harassment', 'Threats', 'Other'],
  'Hate or Discrimination': ['Hateful Attacks', 'Dehumanizing Language', 'Discriminatory Content', 'Other'],
  'Violence or Dangerous Content': ['Graphic Violence', 'Threats of Harm', 'Encouraging Dangerous Acts', 'Other'],
  'Scam or Fraud': ['Fake Offer', 'Phishing', 'Impersonation', 'Fraudulent Fundraiser', 'Other'],
  'Inappropriate Content': ['Sexual Content', 'Graphic Imagery', 'Other Prohibited Content', 'Other'],
  'False or Misleading Information': ['False Factual Claim', 'Manipulated Content', 'Misleading Context', 'Other'],
  'Copyright or Intellectual Property': ['Photo or Image', 'Video', 'Text or Article', 'Artwork or Design', 'Other'],
}

function readEvidence(file: File): Promise<Evidence> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`, name: file.name, preview: String(reader.result) })
    reader.onerror = () => reject(new Error('This image could not be previewed.'))
    reader.readAsDataURL(file)
  })
}

function optionalUrlIsValid(value: string) {
  if (!value.trim()) return true
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function ReportPostModal({ post, onClose, onComplete, canBlockProfile = true, renderIcon }: {
  post: PostData
  onClose: () => void
  onComplete?: (actions: { hidePost: boolean; blockProfile: boolean }) => void
  canBlockProfile?: boolean
  renderIcon: IconRenderer
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [reason, setReason] = useState<ReportReason | ''>('')
  const [subcategory, setSubcategory] = useState('')
  const [mismatchedTopics, setMismatchedTopics] = useState<string[]>([])
  const [explanation, setExplanation] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [originalWorkUrl, setOriginalWorkUrl] = useState('')
  const [evidence, setEvidence] = useState<Evidence[]>([])
  const [evidenceError, setEvidenceError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [hideApplied, setHideApplied] = useState(false)
  const [hideLoading, setHideLoading] = useState(false)
  const [blockApplied, setBlockApplied] = useState(false)
  const [blockLoading, setBlockLoading] = useState(false)
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false)
  const modalRef = useRef<HTMLElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const topics = post.topicLabels || []

  const hasDraft = !!reason || !!explanation.trim() || evidence.length > 0
  const close = (force = false) => {
    if (submitting || hideLoading || blockLoading) return
    if (step === 4) {
      onComplete?.({ hidePost: hideApplied, blockProfile: blockApplied })
      onClose()
      return
    }
    if (!force && hasDraft && !window.confirm('Discard this unfinished report?')) return
    onClose()
  }

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    modalRef.current?.querySelector<HTMLElement>('[data-report-initial]')?.focus()
    if (blockConfirmOpen) modalRef.current?.querySelector<HTMLElement>('[data-report-block-initial]')?.focus()
    const handleKeyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (blockConfirmOpen) {
          setBlockConfirmOpen(false)
          return
        }
        close()
        return
      }
      if (event.key !== 'Tab' || !modalRef.current) return
      const focusRoot = blockConfirmOpen ? modalRef.current.querySelector<HTMLElement>('.report-block-dialog') : modalRef.current
      const focusable = Array.from(focusRoot?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') || [])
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
  }, [step, hasDraft, blockConfirmOpen, submitting, hideLoading, blockLoading, hideApplied, blockApplied])

  const selectReason = (nextReason: ReportReason) => {
    if (nextReason !== reason) {
      setSubcategory('')
      setMismatchedTopics([])
      setSourceUrl('')
      setOriginalWorkUrl('')
    }
    setReason(nextReason)
  }

  const addEvidence = async (files: File[]) => {
    setEvidenceError('')
    if (evidence.length + files.length > 3) {
      setEvidenceError('You can attach up to 3 images.')
      return
    }
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
    const unsupported = files.find(file => !allowedTypes.has(file.type))
    if (unsupported) {
      setEvidenceError('Use JPG, PNG, or WebP images only.')
      return
    }
    const oversized = files.find(file => file.size > 5 * 1024 * 1024)
    if (oversized) {
      setEvidenceError('Each image must be 5MB or smaller.')
      return
    }
    try {
      const selected = await Promise.all(files.map(readEvidence))
      setEvidence(current => [...current, ...selected])
    } catch (error) {
      setEvidenceError(error instanceof Error ? error.message : 'These images could not be previewed.')
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const detailRequirementsMet = reason === 'Topic Mismatch'
    ? mismatchedTopics.length > 0
    : reason === 'Other'
      ? !!explanation.trim() && explanation.length <= 500
      : true
  const urlsValid = optionalUrlIsValid(sourceUrl) && optionalUrlIsValid(originalWorkUrl)
  const continueToReview = () => {
    if (!detailRequirementsMet || !urlsValid) return
    setStep(3)
  }
  const submit = () => {
    if (submitting) return
    setSubmitting(true)
    window.setTimeout(() => {
      setSubmitting(false)
      setStep(4)
    }, 300)
  }
  const hidePost = () => {
    if (hideApplied || hideLoading) return
    setHideLoading(true)
    window.setTimeout(() => {
      setHideLoading(false)
      setHideApplied(true)
    }, 250)
  }
  const blockProfile = () => {
    if (!canBlockProfile || blockApplied || blockLoading) return
    setBlockLoading(true)
    window.setTimeout(() => {
      setBlockLoading(false)
      setBlockApplied(true)
      setBlockConfirmOpen(false)
    }, 250)
  }

  const header = (title: string, subtitle: string, currentStep?: number) => <header className="report-modal-header">
    <div>{currentStep && <span>STEP {currentStep} OF 3</span>}<h2 data-report-initial tabIndex={-1} id="report-modal-title">{title}</h2><p id="report-modal-description">{subtitle}</p></div>
    <button type="button" onClick={() => close()} aria-label="Close report"><span>{renderIcon('close', 19)}</span></button>
  </header>

  const evidencePicker = <section className="report-evidence">
    <div className="report-section-title"><strong>Attach Evidence</strong><span>Optional</span></div>
    <button className="report-dropzone" type="button" onClick={() => fileInputRef.current?.click()} onDragOver={event => event.preventDefault()} onDrop={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); addEvidence(Array.from(event.dataTransfer.files)) }}>
      {renderIcon('image', 19)}<span>Add JPG, PNG, or WebP</span><small>Up to 3 images, 5MB each</small>
    </button>
    <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => addEvidence(Array.from(event.target.files || []))} />
    {!!evidence.length && <div className="report-evidence-previews">{evidence.map(item => <div key={item.id}><AssetImage src={item.preview} alt="" /><span title={item.name}>{item.name}</span><button type="button" onClick={() => setEvidence(current => current.filter(file => file.id !== item.id))} aria-label={`Remove ${item.name}`}>{renderIcon('close', 13)}</button></div>)}</div>}
    {evidenceError && <p className="report-error" role="alert">{evidenceError}</p>}
    <small className="report-evidence-note">Avoid sharing passwords, financial details, or unnecessary personal information.</small>
  </section>

  let content: ReactNode
  if (step === 1) content = <>
    {header('Report Post', 'Why are you reporting this post?', 1)}
    <div className="report-modal-body"><div className="report-reason-list" role="radiogroup" aria-label="Report reason">{reportReasons.map(item => <button type="button" role="radio" aria-checked={reason === item} className={reason === item ? 'selected' : ''} onClick={() => selectReason(item)} key={item}><i>{reason === item && <span />}</i><strong>{item}</strong></button>)}</div></div>
    <footer className="report-modal-actions"><button type="button" className="primary" disabled={!reason} onClick={() => setStep(2)}>Continue</button></footer>
  </>
  else if (step === 2) content = <>
    {header('Additional Details', 'Share anything that could help us review this report. Additional details are optional unless specified.', 2)}
    <div className="report-modal-body">
      {reason === 'Topic Mismatch' && <section className="report-detail-section"><div className="report-section-title"><strong>Which topic doesn’t match?</strong><span>Required</span></div>{topics.length ? <div className="report-topic-options">{topics.map(topic => <button type="button" className={mismatchedTopics.includes(topic) ? 'selected' : ''} aria-pressed={mismatchedTopics.includes(topic)} onClick={() => setMismatchedTopics(current => current.includes(topic) ? current.filter(item => item !== topic) : [...current, topic])} key={topic}>{mismatchedTopics.includes(topic) && renderIcon('check', 12)}{topic}</button>)}</div> : <p className="report-empty-note">This post has no assigned topics to select.</p>}</section>}
      {!!reason && subcategories[reason]?.length && <section className="report-detail-section"><div className="report-section-title"><strong>Subcategory</strong><span>Optional</span></div><div className="report-subcategory-options" role="radiogroup" aria-label={`${reason} subcategory`}>{subcategories[reason]!.map(item => <button type="button" role="radio" aria-checked={subcategory === item} className={subcategory === item ? 'selected' : ''} onClick={() => setSubcategory(item)} key={item}><i>{subcategory === item && <span />}</i>{item}</button>)}</div></section>}
      {reason === 'False or Misleading Information' && <label className="nm-field report-field"><span>Source URL <small>Optional</small></span><NmInput type="url" value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} placeholder="https://" />{!!sourceUrl && !optionalUrlIsValid(sourceUrl) && <small className="report-error">Enter a valid URL.</small>}</label>}
      {reason === 'Copyright or Intellectual Property' && <label className="nm-field report-field"><span>Link to the original work <small>Optional</small></span><NmInput type="url" value={originalWorkUrl} onChange={event => setOriginalWorkUrl(event.target.value)} placeholder="https://" />{!!originalWorkUrl && !optionalUrlIsValid(originalWorkUrl) && <small className="report-error">Enter a valid URL.</small>}</label>}
      <label className="nm-field report-field"><span>{reason === 'Other' ? 'Describe the issue' : 'Additional explanation'} <small>{reason === 'Other' ? 'Required' : 'Optional'}</small></span><NmTextarea maxLength={500} value={explanation} onChange={event => setExplanation(event.target.value)} placeholder={reason === 'Other' ? 'Describe what concerns you about this post' : 'Add context for the review team'} /><small className="report-character-count">{explanation.length}/500</small></label>
      {evidencePicker}
    </div>
    <footer className="report-modal-actions"><button type="button" onClick={() => setStep(1)}>Back</button><button type="button" className="primary" disabled={!detailRequirementsMet || !urlsValid} onClick={continueToReview}>Continue</button></footer>
  </>
  else if (step === 3) content = <>
    {header('Review Report', 'Review the information below before submitting.', 3)}
    <div className="report-modal-body">
      <section className="report-review-post">{post.image && <AssetImage src={post.image} alt="" />}<div><span>Reported post</span><strong>{post.name}</strong><small>{post.type || 'Post'} · {post.category || 'General'}</small><div>{post.text}</div></div></section>
      <section className="report-review-summary">
        <div><span>Reason</span><strong>{reason}</strong><button type="button" onClick={() => setStep(1)}>Edit</button></div>
        {(subcategory || mismatchedTopics.length > 0) && <div><span>{mismatchedTopics.length ? 'Topics' : 'Subcategory'}</span><strong>{mismatchedTopics.length ? mismatchedTopics.join(', ') : subcategory}</strong><button type="button" onClick={() => setStep(2)}>Edit</button></div>}
        {explanation.trim() && <div><span>Explanation</span><p>{explanation.trim()}</p></div>}
        {(sourceUrl || originalWorkUrl) && <div><span>Supporting link</span><p>{sourceUrl || originalWorkUrl}</p></div>}
        {!!evidence.length && <div><span>Evidence</span><div className="report-review-evidence">{evidence.map(item => <span key={item.id}><AssetImage src={item.preview} alt="" />{item.name}</span>)}</div></div>}
      </section>
      <p className="report-privacy-note">{renderIcon('info', 15)}Your report will be reviewed according to nmellow’s policies.</p>
    </div>
    <footer className="report-modal-actions"><button type="button" onClick={() => setStep(2)}>Back</button><button type="button" className="primary" disabled={submitting} onClick={submit}>{submitting ? 'Submitting…' : 'Submit Report'}</button></footer>
  </>
  else content = <div className="report-confirmation"><span className="report-confirmation-mark">{renderIcon('check', 23)}</span><h2 data-report-initial tabIndex={-1} id="report-modal-title">Report Submitted</h2><p id="report-modal-description">Thank you for helping keep nmellow safe. We’ll review this report.</p><small>Prototype interaction only — no report or evidence was transmitted or stored.</small><section className="report-next-actions"><div><strong>What would you like to do next?</strong><p>You can also manage what you see from this profile.</p></div><button type="button" className={hideApplied ? 'applied' : ''} disabled={hideApplied || hideLoading} onClick={hidePost}><i>{renderIcon(hideApplied ? 'check' : 'eyeOff', 17)}</i><span><strong>{hideApplied ? 'Post Hidden' : 'Hide Post'}</strong><small>Remove this post from your feed. Others can still see it.</small></span><b>{hideLoading ? 'Applying…' : hideApplied ? 'Applied' : 'Hide'}</b></button><button type="button" className={blockApplied ? 'applied' : ''} disabled={blockApplied || blockLoading || !canBlockProfile} onClick={() => setBlockConfirmOpen(true)}><i>{renderIcon(blockApplied ? 'check' : 'ban', 17)}</i><span><strong>{blockApplied ? 'Profile Blocked' : 'Block Profile'}</strong><small>{canBlockProfile ? 'You won’t see this profile’s posts or interactions, subject to nmellow’s blocking rules.' : 'You can’t block your own profile.'}</small></span><b>{blockLoading ? 'Blocking…' : blockApplied ? 'Applied' : 'Block'}</b></button><small>These prototype choices apply to your current session when you finish.</small></section><button type="button" className="primary report-done-button" onClick={() => close(true)}>Done</button>{blockConfirmOpen && <div className="modal-backdrop report-block-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !blockLoading) setBlockConfirmOpen(false) }}><section className="report-block-dialog" role="alertdialog" aria-modal="true" aria-labelledby="report-block-title" aria-describedby="report-block-description"><span>{renderIcon('ban', 20)}</span><h3 id="report-block-title">Block this profile?</h3><p id="report-block-description">You may no longer see this profile’s posts or interact with this account, subject to nmellow’s blocking rules. You can manage blocked profiles in your settings.</p><div><button type="button" data-report-block-initial disabled={blockLoading} onClick={() => setBlockConfirmOpen(false)}>Cancel</button><button type="button" disabled={blockLoading} onClick={blockProfile}>{blockLoading ? 'Blocking…' : 'Block Profile'}</button></div></section></div>}</div>

  return <div className="modal-backdrop report-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
    <section ref={modalRef} className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-modal-title" aria-describedby="report-modal-description">{content}</section>
  </div>
}
