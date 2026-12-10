import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const source = read('src/nmellow/design-system/tabs.css')
const stylesheet = postcss.parse(source)
const rules = stylesheet.nodes.filter(node => node.type === 'rule' && node.selector.includes('):not(:is('))

test('inactive tab styling changes only background, border paint, and shadow', () => {
  assert.equal(rules.length, 1)
  const declarations = rules[0].nodes.filter(node => node.type === 'decl')
  assert.deepEqual(declarations.map(node => [node.prop, node.value]), [
    ['background', 'transparent'], ['border-color', 'transparent'], ['box-shadow', 'none'],
  ])
  assert.ok(declarations.every(node => node.important), 'Inactive paint must win over legacy hover and soft-surface fills')
})

test('every supported active marker excludes the tab from the inactive rule', () => {
  const selector = rules[0].selector
  assert.ok(selector.includes('):not(:is('))
  for (const active of ['.active', '.selected', "[aria-selected='true']", "[aria-pressed='true']", "[aria-checked='true']", "[aria-current='page']"]) {
    assert.ok(selector.includes(active), active)
  }
  // Inactive matching must not drop away while hovering/focusing/pressing.
  for (const state of [':hover', ':focus', ':active', ':disabled']) assert.ok(!selector.includes(state), state)
})

test('semantic tabs and explicit legacy tab groups share the same rule', () => {
  for (const group of [
    "button[role='tab']", "[role='tablist']", '.nm-tab-group', '.page-tabs',
    '.header-nav', '.mobile-nav', '.message-filter-tabs', '.shared-details-tabs',
    '.creator-date-filters', '.creator-management-tabs', '.notification-dropdown-filters',
    '.create-kind-grid', '.create-choice-group', '.feed-mode-options', '.collection-strip',
    '.settings-system > aside > nav',
  ]) assert.ok(rules[0].selector.includes(group), group)
  assert.ok(!rules[0].selector.includes('button[aria-pressed]'), 'Do not restyle reactions or other unrelated toggle buttons')
  assert.ok(!rules[0].selector.includes('.nm-topic-chip'))
  assert.ok(!rules[0].selector.includes('.profile-manager-card'))
  assert.ok(rules[0].selector.includes('body:has(> #root)'), 'Do not change Payload Admin')
})

test('the tab layer loads after all button paint and the account segment opts in', () => {
  const imports = read('src/app/(frontend)/styles.css')
  assert.ok(imports.indexOf('design-system/tabs.css') > imports.indexOf('design-system/standards.css'))
  assert.ok(imports.indexOf('design-system/tabs.css') > imports.indexOf('primary-buttons.css'))
  assert.match(read('src/profile/ProfileAccountDialog.tsx'), /className="nm-tab-group mb-5/)
})

test('compact tabs use exactly 80 percent of each original vertical metric', () => {
  const tokens = stylesheet.nodes.find(node => node.selector === ':root')
  assert.equal(tokens.nodes.find(node => node.prop === '--nm-tab-height-scale').value, '.8')
  assert.ok(source.includes('calc(var(--nm-tab-base-height) * var(--nm-tab-height-scale))'))
  assert.ok(source.includes('padding-block: calc(var(--nm-tab-base-padding-block) * var(--nm-tab-height-scale)) !important'))
  assert.ok(source.includes('height: var(--nm-tab-target-height) !important'))
  assert.ok(source.includes('min-height: var(--nm-tab-target-height) !important'))
  assert.equal(Number((48 * .8).toFixed(1)), 38.4)
  assert.equal(8 * .8, 6.4)
})

test('compaction never scales fonts, horizontal padding, column gaps, radius or unrelated components', () => {
  const prohibited = /^(font|font-size|font-family|font-weight|width|min-width|max-width|padding|padding-inline|padding-left|padding-right|column-gap|gap|border-radius|transform|zoom)$/
  stylesheet.walkDecls(node => assert.ok(!prohibited.test(node.prop), node.toString()))
  assert.ok(!source.includes('--nm-tabs-height:'), 'Keep the V1.0 unscaled baseline intact')
  assert.ok(!source.includes('--nm-navigation-height:'))
  assert.ok(!source.includes('--nm-button-height:'))
  assert.ok(source.includes('height: auto !important'), 'Wrapped labels must not be clipped to a one-line height')
  assert.ok(source.includes('flex-shrink: 0'), 'Navigation glyphs and collection identity content retain their dimensions')
})
