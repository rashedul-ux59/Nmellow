'use client'

import { forwardRef } from 'react'
import { NmButton, type NmButtonProps } from './nm-Button'

export type NmAuthButtonProps = Omit<NmButtonProps, 'variant' | 'size'> & { variant?: 'primary' | 'secondary' | 'ghost' }

export const NmAuthButton = forwardRef<HTMLButtonElement, NmAuthButtonProps>(function NmAuthButton(
  { variant = 'primary', className = '', ...props }, ref,
) {
  return <NmButton {...props} ref={ref} size="lg" variant={variant === 'primary' ? 'authentication' : variant}
    className={`auth-button ${variant}${variant === 'primary' ? ' nm-AuthButton' : ''} ${className}`.trim()} />
})
NmAuthButton.displayName = 'nm-AuthButton'
