'use client'

import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Icon } from '../icons'

export type NmButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'icon' | 'authentication'
export type NmButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'icon' | 'icon-lg'
export type NmButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: NmButtonVariant
  size?: NmButtonSize
  loading?: boolean
}

export const NmButton = forwardRef<HTMLButtonElement, NmButtonProps>(function NmButton(
  { className = '', variant = 'secondary', size, loading = false, disabled, children, type = 'button', ...props }, ref,
) {
  const resolvedSize = size ?? (type === 'submit' ? 'lg' : 'md')
  return <button {...props} ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || props['aria-busy']}
    data-nm-button-size={resolvedSize} data-nm-button-variant={variant}
    className={`nm-Button ${variant === 'primary' || variant === 'authentication' ? 'nm-primary-button' : ''} ${className}`.trim()}>
    {loading && <Icon name="spinner" size={16} tone="inherit" state="inactive" className="button-spinner" />}
    {children}
  </button>
})
NmButton.displayName = 'nm-Button'
