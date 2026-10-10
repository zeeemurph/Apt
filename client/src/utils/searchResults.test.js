import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadSearch } from './searchResults.js'

test('API loader forwards cancellation and filters, removes preview controls, preserves paging', async () => {
  const calls = []
  const controller = new AbortController()
  const api = async (path, options) => {
    calls.push({ path, options })
    return path.includes('/search?') ? { items: [], total: 0 } : { propertyType: [] }
  }
  const params = new URLSearchParams('q=College &page=2&pageSize=12&previewState=empty')
  const response = await loadSearch(api, params, { signal: controller.signal })
  const query = new URLSearchParams(calls[0].path.split('?')[1])
  assert.equal(query.get('q'), 'College ')
  assert.equal(query.get('page'), '2')
  assert.equal(query.get('pageSize'), '12')
  assert.equal(query.has('previewState'), false)
  assert.equal(params.has('previewState'), true)
  assert.equal(calls[1].path, '/api/properties/filters')
  assert.ok(calls.every(call => call.options.signal === controller.signal))
  assert.equal(response.results.total, 0)
  assert.deepEqual(response.filters.propertyType, [])
})

test('API errors are surfaced without substituting sample data', async () => {
  await assert.rejects(loadSearch(async () => { throw new Error('Service unavailable') }, new URLSearchParams()), /Service unavailable/)
})
