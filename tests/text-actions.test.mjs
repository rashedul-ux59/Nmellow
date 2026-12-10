import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'
import ts from 'typescript'

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('See all, View all, and View profile buttons opt into colour-only interaction', () => {
  const source = read('src/nmellow/App.tsx')
  const ast = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const text = node => ts.isJsxText(node) ? node.text : ts.isJsxElement(node) || ts.isJsxFragment(node) ? node.children.map(text).join(' ') : ''
  let count = 0
  const visit = node => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(ast) === 'button') {
      const attributes = node.openingElement.attributes.properties
      const value = name => attributes.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(ast) === name)?.initializer
      const label = node.children.map(text).join(' ').replace(/\s+/g, ' ').trim()
      const title = value('title')
      if (/^(?:See all(?: profiles| notifications)?|View all|View profile)$/i.test(label) || (title && ts.isStringLiteral(title) && /^View profile$/i.test(title.text))) {
        const className = value('className')
        assert.ok(className && ts.isStringLiteral(className) && className.text.split(/\s+/).includes('nm-text-action'), label)
        count++
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(count, 15)
})

test('text actions suppress surfaces and halos without changing geometry or focus outlines', () => {
  const root = postcss.parse(read('src/nmellow/soft-surfaces.css'))
  const rules = []
  root.walkRules(rule => { if (rule.selector.includes('.nm-text-action')) rules.push(rule) })
  assert.equal(rules.length, 4)
  for (const rule of rules) {
    for (const node of rule.nodes.filter(node => node.type === 'decl')) {
      assert.ok(!/^(?:padding|margin|font|width|height|border-radius|outline)(?:-|$)/.test(node.prop), node.toString())
    }
  }
  const hover = rules.find(rule => rule.selector.includes(':is(:hover, :active, :focus-visible)'))
  assert.ok(hover.selector.includes(":not(:disabled):not([aria-disabled='true'])"))
  assert.deepEqual(Object.fromEntries(hover.nodes.map(node => [node.prop, node.value])), {
    background: 'transparent', 'border-color': 'transparent', 'box-shadow': 'none', color: 'var(--teal-bright)',
  })
  assert.ok(rules.some(rule => rule.nodes.some(node => node.prop === '--nm-icon-halo' && node.value === '0')))
})
