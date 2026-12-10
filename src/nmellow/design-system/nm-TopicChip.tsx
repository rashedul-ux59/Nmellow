'use client'

import type { ButtonHTMLAttributes } from 'react'

/** Approved feed-reference Topic Chip, not a generic filled action button. */
export function TopicChip({ selected = false, className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return <button {...props} type={type} aria-pressed={selected}
    className={`nm-topic-chip${selected ? ' selected' : ''} ${className}`.trim()} />
}
