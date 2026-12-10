'use client'

import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react'

const specialized = new Set(['checkbox', 'radio', 'range', 'file', 'hidden', 'color', 'date', 'time', 'datetime-local', 'month', 'week'])
export type NmInputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }

/** Login-reference text-entry primitive. Native behavior and refs pass through. */
export const NmInput = forwardRef<HTMLInputElement, NmInputProps>(function NmInput(
  { className = '', invalid, ...props }, ref,
) {
  return <input {...props} ref={ref} aria-invalid={invalid ?? props['aria-invalid']}
    className={`${specialized.has(props.type ?? 'text') ? '' : 'nm-Input'} ${className}`.trim()} />
})
NmInput.displayName = 'nm-Input'

export const NmTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(function NmTextarea(
  { className = '', invalid, ...props }, ref,
) {
  return <textarea {...props} ref={ref} aria-invalid={invalid ?? props['aria-invalid']}
    className={`nm-Input nm-Textarea ${className}`.trim()} />
})

export const NmSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(function NmSelect(
  { className = '', invalid, ...props }, ref,
) {
  return <select {...props} ref={ref} aria-invalid={invalid ?? props['aria-invalid']}
    className={`nm-Input nm-Select ${className}`.trim()} />
})
