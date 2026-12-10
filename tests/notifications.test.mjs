import assert from 'node:assert/strict'
import test from 'node:test'
import { initialNotifications, filterNotifications, markNotificationsRead } from '../src/nmellow/notificationModel.ts'

test('reuses the four existing notifications without padding or duplicating records', () => {
  assert.equal(initialNotifications.length, 4)
  assert.equal(new Set(initialNotifications.map(item => item.id)).size, 4)
  assert.equal(filterNotifications(initialNotifications, 'Unread').length, 2)
})

test('individual and all-read actions update shared state immutably', () => {
  const next = markNotificationsRead(initialNotifications, 'priya-follow')
  assert.equal(filterNotifications(next, 'Unread').length, 1)
  assert.equal(filterNotifications(initialNotifications, 'Unread').length, 2)
  assert.equal(filterNotifications(markNotificationsRead(next), 'Unread').length, 0)
})

test('full page categories and dropdown filters read the same records', () => {
  assert.equal(filterNotifications(initialNotifications, 'All').length, 4)
  assert.equal(filterNotifications(initialNotifications, 'Follows')[0].sender, 'Priya Nair')
  assert.equal(filterNotifications(initialNotifications, 'Mentions').length, 0)
})
