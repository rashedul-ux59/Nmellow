import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { mainRoutes, pageUrl, appUrl, updateAppUrl } from '../src/nmellow/navigation.ts'

test('all five header views share root with no per-view query or hash', () => {
  assert.equal(Object.keys(mainRoutes).length, 5)
  for (const name of ['Home', 'Explore', 'People', 'Communities', 'Messages']) {
    assert.equal(mainRoutes[name], '/')
    assert.equal(pageUrl(name), '/')
  }
  assert.equal(pageUrl('Discover'), '/')
})

test('existing local screens stay local and existing public Pages links remain available', () => {
  for (const name of ['Settings', 'Notifications', 'Edit Profile', 'Saved', 'Creator Dashboard']) {
    assert.equal(pageUrl(name), '/')
  }
  assert.equal(pageUrl('Pages'), '/pages')
  const source = fs.readFileSync(new URL('../src/nmellow/App.tsx', import.meta.url), 'utf8')
  assert.ok(source.includes("const [active, setActiveView] = useState("))
  assert.ok(source.includes('setActiveView(page)'))
  assert.ok(!source.includes('useSearchParams'))
  assert.ok(!source.includes('navigationView('))
})

test('navigation preserves opaque preview parameters and repeated values, but drops app-scoped view state', () => {
  const current = '?figma-preview=keep&node-id=12%3A34&mode=preview&tag=one&tag=two&_nm_view=Settings&workspace=private-page'
  const result = new URL(pageUrl('Messages', current), 'https://nmellow.invalid')
  assert.equal(result.pathname, '/')
  assert.equal(result.searchParams.get('figma-preview'), 'keep')
  assert.equal(result.searchParams.get('node-id'), '12:34')
  assert.deepEqual(result.searchParams.getAll('tag'), ['one', 'two'])
  assert.equal(result.searchParams.has('_nm_view'), false)
  assert.equal(result.searchParams.has('workspace'), false)
  assert.ok(appUrl('/pages?workspace=new-private', current).includes('workspace=new-private'))
  assert.equal(appUrl('/', '?figma-preview=keep&auth=success', ['auth']), '/?figma-preview=keep')
  assert.throws(() => appUrl('https://outside.invalid'))
  assert.throws(() => appUrl('//outside.invalid'))
})

test('root normalization does not reload or add duplicate root entries', () => {
  const calls = []
  globalThis.window = {
    location: { pathname: '/', search: '?figma-preview=keep', hash: '' },
    history: {
      pushState: (...args) => calls.push(['push', ...args]),
      replaceState: (...args) => calls.push(['replace', ...args]),
    },
  }
  updateAppUrl(pageUrl('People'))
  assert.equal(calls.length, 0)
  window.location.pathname = '/communities/existing'
  updateAppUrl(pageUrl('Explore'))
  assert.equal(calls[0][3], '/?figma-preview=keep')
  updateAppUrl('/communities/new-name', { replace: true })
  assert.equal(calls[1][0], 'replace')
  delete globalThis.window
})
