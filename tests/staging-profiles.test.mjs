import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StagingProfileEditor } from '../src/nmellow/social/StagingProfileEditor.tsx'
import { createSocialProfileClient } from '../src/nmellow/social/profileClient.ts'
import { StagingPeople } from '../src/nmellow/social/StagingPeople.tsx'

const publicId = 'NM-123456'
const id = '7287e90b-2cde-4ece-81c2-4e0a221d70c9'
const renderEditor = (kind, profile) => renderToStaticMarkup(createElement(StagingProfileEditor, {
  kind, profile, client: createSocialProfileClient(publicId, () => { throw new Error('Render must not fetch') }),
  onSaved: () => {}, onClose: () => {}, onInvalidSession: () => {},
}))

test('staging profile setup uses the V1 fields and defaults to private', () => {
  const create = renderEditor('Business')
  assert.match(create, /Business name/)
  assert.match(create, /Business category/)
  assert.match(create, /<option value="private" selected="">Private/)
  assert.match(create, /Create profile/)
  assert.doesNotMatch(create, /Set up payments|Start verification|Replace photo/)
})

test('the staging editor renders saved profile details, privacy and image controls', () => {
  const edit = renderEditor('Creator', {
    publicId, id, kind: 'Creator', displayName: 'Staging Creator', username: 'staging.creator',
    bio: 'A saved Worker record', category: 'Writing', links: [{ label: 'Work', url: 'https://example.com/work' }],
    visibility: 'public', discoverable: true, photoUrl: null, coverUrl: null,
  })
  assert.match(edit, /value="staging\.creator"/)
  assert.match(edit, /<option value="shown" selected="">Discoverable/)
  assert.match(edit, /Upload photo/)
  assert.match(edit, /Upload cover/)
  assert.match(edit, /Save profile/)
})

test('staging People starts in directory loading state without rendering substitute profiles or actions', () => {
  const markup = renderToStaticMarkup(createElement(StagingPeople, {
    memberId: publicId, onProfiles: () => {}, onInvalidSession: () => {},
  }))
  assert.match(markup, /aria-label="People sections"/)
  assert.match(markup, /aria-pressed="true"[^>]*>Discover/)
  assert.match(markup, /Name or username/)
  assert.match(markup, /Loading people/)
  assert.doesNotMatch(markup, /No discoverable profiles|Follow @|Connect with @/)
})
