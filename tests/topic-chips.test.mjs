import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const chips = fs.readFileSync(new URL('../src/nmellow/topic-chips.css', import.meta.url), 'utf8')
const surfaces = fs.readFileSync(new URL('../src/nmellow/soft-surfaces.css', import.meta.url), 'utf8')

test('chip standard derives its exact geometry and palette from the original feed label', () => {
  const values = {}
  postcss.parse(chips).walkDecls(decl => { if (decl.prop.startsWith('--nm-topic-')) values[decl.prop] = decl.value })
  assert.equal(values['--nm-topic-background'], 'var(--surface-muted)')
  assert.equal(values['--nm-topic-radius'], 'var(--topic-radius)')
  assert.equal(values['--nm-topic-padding-block'], '4px')
  assert.equal(values['--nm-topic-padding-inline'], '8px')
  assert.equal(values['--nm-topic-font-size'], 'var(--type-meta-size)')
  assert.equal(values['--nm-topic-line-height'], 'var(--type-meta-line)')
})

test('chip coverage is semantic and keeps selection rows and other tags out', () => {
  for (const selector of ['.post-topic-labels > span', '.create-topic-chips > button', '.create-suggested-topics button', '.community-card-heading small', "input[aria-label='Interests']", '.preference-topic-add']) assert.ok(chips.includes(selector))
  assert.ok(!chips.includes('.subtopic-list > label'))
  assert.ok(!chips.includes('.post-tags button'))
  assert.ok(chips.includes("button[aria-selected='true'] > span > strong"))
})

test('Create selectors reuse soft-surface tokens without changing the publishing control', () => {
  for (const selector of ['.create-kind-grid > button', '.create-popup .create-media-action', '.create-choice-group > button', '.create-popup .add-poll-option']) assert.ok(surfaces.includes(selector))
  assert.ok(!surfaces.includes('.create-post-footer .publish'))
})
