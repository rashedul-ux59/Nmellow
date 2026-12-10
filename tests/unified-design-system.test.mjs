import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import postcss from 'postcss'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NmButton } from '../src/nmellow/design-system/nm-Button.tsx'
import { NmAuthButton } from '../src/nmellow/design-system/nm-AuthButton.tsx'
import { NmInput, NmTextarea, NmSelect } from '../src/nmellow/design-system/nm-Input.tsx'
import { MiniProfileIcon } from '../src/nmellow/MiniProfileIcon.tsx'
import { avatarGeometry, normalizedIconSize, resolvedAvatarSize } from '../src/nmellow/design-system/geometry.ts'

const root = new URL('../', import.meta.url)
const read = file => fs.readFileSync(new URL(file, root), 'utf8')
const tokens = postcss.parse(read('src/nmellow/design-system/tokens.css'))
const standards = read('src/nmellow/design-system/standards.css')
const values = Object.fromEntries(tokens.nodes.find(n => n.selector === ':root').nodes.filter(n => n.type === 'decl').map(n => [n.prop, n.value]))

test('V1.0 spacing has one exact source and does not retain the old token meanings', () => {
  const scale = { 0: 0, 1: 2, 2: 4, 3: 6, 4: 8, 5: 10, 6: 12, 8: 16, 10: 20, 12: 24, 16: 32, 20: 40, 24: 48, 28: 56, 32: 64, 40: 80, 48: 96 }
  for (const [key, value] of Object.entries(scale)) assert.equal(values[`--space-${key}`], `${value}px`)
  postcss.parse(read('src/nmellow/index.css')).walkDecls(d => assert.ok(!/^--space-\d+$/.test(d.prop), 'No conflicting legacy scale'))
})

test('layout and form arithmetic follows 1728 / 860 / 812 / 394 without capping multi-column pages', () => {
  assert.equal(values['--nm-shell-max'], '1728px')
  assert.equal(values['--nm-content-max'], '860px')
  assert.equal(values['--nm-form-inner'], '812px')
  assert.equal(values['--nm-field-max'], '394px')
  assert.equal(24 + 394 + 24 + 394 + 24, 860)
  assert.match(standards, /repeat\(2, minmax\(0, var\(--nm-field-max\)\)\)/)
  assert.match(standards, /max-width: var\(--nm-shell-max\)/)
  assert.match(standards, /justify-content: flex-start/)
})

test('all specified typography sizes and line heights are centralized', () => {
  for (const [name, size, line] of [
    ['text-xs',12,18],['text-sm',14,20],['text-md',16,24],['text-lg',18,28],
    ['heading-xs',20,28],['heading-sm',24,32],['heading-md',28,36],['heading-lg',32,40],['heading-xl',40,48],
    ['display-sm',48,56],['display-lg',64,72],
  ]) {
    assert.equal(values[`--nm-${name}`], `${size}px`)
    assert.equal(values[`--nm-${name}-line`], `${line}px`)
  }
  assert.equal(values['--nm-field-label-gap'], 'var(--space-5)')
  assert.equal(values['--nm-field-padding-inline'], '14px')
  assert.equal(values['--nm-field-padding-block'], 'var(--space-6)')
  assert.equal(values['--nm-field-gap'], 'var(--space-10)')
  assert.equal(values['--nm-field-column-gap'], 'var(--space-12)')
  assert.equal(values['--nm-textarea-min'], '120px')
  assert.ok(!read('src/nmellow/design-system/tokens.css').includes('#'), 'Existing palette is reused, never replaced')
})

test('button variants and sizes retain native props, loading semantics, and intentional roles', () => {
  for (const variant of ['primary', 'secondary', 'outline', 'ghost', 'destructive', 'icon', 'authentication']) {
    for (const size of ['xs', 'sm', 'md', 'lg', 'xl', 'icon', 'icon-lg']) {
      const html = renderToStaticMarkup(createElement(NmButton, { variant, size, type: 'submit', form: 'existing-form', 'aria-label': 'Existing action' }, 'Save'))
      assert.ok(html.includes(`data-nm-button-variant="${variant}"`))
      assert.ok(html.includes(`data-nm-button-size="${size}"`))
      assert.ok(html.includes('form="existing-form"'))
      assert.ok(html.includes('aria-label="Existing action"'))
    }
  }
  const html = renderToStaticMarkup(createElement(NmAuthButton, { loading: true }, 'Working'))
  assert.ok(html.includes('disabled=""'))
  assert.ok(html.includes('aria-busy="true"'))
  assert.ok(html.includes('nm-AuthButton'))
  assert.ok(html.includes('data-nm-button-size="lg"'))
  assert.ok(renderToStaticMarkup(createElement(NmButton, { type: 'submit' }, 'Save')).includes('data-nm-button-size="lg"'))
  assert.match(read('src/nmellow/primary-buttons.css'), /--nm-primary-icon-background: var\(--navy\)/)
})

test('input, textarea, and select forward validation and leave special controls native', () => {
  for (const Component of [NmInput, NmTextarea, NmSelect]) {
    const html = renderToStaticMarkup(createElement(Component, { id: 'original-id', required: true, disabled: true, invalid: true, 'aria-describedby': 'original-help', defaultValue: '' }))
    assert.ok(html.includes('id="original-id"'))
    assert.ok(html.includes('aria-invalid="true"'))
    assert.ok(html.includes('aria-describedby="original-help"'))
    assert.ok(html.includes('required=""'))
    assert.ok(html.includes('disabled=""'))
  }
  for (const type of ['checkbox','radio','range','file','hidden','color','date']) {
    const html = renderToStaticMarkup(createElement(NmInput, { type }))
    assert.ok(!html.includes('class="nm-Input"'))
  }
  assert.match(standards, /message-composer textarea\.nm-Textarea/)
  assert.ok(!standards.includes('height: auto !important'), 'Composer auto-grow inline heights must work')
})

test('all app standard text entry consumes the shared primitives, with explicit specialist exceptions', () => {
  const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(directory, e.name)) : e.name.endsWith('.tsx') ? [path.join(directory,e.name)] : [])
  const allowed = new Set(['checkbox','radio','range','file','hidden','color','date','time','datetime-local','month','week'])
  for (const directory of ['src/nmellow','src/profile','src/page-feature','src/community-feature','src/security']) {
    for (const file of walk(fileURLToPath(new URL(directory, root)))) {
      if (file.includes('/design-system/')) continue
      const source = fs.readFileSync(file, 'utf8')
      const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      const visit = node => {
        if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
          const tag = node.tagName.getText(tree)
          assert.notEqual(tag, 'textarea', file)
          assert.notEqual(tag, 'select', file)
          if (tag === 'input') {
            const attr = node.attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText(tree) === 'type')
            const type = attr?.initializer && ts.isStringLiteral(attr.initializer) ? attr.initializer.text : ''
            let otp = false
            for (let p = node.parent; p && !ts.isSourceFile(p); p = p.parent) if (ts.isJsxElement(p) && p.openingElement.getText(tree).includes('className="code-inputs"')) otp = true
            assert.ok(allowed.has(type) || otp, file)
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(tree)
    }
  }
})

test('every avatar geometry and entity preserves branding while adopting V1.0 sizes', () => {
  assert.deepEqual(Object.values(avatarGeometry).map(v => [v.size, v.radius]), [[32,10],[40,12],[48,12],[56,16],[64,16],[80,20]])
  for (const size of Object.keys(avatarGeometry)) {
    const html = renderToStaticMarkup(createElement(MiniProfileIcon, { size, shape: 'circle', entityType: 'organization', initials: 'ORIGINAL' }))
    assert.ok(html.includes(`data-avatar-size="${size}"`))
    assert.ok(html.includes('data-avatar-shape="circle"'))
    assert.ok(html.includes('ORIGINAL'))
  }
  assert.equal(resolvedAvatarSize('context', 'avatar sm'), 'xs')
  assert.equal(resolvedAvatarSize('context', 'h-14 text-sm'), 'lg')
  assert.equal(normalizedIconSize(17), 16)
  assert.equal(normalizedIconSize(23), 24)
})

test('responsive and accessibility rules preserve approved exceptions in all five bands', () => {
  const source = read('src/nmellow/design-system/tokens.css')
  assert.ok(source.includes('768px <= width < 1024px'))
  assert.ok(source.includes('width < 768px'))
  assert.ok(standards.includes('width < 600px'))
  assert.ok(standards.includes('forced-colors'))
  assert.ok(standards.includes('prefers-reduced-motion'))
  assert.ok(standards.includes('var(--nm-touch-target)'))
  assert.ok(postcss.parse(standards).nodes.some(node => node.type === 'rule' &&
    node.selector.includes('.nm-form-layout .nm-panel > div:has(> .nm-Button)') &&
    node.nodes.some(declaration => declaration.prop === 'flex-wrap' && declaration.value === 'wrap')),
  'Form action rows must wrap before large review buttons overflow on narrow screens')
  assert.ok(standards.includes('max(var(--nm-touch-target), var(--nm-control-min-height, 0px))'), 'Mobile touch floors cannot shrink 48px navigation or tabs')
  assert.ok(standards.includes("[role='tablist']"))
  assert.ok(standards.includes('.cover-image-container { width: 100%; max-width: 100%; min-width: 0; }'))
  assert.match(read('src/nmellow/soft-surfaces.css'), /Intentional design-system exception/)
  assert.match(read('src/nmellow/topic-chips.css'), /background: transparent/)
  assert.match(read('AGENTS.md'), /nmellow Unified Design System V1.0/)
  const legacyActions = postcss.parse(standards).nodes.find(node =>
    node.type === 'rule' && node.selector.includes('.security-dialog footer .primary'))
  assert.ok(legacyActions.selector.endsWith(':not(.nm-Button)'), 'Legacy action geometry must never resize shared buttons')
})
