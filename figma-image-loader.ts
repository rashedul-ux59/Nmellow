'use client'

import type { ImageLoaderProps } from 'next/image'

export default function payloadImageLoader({ src, width, quality }: ImageLoaderProps) {
  if (!/^\/api\/[^/]+\/file\//.test(src)) return src

  const params = new URLSearchParams({
    width: String(width),
    quality: String(quality ?? 75),
  })
  return `${src}${src.includes('?') ? '&' : '?'}${params}`
}
