'use client'

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/nmellow/icons'
import { SearchBox } from '@/nmellow/SearchBox'
import { NmButton, type NmButtonSize } from '@/nmellow/design-system/nm-Button'

export const controlClass = 'w-full rounded-nm-md border border-nm-line bg-nm-input px-3.5 py-3 text-sm text-nm-ink outline-none transition-colors placeholder:text-nm-muted/75 hover:border-[var(--line-strong)] focus:border-[var(--focus-border)] focus:bg-nm-surface focus:ring-2 focus:ring-[var(--focus-shadow)] disabled:cursor-not-allowed disabled:opacity-60'

export function Button({ variant = 'secondary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; size?: NmButtonSize }) {
  const variants = {
    primary: 'border-transparent bg-nm-primary text-nm-on-primary',
    secondary: 'border-nm-line bg-nm-surface text-nm-body',
    quiet: 'border-transparent bg-transparent text-nm-muted',
    danger: 'border-[var(--danger-line)] bg-nm-danger-bg text-nm-danger',
  }
  return <NmButton {...props} variant={variant === 'quiet' ? 'ghost' : variant === 'danger' ? 'destructive' : variant} className={`${variants[variant]} ${className}`} />
}

export function Dialog({ title, description, children, onClose, wide = false, footer }: {
  title: string; description?: string; children: ReactNode; onClose: () => void; wide?: boolean; footer?: ReactNode
}) {
  const id = useId()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const bodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = requestAnimationFrame(() => {
      const target = ref.current?.querySelector<HTMLElement>('[data-dialog-autofocus], input:not([type=hidden]), button')
      target?.focus()
    })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose() }
      if (event.key !== 'Tab') return
      const controls = [...(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]') || [])].filter(element => element.getClientRects().length)
      if (!controls.length) return
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls[controls.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) { event.preventDefault(); controls[0].focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(timer)
      document.body.style.overflow = bodyOverflow
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus()
    }
  }, [onClose])
  return createPortal(<div className="fixed inset-0 z-[140] flex items-center justify-center bg-[var(--overlay)] p-4 backdrop-blur-sm sm:p-8" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined} className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-nm-xl border border-nm-line bg-nm-surface shadow-[var(--shadow-modal)] ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
      <header className="flex items-start justify-between gap-5 border-b border-nm-line px-6 py-5">
        <div><h2 id={`${id}-title`} className="m-0 font-nm-display text-xl font-bold tracking-tight text-nm-ink">{title}</h2>{description && <p id={`${id}-description`} className="mb-0 mt-2 text-sm leading-relaxed text-nm-muted">{description}</p>}</div>
        <Button variant="quiet" size="icon" onClick={onClose} aria-label={`Close ${title}`} className="-mr-2 -mt-1"><Icon name="close" size={18} /></Button>
      </header>
      <div className="overflow-y-auto px-6 py-5">{children}</div>
      {footer && <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-nm-line px-6 py-4">{footer}</footer>}
    </section>
  </div>, document.body)
}

export function DiscardChangesDialog({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  return <Dialog title="Leave your changes behind?" description="Your profile hasn’t been updated yet. Keep editing, or discard this draft and return without saving." onClose={onKeep} footer={<><Button onClick={onKeep}>Keep Editing</Button><Button variant="danger" onClick={onDiscard}>Discard Changes</Button></>}>
    <div className="flex items-center gap-3 rounded-nm-md bg-nm-soft p-4 text-sm text-nm-body"><Icon name="info" size={20} /><span>Your saved profile will stay exactly as it is.</span></div>
  </Dialog>
}

export function SearchSelect({ id, label, value, options, placeholder, onChange, allowCustom = false }: {
  id: string; label: string; value: string; options: string[]; placeholder: string; onChange: (value: string) => void; allowCustom?: boolean
}) {
  const [query, setQuery] = useState('')
  const custom = allowCustom && query.trim() && !options.some(option => option.toLocaleLowerCase() === query.trim().toLocaleLowerCase()) ? query.trim() : ''
  return <SearchBox id={id} className="profile-search-select" label={label} placeholder={placeholder} value={query} selectedLabel={value} onChange={setQuery} onClear={() => onChange('')} onExit={() => setQuery('')} showOnFocus clearOnSelect options={[
    ...options.map(option => ({ id: option, label: option, selected: value === option, onSelect: () => onChange(option) })),
    ...(custom ? [{ id: `custom-${custom}`, label: `Use “${custom}”`, onSelect: () => onChange(custom) }] : []),
  ]} />
}

export function TagInput({ id, label, value, onChange, placeholder, options = [] }: { id: string; label: string; value: string[]; onChange: (value: string[]) => void; placeholder: string; options?: string[] }) {
  const [query, setQuery] = useState('')
  const add = (candidate = query) => {
    const next = candidate.trim().slice(0, 300)
    if (next && value.length < 50 && !value.some(item => item.toLowerCase() === next.toLowerCase())) onChange([...value, next])
    setQuery('')
  }
  return <div>
    <SearchBox id={id} className="nm-search-tags" label={label} placeholder={value.length ? 'Add another…' : placeholder} value={query} onChange={setQuery} onSubmit={() => add()} onExit={() => add()} onEmptyBackspace={() => { if (value.length) onChange(value.slice(0, -1)) }} maxLength={300} suffix={query.trim() && <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => add()} aria-label={`Add to ${label}`} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-nm-sm bg-nm-mint text-nm-teal"><Icon name="plus" size={15} /></button>} clearOnSelect options={options.filter(option => !value.some(item => item.toLowerCase() === option.toLowerCase())).map(option => ({ id: option, label: option, onSelect: () => add(option) }))} prefix={value.map((item, index) => <span key={`${item}-${index}`} className="inline-flex max-w-full items-center gap-1.5 rounded-nm-sm border border-[var(--accent-border-soft)] bg-nm-mint px-2.5 py-1 text-xs text-nm-teal"><span className="break-words">{item}</span><button type="button" onClick={() => onChange(value.filter((_, position) => position !== index))} aria-label={`Remove ${item} from ${label}`} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"><Icon name="close" size={11} /></button></span>)} />
    <p className="mb-0 mt-1.5 text-xs text-nm-muted">Press Enter to add an item.</p>
  </div>
}
