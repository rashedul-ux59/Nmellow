import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { checkTopology } from '../cloudflare/check-topology.mjs'

function fixtures() {
  return ['stage', 'live'].flatMap(tier => {
    const pattern = `${tier}.nmellow.test`
    const common = { workers_dev: false, preview_urls: false, images: { binding: 'IMAGES' } }
    return [{
      ...common, name: `${tier}-front`, main: '.open-next/worker.js',
      assets: { directory: '.open-next/assets', binding: 'ASSETS' },
      routes: [{ pattern, custom_domain: true }],
      d1_databases: [{ binding: 'PAYLOAD_DB', database_id: randomUUID() }],
      r2_buckets: [
        { binding: 'PAYLOAD_MEDIA', bucket_name: `${tier}-cms` },
        { binding: 'NEXT_INC_CACHE_R2_BUCKET', bucket_name: `${tier}-cache` },
      ],
    }, {
      ...common, name: `${tier}-social`, vars: { APP_ORIGIN: `https://${pattern}` },
      routes: [{ pattern: `${pattern}/api/social/v1/*` }],
      d1_databases: [{ binding: 'DB', database_id: randomUUID() }],
      r2_buckets: [{ binding: 'MEDIA', bucket_name: `${tier}-social-media` }],
      durable_objects: { bindings: [{ name: 'MEMBER_STREAM', class_name: 'MemberStream' }] },
    }]
  })
}

test('separate frontend and social resources pass the topology preflight', () => {
  assert.doesNotThrow(() => checkTopology(...fixtures()))
})

test('preflight rejects shared resources, placeholder IDs, widened routes and staging variables', () => {
  const cases = [
    [([, stage, , live]) => { live.d1_databases[0].database_id = stage.d1_databases[0].database_id }, /shared/],
    [([, , live]) => { live.d1_databases[0].database_id = '00000000-0000-0000-0000-000000000000' }, /real database ID/],
    [([front, social]) => { social.r2_buckets[0].bucket_name = front.r2_buckets[1].bucket_name }, /shared/],
    [([, , , live]) => { live.routes[0].pattern = 'live.nmellow.test/*' }, /scoped Social route/],
    [([, , , live]) => { live.vars.STAGING_TURNSTILE_SITE_KEY = 'test' }, /staging variables/],
  ]
  for (const [mutate, error] of cases) {
    const configs = fixtures()
    mutate(configs)
    assert.throws(() => checkTopology(...configs), error)
  }
})
