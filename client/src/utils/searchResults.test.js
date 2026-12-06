import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appendSearchPage, loadSearch } from './searchResults.js'

test('API loader forwards cancellation and filters, removes preview controls, preserves paging', async () => {
  const calls = []
  const controller = new AbortController()
  const api = async (path, options) => {
    calls.push({ path, options })
    return path.includes('/search?') ? { items: [], total: 0 } : { propertyType: [] }
  }
  const params = new URLSearchParams('q=College &page=2&pageSize=12&previewState=empty&includeMap=true')
  const response = await loadSearch(api, params, { signal: controller.signal })
  const query = new URLSearchParams(calls[0].path.split('?')[1])
  assert.equal(query.get('q'), 'College ')
  assert.equal(query.get('page'), '2')
  assert.equal(query.get('pageSize'), '12')
  assert.equal(query.has('previewState'), false)
  assert.equal(query.has('includeMap'), false)
  assert.equal(params.has('previewState'), true)
  assert.equal(calls[1].path, '/api/properties/filters')
  assert.ok(calls.every(call => call.options.signal === controller.signal))
  assert.equal(response.results.total, 0)
  assert.deepEqual(response.filters.propertyType, [])
})

test('the first card request includes the full map for the same search', async () => {
  const map = { items: [{ _id: 'b' }], total: 2 }
  const api = async (path) => {
    if (path === '/api/properties/filters') return {}
    const query = new URLSearchParams(path.split('?')[1])
    assert.equal(query.get('includeMap'), 'true')
    assert.equal(query.get('pageSize'), '6')
    assert.equal(query.get('parking'), 'true')
    return { items: [{ _id: 'a' }], map }
  }
  const { results } = await loadSearch(api, new URLSearchParams('parking=true'))
  assert.equal(results.map, map)
})

test('API errors are surfaced without substituting sample data', async () => {
  await assert.rejects(loadSearch(async () => { throw new Error('Service unavailable') }, new URLSearchParams()), /Service unavailable/)
})

test('infinite results append in order, deduplicate overlapping pages and preserve metadata', () => {
  const map = { items: [{ _id: 'b' }, { _id: 'c' }], total: 5 }
  const previous = { results: { items: [{ _id: 'a' }, { _id: 'b' }], page: 1, map, mapScope: 'all_results' } }
  const incoming = { results: { items: [{ _id: 'b' }, { _id: 'c' }, { _id: 'c' }], page: 2, totalPages: 3, total: 5, mapScope: 'current_page' }, filters: { parking: [] } }
  const merged = appendSearchPage(previous, incoming)
  assert.deepEqual(merged.results.items.map(item => item._id), ['a', 'b', 'c'])
  assert.equal(merged.results.page, 2)
  assert.equal(merged.results.totalPages, 3)
  assert.equal(merged.results.map, map)
  assert.equal(merged.results.mapScope, 'all_results')
  assert.deepEqual(previous.results.items.map(item => item._id), ['a', 'b'])
  assert.deepEqual(appendSearchPage(merged, { ...incoming, results: { ...incoming.results, items: [], page: 3 } }).results.items, merged.results.items)
})
