import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
import { r2Storage } from '@payloadcms/storage-r2'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en as adminLanguage } from '@payloadcms/translations/languages/en'
import { buildConfig } from 'payload'
import type { GetPlatformProxyOptions } from 'wrangler'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { Profiles } from './collections/Profiles'
import { ProfileRelationships } from './collections/ProfileRelationships'
import { Pages, PagePosts, PageMembers, PageFollows, PageMessages } from './collections/Pages'
import { Communities, CommunityMembers, CommunityPosts } from './collections/Communities'

const dirname = path.dirname(fileURLToPath(import.meta.url))

type Bindings = {
  PAYLOAD_DB: Parameters<typeof sqliteD1Adapter>[0]['binding']
  PAYLOAD_MEDIA: Parameters<typeof r2Storage>[0]['bucket']
  PAYLOAD_SECRET?: string
}

async function localCLI() {
  // Wrangler's Node-only proxy must not be bundled into the Worker.
  const { getPlatformProxy } = await import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`)
  return getPlatformProxy({ remoteBindings: false } satisfies GetPlatformProxyOptions)
}

const { env } = (
  process.env.NM_PAYLOAD_CLI === '1'
    ? await localCLI()
    : await getCloudflareContext({ async: true })
) as { env: Bindings }
const secret = env.PAYLOAD_SECRET ?? process.env.PAYLOAD_SECRET
if (!secret || !env.PAYLOAD_DB || !env.PAYLOAD_MEDIA) {
  throw new Error('Missing isolated Payload bindings')
}

export default buildConfig({
  db: sqliteD1Adapter({ binding: env.PAYLOAD_DB, idType: 'uuid', push: false }),
  storage: [r2Storage({ bucket: env.PAYLOAD_MEDIA, collections: { media: true } })],
  secret,
  editor: lexicalEditor(),
  admin: {
    user: Admins.slug,
    constrainWidth: true,
    dashboard: {
      widgets: [],
      defaultLayout: [
        { widgetSlug: 'activity', width: 'full' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: { baseDir: dirname },
  },
  i18n: { fallbackLanguage: 'en', supportedLanguages: { en: adminLanguage } },
  collections: [
    Admins, Media, Folders, Tags, Posts, Users,
    // Keep the Payload slug and fields; shorten only the new D1 table prefix.
    { ...Profiles, dbName: 'prof' }, ProfileRelationships,
    Pages, PagePosts, PageMembers, PageFollows, PageMessages,
    Communities, CommunityMembers, CommunityPosts,
  ],
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
