'use client'

import { NmInput } from '@/nmellow/design-system/nm-Input'
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons'
import { filterSearchOptions, nextSearchIndex, type SearchOption } from './searchModel'

export type { SearchOption } from './searchModel'

type Props = {
  value: string
  onChange: (value: string) => void
  options: readonly SearchOption[]
  label: string
  placeholder?: string
  className?: string
  id?: string
  loading?: boolean
  error?: string
  onRetry?: () => void
  onSubmit?: (query: string) => void
  onClear?: () => void
  onClose?: () => void
  onExit?: () => void
  onEmptyBackspace?: () => void
  maxLength?: number
  autoFocus?: boolean
  showOnFocus?: boolean
  selectedLabel?: string
  clearOnSelect?: boolean
  prefiltered?: boolean
  prefix?: ReactNode
  suffix?: ReactNode
}

// The header and scoped searches share the same accessible combobox and popup.
export function SearchBox({
  value, onChange, options, label, placeholder = label, className = '', id,
  loading = false, error = '', onRetry, onSubmit, onClear, onClose, onExit, onEmptyBackspace, maxLength,
  autoFocus = false, showOnFocus = false, selectedLabel, clearOnSelect = false,
  prefiltered = false, prefix, suffix,
}: Props) {
  const generatedId = useId()
  const inputId = id || `search-${generatedId}`
  const listId = `${inputId}-options`
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [position, setPosition] = useState<CSSProperties | null>(null)
  const deferredValue = useDeferredValue(value)
  const busy = loading || deferredValue !== value
  const results = useMemo(() => (prefiltered ? options : filterSearchOptions(options, deferredValue)).slice(0, 60), [options, deferredValue, prefiltered])
  const visible = open && (showOnFocus || !!value.trim())
  const activeOption = !busy && !error && active >= 0 ? results[active] : undefined

  useEffect(() => { setActive(-1) }, [value])
  useEffect(() => {
    if (!visible) return
    const place = () => {
      const rect = root.current?.getBoundingClientRect()
      if (!rect) return
      const gutter = 12
      const below = innerHeight - rect.bottom - gutter
      const above = rect.top - gutter
      const upwards = below < 240 && above > below
      const width = Math.min(Math.max(rect.width, 280), innerWidth - gutter * 2)
      setPosition({
        width, left: Math.max(gutter, Math.min(rect.left, innerWidth - gutter - width)),
        top: upwards ? undefined : rect.bottom + 8,
        bottom: upwards ? innerHeight - rect.top + 8 : undefined,
        maxHeight: Math.max(80, Math.min(320, (upwards ? above : below) - 8)),
      })
    }
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!root.current?.contains(target) && !popup.current?.contains(target)) setOpen(false)
    }
    place()
    document.addEventListener('pointerdown', outside)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [visible])
  useEffect(() => {
    if (visible && activeOption) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, activeOption, listId, visible])

  function choose(option: SearchOption) {
    if (option.disabled || busy || error) return
    onChange(clearOnSelect ? '' : option.value ?? option.label)
    option.onSelect?.()
    setOpen(false)
    setActive(-1)
    input.current?.focus()
  }

  return <div ref={root} className={`global-search nm-search ${className}`} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node) && !popup.current?.contains(event.relatedTarget as Node)) { setOpen(false); onExit?.() }
  }}>
    {prefix}
    <Icon name="search" size={18} width={16.3833} />
    <NmInput
      ref={input} id={inputId} type="text" role="combobox" aria-label={label}
      aria-autocomplete="list" aria-expanded={visible} aria-controls={visible ? listId : undefined}
      aria-activedescendant={visible && activeOption ? `${listId}-${active}` : undefined}
      aria-busy={busy} autoComplete="off" autoFocus={autoFocus} maxLength={maxLength}
      placeholder={selectedLabel || placeholder} value={!open && selectedLabel ? selectedLabel : value}
      onFocus={() => setOpen(true)}
      onClick={() => setOpen(true)}
      onChange={event => { onChange(event.target.value); setActive(-1); setOpen(true) }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          setOpen(true)
          if (!busy && !error) setActive(nextSearchIndex(results, visible ? active : -1, event.key === 'ArrowDown' ? 1 : -1))
        } else if (visible && (event.key === 'Home' || event.key === 'End')) {
          event.preventDefault()
          setActive(nextSearchIndex(results, -1, event.key === 'Home' ? 1 : -1))
        } else if (event.key === 'Enter') {
          event.preventDefault()
          if (busy || error) return
          if (visible && activeOption) choose(activeOption)
          else if (onSubmit && value.trim()) { onSubmit(value.trim()); setOpen(false) }
          else if (visible) {
            const first = results.find(option => !option.disabled)
            if (first) choose(first)
          }
        } else if (event.key === 'Escape' && visible) {
          event.preventDefault()
          event.stopPropagation()
          event.nativeEvent.stopImmediatePropagation()
          setOpen(false)
        } else if (event.key === 'Tab') setOpen(false)
        else if (event.key === 'Backspace' && !value) onEmptyBackspace?.()
      }}
    />
    {suffix}
    {busy && <Icon name="spinner" size={16} className="button-spinner" />}
    {(value || selectedLabel) && <button type="button" className="nm-search-clear" aria-label={`Clear ${label.toLowerCase()}`} onMouseDown={event => event.preventDefault()} onClick={() => {
      onChange(''); onClear?.(); setActive(-1); input.current?.focus(); setOpen(showOnFocus)
    }}><Icon name="close" size={14} /></button>}
    {onClose && <button type="button" className="nm-search-clear" aria-label={`Close ${label.toLowerCase()}`} onClick={onClose}><Icon name="close" size={16} /></button>}
    {visible && position && createPortal(<div ref={popup} className="nm-search-popup" style={position} onMouseDown={event => event.preventDefault()}>
      <div id={listId} role="listbox" aria-label={`${label} suggestions`} aria-busy={busy}>
        {busy ? <p role="status">Searching…</p>
          : error ? <div role="alert"><p>{error}</p>{onRetry && <button type="button" onClick={onRetry}>Try again</button>}</div>
            : results.length ? results.map((option, index) => <button
              type="button" role="option" id={`${listId}-${index}`} key={option.id} data-topic-option={option.topicLabel || undefined}
              aria-selected={active === index} disabled={option.disabled} tabIndex={-1}
              onMouseEnter={() => setActive(index)} onClick={() => choose(option)}
              className={active === index ? 'active' : ''}
            ><Icon name={option.selected ? 'check' : 'search'} size={16} /><span><strong className={option.topicLabel ? 'nm-topic-chip' : undefined}>{option.label}</strong>{option.description && <small>{option.description}</small>}</span></button>)
              : <p role="status">No results found. Try another search.</p>}
      </div>
    </div>, document.body)}
  </div>
}
