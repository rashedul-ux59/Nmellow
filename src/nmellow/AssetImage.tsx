"use client"

// Local artwork is served unchanged; Payload uploads retain the platform loader.

import Image, { type ImageLoader, type ImageProps } from "next/image"
import dimensions from "./asset-dimensions.json"

type Props = Omit<ImageProps, "src" | "alt" | "width" | "height" | "fill"> & {
  src?: string
  alt?: string
  width?: number
  height?: number
}

const unsplashLoader: ImageLoader = ({ src, width, quality }) => {
  const url = new URL(src)
  url.searchParams.set("w", String(width))
  url.searchParams.set("q", String(quality ?? 80))
  url.searchParams.set("auto", "format")
  return url.toString()
}
export function AssetImage({
  src,
  alt = "",
  width,
  height,
  sizes,
  loader,
  unoptimized,
  ...props
}: Props) {
  if (!src) return null
  const intrinsic = dimensions[(src as keyof typeof dimensions)]
  const isUnsplash = /^https?:\/\/images\.unsplash\.com\//i.test(src)
  const isLocalAsset = src.startsWith("/") && !/^\/api\/[^/]+\/file\//.test(src)
  const isPreview = src.startsWith("data:") || src.startsWith("blob:")
  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      width={width ?? intrinsic?.width ?? 1200}
      height={height ?? intrinsic?.height ?? 800}
      sizes={sizes ?? "(max-width: 600px) 100vw, 860px"}
      loader={loader ?? (isUnsplash ? unsplashLoader : undefined)}
      unoptimized={unoptimized ?? (!loader && (isLocalAsset || isPreview))}
    />
  )
}
