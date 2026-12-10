import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const css = fs.readFileSync(new URL('../src/nmellow/primary-buttons.css', import.meta.url), 'utf8')

test('primary paint never changes existing geometry or typography', () => {
  const geometry = /^(?:display|position|width|height|min-height|padding|margin|gap|font(?:-.+)?|line-height|border-radius|border-width|transform)$/
  postcss.parse(css).walkDecls(d => assert.equal(geometry.test(d.prop), false, d.toString()))
})

test('Light icon halo has primary contrast while Dark keeps the existing halo', () => {
  assert.ok(css.includes('--nm-primary-icon-background: var(--navy)'))
  assert.ok(css.includes("--nm-primary-icon-background: var(--icon-hover-background)"))
  assert.ok(css.includes('--nm-icon-ink: var(--nm-primary-foreground)'))
  assert.ok(css.includes('--nm-button-hover-foreground: var(--nm-primary-foreground)'))
})

test('primary inventory is explicit and keeps lower-emphasis and semantic controls out', () => {
  for (const selector of ['.floating-create', '.create-post-footer .publish', '.settings-form-grid > footer button:last-child', '.community-card-action .primary', '.sidebar-person-actions .confirm-request', '.bg-nm-primary']) assert.ok(css.includes(selector))
  for (const exception of ['.destructive', '.bg-nm-danger-bg', '.bg-transparent', '.nm-topic-chip', "[role='option']", "[role='tab']"]) assert.ok(css.includes(exception))
  assert.ok(css.includes(':focus-visible'))
  assert.ok(css.includes("[aria-disabled='true']"))
})
