import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MiniProfileIcon } from '../src/nmellow/MiniProfileIcon.tsx'

test('every entity uses one component and one silhouette, without changing branding', () => {
  for (const entityType of ['user', 'page', 'community', 'organization', 'business', 'creator', 'group', 'other']) {
    const html = renderToStaticMarkup(createElement(MiniProfileIcon, {
      entityType, size: 'context', className: 'existing-brand',
      children: createElement('span', { 'data-brand': 'preserved' }, 'ACME'),
    }))
    assert.ok(html.includes(`data-entity-type="${entityType}"`))
    assert.ok(html.includes('data-mini-size="context"'))
    assert.ok(html.includes('existing-brand'))
    assert.ok(html.includes('data-brand="preserved"'))
    assert.ok(html.includes('ACME'))
    assert.ok(!html.includes('border-radius:'))
  }
})

test('initials are preserved and fallback text is never a generic replacement logo', () => {
  const html = renderToStaticMarkup(createElement(MiniProfileIcon, { name: 'Original Brand', initials: 'OB', entityType: 'organization' }))
  assert.ok(html.includes('OB'))
  assert.ok(!html.includes('<svg'))
  assert.ok(!html.includes('<img'))
})

test('existing logo/image content is passed through without changing its source', () => {
  const html = renderToStaticMarkup(createElement(MiniProfileIcon, {
    entityType: 'business', size: 'context',
    children: createElement('img', { src: '/original-business-logo.svg', alt: 'Original business logo' }),
  }))
  assert.ok(html.includes('src="/original-business-logo.svg"'))
  assert.ok(html.includes('alt="Original business logo"'))
  assert.ok(!html.includes('<svg'))
})

test('V1.0 uses the explicit size/radius table without entity-specific silhouettes', () => {
  const css = fs.readFileSync(new URL('../src/nmellow/mini-profile-icon.css', import.meta.url), 'utf8')
  assert.ok(css.includes('--nm-avatar-radius: var(--nm-avatar-md-radius)'))
  assert.ok(!css.includes('[data-entity-type='))
  assert.ok(!css.includes('.avatar.xl'))
  for (const size of ['xs', 'sm', 'md', 'lg', 'xl', '2xl']) assert.ok(css.includes(`[data-avatar-size='${size}']`))
  assert.ok(css.includes("[data-avatar-shape='circle']"))
})
