import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

export function checkTopology(frontendStage, socialStage, frontendLive, socialLive) {
  const used = new Map()
  function unique(kind, value, label) {
    if (typeof value !== 'string' || !value.trim() || /\.example\b|placeholder|replace[_-]with/i.test(value))
      throw Error(`${label}: missing or example ${kind}`)
    const key = `${kind}:${value.toLowerCase()}`
    if (used.has(key)) throw Error(`${label}: ${kind} is shared with ${used.get(key)}`)
    used.set(key, label)
  }
  function binding(config, section, name, property, label) {
    const matches = config[section]?.filter(row => row.binding === name) ?? []
    if (matches.length !== 1) throw Error(`${label}: expected exactly one ${name} binding`)
    const value = matches[0][property]
    if (section === 'd1_databases' && (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value) ||
      /^0{8}(?:-0{4}){3}-0{12}$/.test(value) || matches[0].preview_database_id))
      throw Error(`${label}: ${name} requires a real database ID and no preview override`)
    if (section === 'r2_buckets' && matches[0].preview_bucket_name)
      throw Error(`${label}: ${name} must not override its preview bucket`)
    unique(section, value, label)
  }
  for (const [front, social, tier] of [[frontendStage, socialStage, 'staging'], [frontendLive, socialLive, 'production']]) {
    const origin = social.vars?.APP_ORIGIN
    let url
    try { url = new URL(origin) } catch { throw Error(`${tier}: invalid social origin`) }
    if (url.protocol !== 'https:' || origin !== url.origin || url.port)
      throw Error(`${tier}: expected an exact HTTPS hostname origin`)
    unique('hostname', url.hostname, tier)
    if (front.main !== '.open-next/worker.js' || front.assets?.directory !== '.open-next/assets' ||
      front.assets?.binding !== 'ASSETS')
      throw Error(`${tier}: frontend must use the OpenNext worker and assets`)
    for (const [config, service] of [[front, 'frontend'], [social, 'social']]) {
      const label = `${tier} ${service}`
      unique('worker name', config.name, label)
      if (config.env || config.workers_dev !== false || config.preview_urls !== false)
        throw Error(`${label}: use an independent config with public preview URLs disabled`)
      if (tier === 'production' && Object.keys(config.vars ?? {}).some(key => /^(DEMO_|STAGING_)/.test(key)))
        throw Error(`${label}: production must not define demo or staging variables`)
    }
    if (front.routes?.length !== 1 || front.routes[0].pattern !== url.hostname || front.routes[0].custom_domain !== true ||
      social.routes?.length !== 1 || social.routes[0].pattern !== `${url.hostname}/api/social/v1/*` ||
      social.routes[0].custom_domain === true)
      throw Error(`${tier}: expected a frontend custom domain and only the scoped Social route`)
    binding(front, 'd1_databases', 'PAYLOAD_DB', 'database_id', tier)
    binding(social, 'd1_databases', 'DB', 'database_id', tier)
    binding(front, 'r2_buckets', 'PAYLOAD_MEDIA', 'bucket_name', tier)
    binding(front, 'r2_buckets', 'NEXT_INC_CACHE_R2_BUCKET', 'bucket_name', tier)
    binding(social, 'r2_buckets', 'MEDIA', 'bucket_name', tier)
    if (front.images?.binding !== 'IMAGES' || social.images?.binding !== 'IMAGES' ||
      !social.durable_objects?.bindings?.some(row => row.name === 'MEMBER_STREAM' &&
        row.class_name === 'MemberStream' && !row.script_name && !row.environment))
      throw Error(`${tier}: missing Images or same-worker realtime binding`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const files = process.argv.slice(2)
    if (files.length !== 4) throw Error('Expected: frontend-stage social-stage frontend-live social-live')
    checkTopology(...files.map(file => {
      const parsed = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'))
      if (parsed.error || !parsed.config || typeof parsed.config !== 'object')
        throw Error('Invalid Wrangler config JSONC')
      return parsed.config
    }))
    console.log('Configured topology passed (no remote resources verified).')
  } catch (error) {
    console.error(`Topology check failed: ${error.message}`)
    process.exitCode = 1
  }
}
