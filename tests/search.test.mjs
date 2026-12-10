import assert from 'node:assert/strict'
import test from 'node:test'
import { filterSearchOptions, nextSearchIndex } from '../src/nmellow/searchModel.ts'

const options = [
  { id: 'person', label: 'Maya Chen', description: 'Design researcher', keywords: 'UX Technology' },
  { id: 'topic', label: 'Artificial Intelligence', keywords: 'AI', disabled: true },
  { id: 'community', label: 'Product Designers', description: 'Community' },
]

test('search matches labels, descriptions and scope-provided aliases, ignoring case and surrounding spaces', () => {
  assert.deepEqual(filterSearchOptions(options, '  MAYA ').map(item => item.id), ['person'])
  assert.deepEqual(filterSearchOptions(options, 'researcher').map(item => item.id), ['person'])
  assert.deepEqual(filterSearchOptions(options, 'AI').map(item => item.id), ['topic'])
  assert.deepEqual(filterSearchOptions(options, 'community').map(item => item.id), ['community'])
  assert.equal(filterSearchOptions(options, 'no-match').length, 0)
  assert.equal(filterSearchOptions(options, ' ').length, 3)
})

test('search never introduces results from another scope or mutates its input', () => {
  const scoped = options.filter(option => option.id === 'community')
  assert.equal(filterSearchOptions(scoped, 'Maya').length, 0)
  assert.deepEqual(filterSearchOptions(scoped, ''), scoped)
  assert.equal(options.length, 3)
})

test('keyboard traversal wraps and skips disabled options', () => {
  assert.equal(nextSearchIndex(options, -1, 1), 0)
  assert.equal(nextSearchIndex(options, -1, -1), 2)
  assert.equal(nextSearchIndex(options, 0, 1), 2)
  assert.equal(nextSearchIndex(options, 2, 1), 0)
  assert.equal(nextSearchIndex(options, 0, -1), 2)
  assert.equal(nextSearchIndex([], 0, 1), -1)
  assert.equal(nextSearchIndex([{ id: 'disabled', label: 'Disabled', disabled: true }], -1, 1), -1)
})
