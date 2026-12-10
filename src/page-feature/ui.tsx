"use client"

import { NmSelect, NmTextarea, NmInput } from '@/nmellow/design-system/nm-Input'
import { useCallback, useId, useRef, type ComponentProps, type ReactNode } from "react"
import { Button, controlClass, Dialog as ProfileDialog } from "@/profile/ui"
import { Icon } from "@/nmellow/icons"

export { Button } from "@/profile/ui"

export function Dialog(props: ComponentProps<typeof ProfileDialog>) {
  const latestClose = useRef(props.onClose)
  latestClose.current = props.onClose
  // Keep the existing dialog's focus trap stable while form fields change.
  const onClose = useCallback(() => latestClose.current(), [])
  return <ProfileDialog {...props} onClose={onClose} />
}
export function Heading({
  children,
  level = 2,
}: {
  children: ReactNode
  level?: 1 | 2 | 3
}) {
  const Tag = `h${level}` as "h1" | "h2" | "h3"
  return (
    <Tag
      className={`m-0 font-nm-display font-semibold tracking-tight text-nm-ink ${
        level === 1
          ? "text-3xl"
          : level === 2
            ? "text-xl"
            : "text-base"
      }`}
    >
      {children}
    </Tag>
  )
}
export function Field({
  label,
  value,
  onChange,
  error,
  hint,
  type = "text",
  multiline = false,
  options,
  maxLength,
  required = false,
  inline = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  type?: string
  multiline?: boolean
  options?: readonly string[]
  maxLength?: number
  required?: boolean
  inline?: boolean
}) {
  const id = useId()
  const common = {
    id,
    value,
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value),
    "aria-invalid": !!error,
    "aria-describedby": !inline || error || hint ? `${id}-note` : undefined,
    className: `${controlClass}${inline ? " h-[var(--control-height)] py-0!" : ""}`,
    required,
  }
  return (
    <div className={inline ? "nm-field nm-field--inline" : "nm-field"}>
      <label
        htmlFor={id}
        className={inline ? "sr-only" : "block text-sm font-semibold text-nm-body"}
      >
        {label}
        {required ? " *" : ""}
      </label>
      {options ? (
        <NmSelect {...common}>
          <option value="">Choose an option</option>
          {value && !options.includes(value) && (
            <option value={value} hidden>
              {value}
            </option>
          )}
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </NmSelect>
      ) : multiline ? (
        <NmTextarea {...common} rows={4} maxLength={maxLength} />
      ) : (
        <NmInput {...common} type={type} maxLength={maxLength} />
      )}
      {(!inline || error || hint) && (
        <p
          id={`${id}-note`}
          className={`m-0 text-xs leading-relaxed ${
            error ? "text-nm-danger" : "text-nm-muted"
          }`}
        >
          {error || hint}
        </p>
      )}
    </div>
  )
}
export function Toggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-5 border-b border-nm-line py-4 last:border-0">
      <span>
        <strong className="block text-sm font-semibold text-nm-ink">
          {title}
        </strong>
        <small className="mt-1 block text-xs leading-relaxed text-nm-muted">
          {description}
        </small>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 accent-[var(--teal)]"
      />
    </label>
  )
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode
  error?: boolean
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-nm-md border p-4 text-sm leading-relaxed ${
        error
          ? "border-[var(--danger-line)] bg-nm-danger-bg text-nm-danger"
          : "border-nm-line bg-nm-mint text-nm-teal"
      }`}
    >
      <Icon name={error ? "alert" : "check"} size={17} />
      <span>{children}</span>
    </div>
  )
}
export function Tabs({
  items,
  value,
  onChange,
  label,
}: {
  items: string[]
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <div
      className="page-tabs !mb-0 min-w-0 overflow-x-auto"
      role="tablist"
      aria-label={label}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return
        const index = items.indexOf(value)
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length
        event.preventDefault()
        onChange(items[next])
        const controls = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')
        controls[next]?.focus()
      }}
    >
      {items.map((item) => (
        <Button
          key={item}
          role="tab"
          aria-selected={value === item}
          tabIndex={value === item ? 0 : -1}
          variant="quiet"
          className={value === item ? "active" : ""}
          onClick={() => onChange(item)}
        >
          {item}
        </Button>
      ))}
    </div>
  )
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="col-span-full flex flex-col items-center gap-3 rounded-nm-lg border border-dashed border-nm-line bg-nm-surface px-6 py-12 text-center">
      <Icon name="file" size={25} />
      <Heading level={3}>{title}</Heading>
      <p className="m-0 max-w-md text-sm leading-relaxed text-nm-muted">
        {description}
      </p>
      {action}
    </div>
  )
}
