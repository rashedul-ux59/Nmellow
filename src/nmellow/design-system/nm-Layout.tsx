import type { HTMLAttributes, FormHTMLAttributes } from 'react'

export function NmPage({ layout = 'multi', className = '', ...props }: HTMLAttributes<HTMLDivElement> & { layout?: 'multi' | 'single' }) {
  return <div {...props} data-nm-layout={layout} className={`nm-Page ${className}`.trim()} />
}

export function NmForm({ className = '', ...props }: FormHTMLAttributes<HTMLFormElement>) {
  return <form {...props} className={`nm-Form ${className}`.trim()} />
}

export function NmCard({ size = 'default', className = '', ...props }: HTMLAttributes<HTMLElement> & { size?: 'compact' | 'default' | 'large' }) {
  return <section {...props} data-nm-card={size} className={`nm-Card ${className}`.trim()} />
}
