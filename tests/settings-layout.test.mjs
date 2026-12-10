import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const surfaces = fs.readFileSync(new URL('../src/nmellow/soft-surfaces.css', import.meta.url), 'utf8')
const layout = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')

test('Settings navigation stays outside the shared soft-surface inventory', () => {
  const root = postcss.parse(surfaces)
  root.walkRules(rule => {
    if (rule.nodes.some(n => n.prop === 'background' && n.value === 'var(--nm-soft-surface)')) {
      assert.ok(!rule.selector.includes('.settings-layout > aside'))
      assert.ok(!rule.selector.includes('.settings-system'))
    }
  })
  assert.ok(surfaces.includes('nav button:not(.active):where(:hover, :active, :focus-visible)'))
  assert.ok(surfaces.includes('Intentional design-system exception'))
})

test('Settings fills its parent with a flexible content track and responsive categories', () => {
  const rules = []
  postcss.parse(layout).walkRules(rule => rules.push(rule))
  const desktop = rules.find(r => r.selector === '.settings-system')
  const values = Object.fromEntries(desktop.nodes.map(n => [n.prop, n.value]))
  assert.equal(values['max-width'], 'none')
  assert.equal(values.width, '100%')
  assert.ok(values['grid-template-columns'].includes('minmax(0, 1fr)'))
  assert.ok(layout.includes('.settings-system > aside nav { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr))'))
})
