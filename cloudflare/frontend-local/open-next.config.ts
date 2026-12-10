import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import incrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache'
import queue from '@opennextjs/cloudflare/overrides/queue/do-queue'
import tagCache from '@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache'

export default defineCloudflareConfig({ incrementalCache, queue, tagCache })
