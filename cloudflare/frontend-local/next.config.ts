import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const stagingSite = process.env.NM_STAGE_SITE_URL
const siteOrigin = stagingSite ? new URL(stagingSite) : new URL('http://127.0.0.1:8917')
if (stagingSite && (siteOrigin.protocol !== 'https:' || siteOrigin.origin !== stagingSite)) {
  throw new Error('NM_STAGE_SITE_URL must be a bare HTTPS origin')
}

const config: NextConfig = {
  output: 'standalone',
  images: { loader: 'custom', loaderFile: './figma-image-loader.ts' },
  enablePrerenderSourceMaps: false,
  // Parallel prerender workers can race opening the disposable Workerd SQLite state.
  experimental: { cpus: 1 },
  env: { NEXT_PUBLIC_SITE_URL: siteOrigin.origin },
}

export default withPayload(config, { devBundleServerPackages: false })
