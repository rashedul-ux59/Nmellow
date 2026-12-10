import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  images: { loader: 'custom', loaderFile: './figma-image-loader.ts' },
  enablePrerenderSourceMaps: false,
  experimental: { cpus: 2 },
  env: { NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:8917' },
}

export default withPayload(config, { devBundleServerPackages: false })
