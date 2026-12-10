import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

test('Home removes only the right sidebar internal inset, not column geometry', () => {
  const root = postcss.parse(fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8'))
  let match
  root.walkRules(rule => { if (rule.selector === '.page-grid.home-layout > .right-sidebar') match = rule })
  assert.ok(match)
  assert.deepEqual(Object.fromEntries(match.nodes.map(n => [n.prop, n.value])), {
    'border-left-width': '0', 'padding-left': '0',
  })
})

test('Home community headers reuse the right sidebar heading layout and actions', () => {
  const app = fs.readFileSync(new URL('../src/nmellow/App.tsx', import.meta.url), 'utf8')
  assert.ok(app.includes('<div className="sidebar-heading right-heading"><h2>My Communities</h2><button className="nm-text-action" onClick={() => onSelect(\'Communities\')}>See all</button></div>'))
  assert.ok(app.includes('<div className="sidebar-heading sidebar-section-heading right-heading"><h2>Suggested Communities</h2><button className="nm-text-action" onClick={() => onSelect(\'Communities\')}>See all</button></div>'))
})

test('Suggested Community rows preserve the outer hover while keeping the nested content transparent', () => {
  const css = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')
  const buttons = fs.readFileSync(new URL('../src/nmellow/buttons.css', import.meta.url), 'utf8')
  assert.ok(css.includes('.sidebar-suggestion:hover { background: var(--surface-muted); }'))
  assert.match(buttons, /\.sidebar-suggestion \.suggestion-details \{\s*--nm-button-hover-background: transparent;\s*\}/)
})

test('community list hover is preserved while section headers do not receive shaded hover paint', () => {
  const root = postcss.parse(fs.readFileSync(new URL('../src/nmellow/buttons.css', import.meta.url), 'utf8'))
  let hover
  root.walkRules(rule => {
    if (rule.selector.includes('.sidebar-suggestion,') && rule.selector.includes(':hover:where')) hover = rule
  })
  assert.ok(hover)
  for (const selector of ['.sidebar-groups > button', '.sidebar-person-row']) {
    assert.ok(hover.selector.includes(selector))
  }
  for (const selector of ['.right-heading', '.section-row', '.community-section > header']) {
    assert.ok(!hover.selector.includes(selector))
  }
  assert.equal(hover.parent.params, '(hover: hover)')
  assert.deepEqual(Object.fromEntries(hover.nodes.map(node => [node.prop, node.value])), {
    'background-color': 'var(--interactive-hover-bg)',
    'border-color': 'var(--accent-border)',
    color: 'var(--interactive-hover-text)',
    'box-shadow': 'none',
  })
})

test('text dropdown selectors remain an explicit exception to surface buttons', () => {
  const css = fs.readFileSync(new URL('../src/nmellow/soft-surfaces.css', import.meta.url), 'utf8')
  assert.ok(css.includes('.nm-text-selector, .feed-select, [role='))
  assert.ok(css.includes('--nm-button-hover-background: transparent'))
  assert.ok(css.includes('--nm-button-active-background: transparent'))
  assert.ok(css.includes("[aria-expanded='true']"))
})
