import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const source = read('src/nmellow/header.css')
const stylesheet = postcss.parse(source)
const appRule = stylesheet.nodes.find(node => node.type === 'rule' && node.selector === ':root body:has(> #root) .app')
const values = Object.fromEntries(appRule.nodes
  .filter(node => node.type === 'decl')
  .map(node => [node.prop, node.value]))
const tabs = read('src/nmellow/design-system/tabs.css')

test('header geometry has one independent source and no body-layout dependencies', () => {
  const imports = read('src/app/(frontend)/styles.css')
  assert.ok(imports.indexOf('header.css') > imports.indexOf('design-system/tabs.css'))
  assert.ok(!source.includes('.page-grid'))
  for (const dependency of [
    '--nm-shell-max', '--nm-page-gutter', '--nm-content-max',
    '--page-outer', '--main-content', '--layout-side-track',
    '--major-gap', '--content-max', '--space-', '--nm-header-',
  ]) assert.ok(!source.includes(dependency), dependency)
  assert.match(read('src/nmellow/design-system/standards.css'), /Header layout is owned by header\.css/)
})

test('desktop columns independently reproduce the body geometry', () => {
  assert.equal(values['--nmellow-header-frame-height'], '92px')
  assert.equal(values['--nmellow-header-shell-max'], '1728px')
  assert.equal(values['--nmellow-header-gutter'], '32px')
  assert.equal(values['--nmellow-header-column-gap'], '32px')
  assert.equal(values['--nmellow-header-center-width'], '860px')
  assert.equal(values['--nmellow-header-logo-size'], '48px')
  assert.equal(values['--nmellow-header-search-height'], '48px')
  assert.equal(values['--nmellow-header-search-max'], '306px')
  assert.equal(860 / 5, 172)
  assert.match(source, /minmax\(0, 1fr\)\s+var\(--nmellow-header-center-width\)\s+minmax\(0, 1fr\)/)
  assert.match(source, /grid-template-rows: 1fr var\(--nmellow-header-search-height\) 1fr/)
  assert.match(source, /\.header-nav \{[\s\S]*grid-row: 2 \/ -1/)
  assert.match(source, /\.header-nav > button \{[\s\S]*height: 100% !important/)
  assert.ok(!tabs.includes(':root body:has(> #root) .header-nav > button {'), 'Shared tab geometry must not own header sizing')
})

test('header owns five explicit responsive bands and safe compact layouts', () => {
  assert.match(source, /@media \(width >= 1728px\)/)
  assert.match(source, /@media \(1280px <= width < 1728px\)/)
  assert.match(source, /@media \(1024px <= width < 1280px\)/)
  assert.match(source, /@media \(600px <= width < 901px\)/)
  assert.match(source, /@media \(width < 600px\)/)
  assert.equal(values['--nmellow-header-small-left'], '232px')
  assert.equal(values['--nmellow-header-small-right'], '190px')
  assert.equal(values['--nmellow-header-mobile-height'], '112px')
  assert.match(source, /--nmellow-header-small-left: clamp\(208px, 24\.2vw, 232px\)/)
  assert.match(source, /grid-template-rows:\s*var\(--nmellow-header-logo-size\)\s*var\(--nmellow-header-search-height\)/)
  assert.match(source, /@media \(width < 600px\)[\s\S]*\.header-nav \{\s*display: none;/)
  assert.match(source, /@media \(600px <= width < 901px\)[\s\S]*\.mobile-nav \{[\s\S]*left: var\(--nmellow-header-gutter\)/)
})

test('inactive header hover matches Post React without changing active tabs or icon/text feedback', () => {
  let hover
  stylesheet.walkRules(rule => {
    if (rule.selector.includes('.header-nav > button:not(:is(')) hover = rule
  })
  assert.ok(hover)
  assert.equal(hover.parent.params, '(hover: hover)')
  for (const marker of ['.active', '.selected', "[aria-selected='true']", "[aria-pressed='true']", "[aria-checked='true']", "[aria-current='page']"]) {
    assert.ok(hover.selector.includes(marker), marker)
  }
  assert.ok(hover.selector.includes(":hover:where(:not(:disabled):not([aria-disabled='true']))"))
  assert.deepEqual(hover.nodes.filter(node => node.type === 'decl').map(node => [node.prop, node.value, !!node.important]), [
    ['background-color', 'var(--interactive-hover-bg)', true],
    ['border-radius', 'var(--radius-sm)', false],
  ])
  const legacy = read('src/nmellow/index.css')
  assert.match(legacy, /\.interaction-row button \{[^}]*border-radius: var\(--radius-sm\)/)
  assert.match(legacy, /\.interaction-row button:hover[^}]*background: var\(--interactive-hover-bg\)/)
  assert.ok(tabs.includes('background: transparent !important'), 'Other inactive tab groups remain protected')
})

test('App Menu title is flush to the top with the eyebrow on the right and no subtitle', () => {
  const app = read('src/nmellow/App.tsx')
  assert.match(app, /className="header-essential-menu popover" role="menu"><header><strong>Explore nmellow<\/strong><span>APP MENU<\/span><\/header>/)
  const css = postcss.parse(read('src/nmellow/index.css'))
  const header = css.nodes.find(node => node.selector === '.header-essential-menu > header')
  assert.equal(header.nodes.find(node => node.prop === 'align-items').value, 'flex-start')
  assert.equal(header.nodes.find(node => node.prop === 'justify-content').value, 'space-between')
})

test('App Menu and profile menu share the Notifications popover radius', () => {
  const css = postcss.parse(read('src/nmellow/index.css'))
  const cards = ['.header-essential-menu', '.profile-account-menu', '.notification-dropdown']
  for (const card of cards) {
    const radii = []
    css.walkRules(rule => {
      if (rule.selectors.includes(card)) rule.walkDecls('border-radius', decl => radii.push(decl.value))
    })
    assert.deepEqual(radii, ['14px'], card)
  }
})

test('profile menu is ten percent wider without losing viewport constraints and its pill is top-aligned', () => {
  const css = postcss.parse(read('src/nmellow/index.css'))
  const rules = []
  css.walkRules('.profile-account-menu', rule => { if (rule.selector === '.profile-account-menu') rules.push(rule) })
  assert.equal(rules[0].nodes.find(node => node.prop === 'width').value, 'min(407px, calc(100vw - var(--page-outer) - var(--page-outer)))')
  assert.equal(rules[1].nodes.find(node => node.prop === 'width').value, 'auto')
  const badge = css.nodes.filter(node => node.selectors?.includes('.profile-account-header > b'))
  const properties = Object.fromEntries(badge.flatMap(rule => rule.nodes.map(node => [node.prop, node.value])))
  assert.equal(properties['border-radius'], 'var(--radius-full)')
  assert.equal(properties['align-self'], 'flex-start')
})

test('just the four profile settings actions reuse the App Menu button and its surface', () => {
  const app = read('src/nmellow/App.tsx')
  const [, actions] = app.match(/<section className="profile-settings-grid">([\s\S]*?)<\/section>/)
  const buttons = [...actions.matchAll(/<HeaderButton className="header-menu-card" role="menuitem" [^\n]*?<strong>([^<]+)<\/strong><\/HeaderButton>/g)]
  assert.deepEqual(buttons.map(button => button[1]), ['Settings', 'Feed Controls', 'Help & Support', 'Report a Problem'])
  const css = postcss.parse(read('src/nmellow/index.css'))
  const shared = '.app :is(.header-essential-menu, .profile-settings-grid) .header-menu-card'
  for (const state of ['', ":hover:where(:not(:disabled):not([aria-disabled='true']))", ':focus-visible']) {
    assert.ok(css.nodes.some(node => node.selector === shared + state), state)
  }
})
