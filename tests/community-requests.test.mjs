import assert from 'node:assert/strict'
import test from 'node:test'
import { CommunityReads, CommunityReadCancelled, CommunityReadTimeout } from '../src/community-feature/requests.ts'

test('successful and empty reads settle, and identical pending requests are deduplicated', async () => {
  const reads = new CommunityReads()
  let calls = 0
  const load = async () => { calls++; return { communities: [] } }
  const first = reads.run('directory', load)
  assert.equal(reads.run('directory', load), first)
  assert.deepEqual(await first, { communities: [] })
  assert.equal(calls, 1)
  await reads.run('directory', load)
  assert.equal(calls, 2, 'a settled request does not become an account-data cache')
})

test('rejected reads surface their error and permit a real retry', async () => {
  const reads = new CommunityReads()
  await assert.rejects(reads.run('directory', async () => { throw new Error('Service unavailable') }), /Service unavailable/)
  assert.equal(await reads.run('directory', async () => 'recovered'), 'recovered')
})

test('an indefinitely pending transport times out, aborts, and permits retry', async () => {
  const reads = new CommunityReads(10)
  let signal
  await assert.rejects(reads.run('directory', async incoming => {
    signal = incoming
    return new Promise(() => {})
  }), CommunityReadTimeout)
  assert.equal(signal.aborted, true)
  assert.equal(await reads.run('directory', async () => 'retry success'), 'retry success')
})

test('effect cleanup cancels even an abort-ignoring transport', async () => {
  const reads = new CommunityReads()
  let started
  const entered = new Promise(resolve => { started = resolve })
  const promise = reads.run('directory', async signal => {
    started(signal)
    return new Promise(() => {})
  })
  const signal = await entered
  reads.cancel()
  await assert.rejects(promise, CommunityReadCancelled)
  assert.equal(signal.aborted, true)
})

test('development setup/cleanup/setup sends only the surviving request', async () => {
  const reads = new CommunityReads()
  let calls = 0
  const load = async () => { calls++; return 'loaded' }
  const discarded = reads.run('directory', load)
  reads.cancel()
  const active = reads.run('directory', load)
  await assert.rejects(discarded, CommunityReadCancelled)
  assert.equal(await active, 'loaded')
  assert.equal(calls, 1)
})

test('changing resource or forcing a post-mutation refresh supersedes the older read', async () => {
  const reads = new CommunityReads()
  const old = reads.run('directory', async () => new Promise(() => {}))
  const detail = reads.run('community:one', async () => 'detail')
  await assert.rejects(old, CommunityReadCancelled)
  assert.equal(await detail, 'detail')
  const beforeWrite = reads.run('directory', async () => 'old data')
  const afterWrite = reads.run('directory', async () => 'fresh data', true)
  await assert.rejects(beforeWrite, CommunityReadCancelled)
  assert.equal(await afterWrite, 'fresh data')
})
