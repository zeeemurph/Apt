import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupMapListings, loadPreviewSearch, previewFilters, previewListings, searchPreview } from './searchPreview.js'

test('sample filters derive options and counts from records, including empty datasets', () => {
  assert.equal(previewFilters().propertyType.find((item) => item.value === 'house').count, 3)
  assert.deepEqual(previewFilters([]).propertyType, [])
  assert.equal(previewFilters([]).ranges, null)
  assert.equal(previewFilters([]).distance, null)
  assert.deepEqual(previewFilters([previewListings[0]]).propertyType, [{ value: 'house', count: 1 }])
})

test('search combines filters, uses literal text and excludes unknown distances', () => {
  assert.equal(searchPreview(new URLSearchParams('q=College&propertyType=apartment&maxPrice=1000')).items[0].name, 'College Avenue Studio')
  assert.equal(searchPreview(new URLSearchParams('q=.*')).total, 0)
  assert.equal(searchPreview(new URLSearchParams('maxPrice=0')).total, 0)
  assert.equal(searchPreview(new URLSearchParams('maxDistance=0')).total, 0)
  assert.equal(searchPreview(new URLSearchParams('parking=true&propertyType=house')).total, 2)
  assert.equal(searchPreview(new URLSearchParams('availableFrom=2026-12-01')).total, 0)
  assert.equal(searchPreview(new URLSearchParams('availableFrom=2027-02-01&availableUntil=2027-05-01')).total, 8)
})

test('sort and pagination keep stable IDs without changing source data', () => {
  const page = searchPreview(new URLSearchParams('sort=price_asc'))
  assert.equal(page.items[0].pricePerMonth, 725)
  assert.equal(page.totalPages, 2)
  const next = searchPreview(new URLSearchParams('sort=price_asc&page=2'))
  assert.equal(next.items.length, 2)
  assert.ok(next.items.every((item) => !page.items.some((previous) => previous._id === item._id)))
  assert.equal(page.map.total, 8)
  assert.equal(page.map.items.length, 7)
  assert.ok(next.items.some((item) => page.map.items.includes(item)))
  assert.equal(next.map, undefined)
  assert.equal(previewListings[0].name, 'Beaver Avenue House')
  assert.equal(searchPreview(new URLSearchParams('sort=distance_asc&page=2')).items.at(-1).distance, null)
})

test('map groups shared coordinates, rejects invalid pins and keeps listing identity', () => {
  const groups = groupMapListings(previewListings)
  assert.equal(groups.length, 6)
  assert.equal(groups.reduce((sum, group) => sum + group.listings.length, 0), 7)
  const shared = groups.find((group) => group.listings.length === 2)
  assert.deepEqual(shared.listings.map((item) => item.name), ['College Avenue Loft', 'College Avenue Studio'])
  assert.deepEqual(groupMapListings([{ ...previewListings[0], coordinates: { latitude: 95, longitude: 0 } }]), [])
})

test('preview loading supports cancellation and recoverable error states', async () => {
  const controller = new AbortController()
  const pending = loadPreviewSearch(new URLSearchParams('previewState=loading'), { signal: controller.signal })
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await assert.rejects(loadPreviewSearch(new URLSearchParams('previewState=error')), /couldn’t load/)
  assert.equal((await loadPreviewSearch(new URLSearchParams('previewState=empty'))).results.total, 0)
})
