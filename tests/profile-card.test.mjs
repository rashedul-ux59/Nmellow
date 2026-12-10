import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import postcss from 'postcss'

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('sidebar profile retains its 14px insets and white initials without extra space under the avatar', () => {
  const root = postcss.parse(read('src/nmellow/index.css'))
  const values = selector => {
    let rule
    root.walkRules(node => { if (node.selector === selector) rule = node })
    assert.ok(rule)
    return Object.fromEntries(rule.nodes.filter(node => node.type === 'decl').map(node => [node.prop, node.value]))
  }
  assert.equal(values('.profile-details').padding, '14px')
  assert.equal(values('.profile-details')['--profile-details-inset'], '14px')
  assert.equal(values('.profile-details')['padding-block-start'], 'calc(var(--profile-avatar-size) / 2 + var(--space-2))')
  assert.equal(values('.profile-details .avatar.xl').color, '#FFFFFF')
  assert.equal(values('.profile-details .avatar.xl').position, 'absolute')
  assert.equal(values('.profile-details .avatar.xl').transform, 'translateY(-50%)')
  assert.equal(values('.profile-details h2').margin, '0 0 var(--space-2)')
  assert.ok(!root.nodes.some(node => node.selector === '.profile-details::before'))
  assert.equal(values('.cover-image-container').overflow, 'hidden')
  assert.equal(values('.cover-image-container > img')['object-fit'], 'cover')
})

test('homepage profile cover is static artwork with no editing entry point', () => {
  const app = read('src/nmellow/App.tsx')
  const sidebar = app.slice(app.indexOf('function LeftSidebar('), app.indexOf('type FeedMode'))
  assert.ok(sidebar.includes('src="/nmellow/images/profile-card-cover.svg"'))
  assert.ok(!sidebar.includes('profile.cover'))
  assert.ok(!app.includes('onEditCover'))
  assert.ok(!app.includes('profileImageToEdit'))
  const cover = sidebar.slice(sidebar.indexOf('<div className="profile-cover'), sidebar.indexOf('<div className="profile-details">'))
  assert.ok(!cover.includes('<button'))
  assert.ok(!cover.includes('<NmButton'))
  assert.ok(!cover.includes('<input'))
  assert.ok(!cover.includes('onClick'))
  assert.match(read('public/nmellow/images/profile-card-cover.svg'), /viewBox="0 0 1600 400"/)
})

test('separate profile editor retains its existing validated upload flow without an automatic shortcut', () => {
  const editor = read('src/profile/EditProfilePage.tsx')
  const cropper = read('src/profile/ImageCropDialog.tsx')
  assert.ok(!editor.includes('initialImageEditor'))
  assert.ok(editor.includes("openImageEditor('cover')"))
  assert.ok(editor.includes('onSave={applyImageEdit}'))
  assert.ok(editor.includes("Promise.all([prepareImage('photo'), prepareImage('cover')])"))
  assert.ok(editor.includes("method: 'PUT'"))
  assert.ok(cropper.includes('accept="image/jpeg,image/png,image/webp"'))
})
