import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const css = fs.readFileSync(new URL('../src/nmellow/soft-surfaces.css', import.meta.url), 'utf8')
const legacy = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')

test('feed dropdown and topic list rows have explicit transparent defaults and teal selection', () => {
  assert.ok(css.includes('.feed-topic-section .topic-name-button'))
  assert.ok(css.includes('.feed-topic-section .subtopic-list > label'))
  assert.ok(css.includes("[aria-label='Search topics and subtopics suggestions']"))
  assert.ok(css.includes(':has(input:checked)'))
  const root = postcss.parse(css)
  root.walkRules(rule => {
    if (rule.nodes.some(n => n.prop === 'background' && n.value === 'var(--nm-soft-surface)')) {
      assert.ok(!rule.selector.includes('.feed-menu > button'))
      assert.ok(!rule.selector.includes('.selected-topic-row > button,'))
    }
  })
})

test('More Controls uses balanced even-pixel V1.0 spacing tokens', () => {
  let values
  postcss.parse(legacy).walkRules(rule => {
    if (rule.selector === '.feed-more-controls') values = Object.fromEntries(rule.nodes.map(n => [n.prop, n.value]))
  })
  assert.equal(values.padding, 'var(--space-5) var(--space-4)')
  assert.equal(values.border, '0')
  assert.equal(values['align-items'], 'center')
})
