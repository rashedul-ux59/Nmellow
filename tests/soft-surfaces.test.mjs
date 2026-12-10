import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const css = fs.readFileSync(new URL('../src/nmellow/soft-surfaces.css', import.meta.url), 'utf8')
const root = postcss.parse(css)

test('soft surfaces use the approved App Menu values in both themes', () => {
  for (const value of ['rgba(30, 55, 65, .035)', 'rgba(30, 55, 65, .065)', 'rgba(255, 255, 255, .045)', 'rgba(255, 255, 255, .075)', 'var(--nm-button-radius)', '180ms ease-out']) assert.ok(css.includes(value))
  const menu = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')
  assert.ok(menu.includes('--menu-item-surface: var(--nm-soft-surface)'))
})

test('soft surfaces never change layout, type, spacing or form controls', () => {
  const geometry = /^(display|position|width|height|min-height|padding|margin|gap|font|font-size|line-height)$/
  root.walkDecls(decl => assert.equal(geometry.test(decl.prop), false, decl.toString()))
  assert.ok(css.includes(':not(.primary, .destructive, .switch, .settings-switch, .nm-text-selector, .feed-select, [role=\'switch\'])'))
  assert.ok(!css.includes('input {'))
  assert.ok(!css.includes('select {'))
})

test('selected, keyboard, disabled, danger and reduced-motion states remain explicit', () => {
  for (const state of ['[aria-selected=', '[aria-pressed=', ':focus-visible', ':disabled', "[aria-disabled='true']", '--danger', 'prefers-reduced-motion', "data-reduced-motion='true'"]) assert.ok(css.includes(state), state)
  assert.ok(css.includes(':where(body:has(> #root))'), 'never styles Payload Admin')
})
