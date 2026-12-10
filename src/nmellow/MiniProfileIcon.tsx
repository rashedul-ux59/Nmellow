import type { HTMLAttributes, ReactNode } from 'react'
import { AssetImage } from './AssetImage'
import { resolvedAvatarSize, type AvatarSize } from './design-system/geometry'

export type MiniProfileEntity = 'user' | 'page' | 'community' | 'organization' | 'business' | 'creator' | 'group' | 'other'
type Props = HTMLAttributes<HTMLSpanElement> & {
  entityType?: MiniProfileEntity
  name?: string
  initials?: string
  src?: string
  children?: ReactNode
  /** Legacy context/post names map to the nearest approved V1.0 size. */
  size?: AvatarSize | 'post' | 'context'
  shape?: 'square' | 'circle'
}

/** Mini Profile Icon — one identity silhouette, independent of entity type.
 * Existing image/logo children take priority; no generic replacement artwork.
 */
export function MiniProfileIcon({
  entityType = 'other', name, initials, src, size = 'md', children,
  className = '', shape = 'square', ...props
}: Props) {
  return <span {...props} data-mini-profile-icon data-entity-type={entityType} data-mini-size={size}
    data-avatar-size={resolvedAvatarSize(size, className)} data-avatar-shape={shape}
    className={`mini-profile-icon inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`.trim()}>
    {children ?? (src
      ? <AssetImage src={src} alt={name || ''} width={96} height={96} className="h-full w-full object-cover" />
      : initials ?? name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join(''))}
  </span>
}

MiniProfileIcon.displayName = 'Mini Profile Icon'
