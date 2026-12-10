import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const app = read('src/nmellow/App.tsx')
const stylesheet = postcss.parse(read('src/nmellow/index.css'))
const declarations = selector => Object.fromEntries(
  stylesheet.nodes
    .filter(node => node.type === 'rule' && node.selector === selector)
    .flatMap(node => node.nodes.filter(child => child.type === 'decl').map(child => [child.prop, child.value])),
)

test('messages keeps equal grid gaps and an 860px middle track without a right divider', () => {
  const page = declarations('.messages-page')
  const contact = declarations('.contact-preview')
  assert.equal(page.gap, 'var(--major-gap)')
  assert.equal(page['grid-template-columns'], 'var(--layout-side-track) minmax(0, var(--main-content)) var(--layout-side-track)')
  assert.equal(contact['border-left'], undefined)
  assert.equal(contact['padding-left'], undefined)
})

test('contact identity and actions use a default NmCard above standard-spaced shared tabs', () => {
  assert.match(app, /<NmCard className="contact-summary">/)
  assert.match(app, /<MiniProfileIcon entityType=\{selected\.group \? "group" : "user"\} size="xl"/)
  assert.match(app, /<\/NmCard>\s*<div className="shared-details-tabs"/)
  assert.equal(declarations('.contact-summary').gap, 'var(--space-4)')
  assert.equal(declarations('.contact-preview h2').margin, '0')
  assert.equal(declarations('.contact-summary > p').margin, '0')
  assert.equal(declarations('.contact-actions')['flex-wrap'], 'nowrap')
  assert.equal(declarations('.shared-details-tabs')['margin-top'], 'var(--nm-card-default-section)')
})

test('composer textarea owns horizontal growth while controls retain fixed vertical geometry', () => {
  const composer = declarations('.message-composer')
  const controls = declarations('.composer-control-row')
  const textarea = declarations('.message-composer textarea')
  assert.equal(composer['align-items'], 'flex-end')
  assert.equal(composer.gap, 'var(--space-5)')
  assert.equal(controls['align-self'], 'flex-end')
  assert.equal(controls['align-items'], 'center')
  assert.equal(controls.height, 'calc(var(--nm-field-height) + var(--stroke-hairline) + var(--stroke-hairline))')
  assert.equal(controls.flex, '0 0 auto')
  assert.equal(textarea.flex, '1')
  assert.equal(textarea['min-width'], '0')
  assert.equal(textarea['max-width'], 'none')
  const maxWidth = stylesheet.nodes.find(node => node.type === 'rule' && node.selector === '.message-composer textarea').nodes.find(node => node.prop === 'max-width')
  assert.ok(maxWidth.important, 'Composer-only width override must beat the shared 394px field cap')
  assert.equal(textarea['max-height'], '240px')
})
