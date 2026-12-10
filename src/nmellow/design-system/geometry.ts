export const iconSizes = [12, 16, 20, 24, 32] as const
export function normalizedIconSize(size = 20) {
  return iconSizes.reduce<number>((closest, candidate) =>
    Math.abs(candidate - size) < Math.abs(closest - size) ? candidate : closest, iconSizes[0])
}

export const avatarGeometry = {
  xs: { size: 32, radius: 10 },
  sm: { size: 40, radius: 12 },
  md: { size: 48, radius: 12 },
  lg: { size: 56, radius: 16 },
  xl: { size: 64, radius: 16 },
  '2xl': { size: 80, radius: 20 },
} as const
export type AvatarSize = keyof typeof avatarGeometry

/** Keep the old context API while resolving it to an explicit approved size. */
export function resolvedAvatarSize(size: AvatarSize | 'post' | 'context', className = ''): AvatarSize {
  if (size === 'post') return 'md'
  if (size !== 'context') return size
  if (/(?:^|\s)(sm|h-8|size-8)(?:\s|$)/.test(className)) return 'xs'
  if (/(?:^|\s)(post|h-12|size-12)(?:\s|$)/.test(className)) return 'md'
  if (/(?:^|\s)(lg|h-14|size-14)(?:\s|$)/.test(className)) return 'lg'
  if (/(?:^|\s)(h-16|size-16)(?:\s|$)/.test(className)) return 'xl'
  if (/(?:^|\s)(h-20|size-20)(?:\s|$)/.test(className)) return '2xl'
  return 'sm'
}
