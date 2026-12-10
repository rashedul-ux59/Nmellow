'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Icon, type IconName } from '@/nmellow/icons'
import { audienceOptions, type Audience, type RecordId } from './model'
import { Button, Dialog } from './ui'
import { SearchBox } from '@/nmellow/SearchBox'
import { MiniProfileIcon } from '@/nmellow/MiniProfileIcon'

type Person = { id: RecordId; name: string; username: string }
const audienceIcons: Record<Audience, IconName> = { everyone: 'globe', followers: 'people', connections: 'link', 'only-me': 'lock', custom: 'sliders' }

export function AudienceSelector({ label, audience, customAudience, onChange }: {
  label: string; audience: Audience; customAudience: RecordId[]; onChange: (audience: Audience, people: RecordId[]) => void
}) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [above, setAbove] = useState(false)
  const current = audienceOptions.find(option => option.value === audience) || audienceOptions[3]
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  const closeCustom = useCallback(() => setCustomOpen(false), [])
  return <div ref={ref} className="relative shrink-0">
    <button type="button" className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium transition-colors ${audience === 'only-me' ? 'border-nm-line bg-nm-soft text-nm-muted' : 'border-transparent bg-transparent text-nm-muted enabled:hover:border-nm-line enabled:hover:bg-nm-soft'}`} aria-label={`Audience for ${label}: ${current.label}`} aria-expanded={open} aria-haspopup="menu" aria-controls={open ? `${id}-audience` : undefined} onClick={() => {
      const rect = ref.current?.getBoundingClientRect()
      setAbove(Boolean(rect && innerHeight - rect.bottom < 325 && rect.top > 340))
      setOpen(value => !value)
    }}><Icon name={audienceIcons[audience]} size={13} /><span>{current.label}{audience === 'custom' && customAudience.length ? ` (${customAudience.length})` : ''}</span><Icon name="chevron" size={11} /></button>
    {open && <div id={`${id}-audience`} role="menu" aria-label={`Who can see ${label}`} className={`absolute right-0 z-50 w-64 rounded-nm-lg border border-nm-line bg-nm-surface p-1.5 shadow-[var(--popover-shadow)] ${above ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
      <p className="mb-1 mt-0.5 px-2 text-xs font-semibold uppercase tracking-wider text-nm-muted">Who can see this?</p>
      {audienceOptions.map(option => <button type="button" key={option.value} role="menuitemradio" aria-checked={audience === option.value} className={`flex min-h-10 w-full items-center gap-2.5 rounded-nm-sm px-2.5 py-2 text-left ${audience === option.value ? 'selected bg-nm-mint text-nm-teal' : 'text-nm-body enabled:hover:bg-nm-soft'}`} onClick={() => {
        setOpen(false)
        if (option.value === 'custom') setCustomOpen(true)
        else onChange(option.value, customAudience)
      }}><Icon name={audienceIcons[option.value]} size={17} /><strong className="min-w-0 flex-1 text-xs font-semibold">{option.label}</strong>{audience === option.value && <Icon name="check" size={14} />}</button>)}
    </div>}
    {customOpen && <CustomAudienceDialog label={label} initial={customAudience} onClose={closeCustom} onApply={people => { onChange('custom', people); setCustomOpen(false) }} />}
  </div>
}

function CustomAudienceDialog({ label, initial, onClose, onApply }: { label: string; initial: RecordId[]; onClose: () => void; onApply: (people: RecordId[]) => void }) {
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  const [selected, setSelected] = useState(initial)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/profile/people?q=${encodeURIComponent(query)}`, { cache: 'no-store', credentials: 'include', signal: controller.signal })
        const result = await response.json()
        if (!response.ok) throw new Error(response.status === 401 ? 'Sign in to your account before choosing people. Your profile draft will stay here.' : result.message || 'People could not be loaded.')
        setPeople(result.people)
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'People could not be loaded.')
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }, 180)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, retry])
  return <Dialog title={`Custom audience for ${label}`} description="Choose exactly who can see this detail. You can change this at any time." onClose={onClose} footer={<><span className="mr-auto text-xs text-nm-muted">{selected.length} selected</span><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => onApply(selected)}>Use This Audience</Button></>}>
    <label className="mb-4 block text-sm font-medium text-nm-body" htmlFor="custom-audience-search">Find people</label>
    <SearchBox id="custom-audience-search" className="custom-audience-search" label="Search by name or username" value={query} onChange={setQuery} loading={loading} error={error} onRetry={() => setRetry(value => value + 1)} prefiltered options={people.map(person => ({ id: String(person.id), label: person.name, description: `@${person.username}`, value: query, selected: selected.includes(person.id), onSelect: () => setSelected(current => current.includes(person.id) ? current.filter(id => id !== person.id) : [...current, person.id]) }))} />
    <div className="mt-4 max-h-72 overflow-y-auto">
      {loading ? <p className="py-8 text-center text-sm text-nm-muted" role="status">Finding people…</p> : error ? <div role="alert" className="rounded-nm-md bg-nm-soft p-4 text-sm text-nm-body"><p className="mt-0">{error}</p><Button onClick={() => setRetry(value => value + 1)}>Try Again</Button></div> : !people.length ? <div className="px-4 py-8 text-center"><p className="m-0 text-sm font-medium text-nm-body">No matching people yet</p><p className="mb-0 mt-2 text-xs leading-relaxed text-nm-muted">Try another name. Until you choose someone, this detail is visible only to you.</p></div> : people.map(person => <label key={person.id} className="flex cursor-pointer items-center gap-3 rounded-nm-md p-3 hover:bg-nm-soft"><MiniProfileIcon entityType="user" size="context" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-nm-mint text-sm font-semibold text-nm-teal">{person.name.split(/\s+/).slice(0, 2).map(part => part[0]).join('')}</MiniProfileIcon><span className="min-w-0 flex-1"><strong className="block text-sm font-semibold text-nm-ink">{person.name}</strong><small className="text-xs text-nm-muted">@{person.username}</small></span><input type="checkbox" aria-label={`Include ${person.name}`} checked={selected.includes(person.id)} onChange={event => setSelected(current => event.target.checked ? [...current, person.id] : current.filter(id => id !== person.id))} /></label>)}
    </div>
    {!!selected.length && <Button variant="quiet" onClick={() => setSelected([])} className="mt-3 !min-h-8 !px-0 text-xs">Clear Selection</Button>}
  </Dialog>
}
