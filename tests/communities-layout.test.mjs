import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

test('Communities directory fills the shell while creation uses the shared form frame', () => {
  const feature = fs.readFileSync(new URL('../src/community-feature/CommunityFeature.tsx', import.meta.url), 'utf8')
  assert.ok(feature.includes('className="nm-Page w-full space-y-6"'))
  assert.ok(feature.includes('nm-Page nm-form-layout'))
})

test('community search retains the shared SearchBox visual implementation', () => {
  const app = fs.readFileSync(new URL('../src/nmellow/App.tsx', import.meta.url), 'utf8')
  assert.ok(app.includes('<SearchBox className="community-search"'))
  const css = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')
  assert.ok(css.includes('.communities-page { container-type: inline-size; margin: 0; max-width: none;'))
  assert.ok(css.includes('.communities-page .community-header-actions > .community-search'))
  assert.ok(css.includes('width: calc(var(--header-left-track) - 64px)'))
})

test('all Community tabs share one fixed card and horizontal carousel implementation', () => {
  const app = fs.readFileSync(new URL('../src/nmellow/App.tsx', import.meta.url), 'utf8')
  const css = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')
  assert.ok(!app.includes('suggested-community-card'))
  assert.ok(app.includes("{carousel('joined', joinedCommunities"))
  assert.ok(app.includes("{carousel('pending', pendingCommunities"))
  assert.ok(app.includes("{carousel('managed', managedCommunities"))
  assert.ok(app.includes("{carousel('all', filteredAll.slice(0, visibleCount))"))
  assert.match(css, /\.community-carousel \{[^}]*grid-auto-columns: clamp\(275px, calc\(\(100% - var\(--space-40\)\) \/ 5\.3\), 320px\)/)
  assert.match(css, /\.community-carousel \{[^}]*overflow-x: auto;[^}]*overflow-y: hidden;[^}]*scroll-behavior: smooth/)
  assert.match(css, /\.community-card \{[^}]*height: 429px;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-cover \{[^}]*flex: 0 0 128px;[^}]*height: 128px;/)
  assert.match(css, /\.community-card-body \{[^}]*max-width: none;[^}]*padding-bottom: 14px;[^}]*padding-left: 14px;[^}]*padding-right: 14px;[^}]*padding-top: 14px;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-body > :first-child \{ margin-top: 0; \}/)
  assert.match(css, /\.community-card-body > :last-child \{ margin-bottom: 0; \}/)
  assert.ok(!css.includes('.app .community-card-body'))
  assert.match(css, /\.community-card-action \{[^}]*flex: 0 0 auto;[^}]*flex-direction: column;[^}]*flex-wrap: nowrap;[^}]*margin-top: var\(--space-6\);/)
  assert.match(css, /\.community-card-body \{[^}]*align-items: stretch;[^}]*box-sizing: border-box;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-heading \{[^}]*max-width: none;[^}]*width: 100%;/)
  assert.ok(app.includes('<p className="community-card-description">{community.description}</p>'))
  assert.match(css, /\.community-card-description \{[^}]*max-width: none;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-meta \{[^}]*max-width: none;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-action \{[^}]*max-width: none;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-action button \{[^}]*flex: 0 0 auto;[^}]*min-width: 0;[^}]*white-space: nowrap;[^}]*width: 100%;/)
  assert.match(css, /\.community-card-action button:only-child \{ flex: 0 0 auto; width: 100%; \}/)
  assert.match(css, /@media \(max-width: 1279px\) \{[\s\S]*?\.community-carousel \{ grid-auto-columns: clamp\(270px, calc\(\(100% - var\(--space-16\) - var\(--space-16\)\) \/ 3\), 310px\); \}/)
  assert.match(css, /@media \(width < 901px\) \{[\s\S]*?\.community-carousel \{ grid-auto-columns: clamp\(260px, calc\(\(100% - var\(--space-8\)\) \/ 2\.35\), 300px\); \}/)
  assert.match(css, /@media \(width < 600px\) \{[\s\S]*?\.community-carousel \{ gap: var\(--space-6\); grid-auto-columns: clamp\(248px, 82vw, 320px\); \}[\s\S]*?\.community-carousel-controls \{ display: none; \}/)
})

test('community carousels support background-only mouse dragging without replacing native touch scroll', () => {
  const app = fs.readFileSync(new URL('../src/nmellow/App.tsx', import.meta.url), 'utf8')
  const css = fs.readFileSync(new URL('../src/nmellow/index.css', import.meta.url), 'utf8')
  assert.ok(app.includes("event.pointerType !== 'mouse'"))
  assert.ok(app.includes('event.target !== event.currentTarget'))
  assert.ok(app.includes('onPointerDown={event => startCarouselDrag(key, event)}'))
  assert.ok(app.includes('onPointerCancel={event => stopCarouselDrag(key, event)}'))
  assert.match(css, /\.community-carousel \{[^}]*cursor: grab;[^}]*touch-action: pan-x pan-y;/)
  assert.match(css, /\.community-carousel\.is-dragging \{[^}]*cursor: grabbing;[^}]*user-select: none;/)
})
