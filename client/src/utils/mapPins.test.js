import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CALLOUT_HEIGHT, CALLOUT_WIDTH, clusterMapPins, layoutMapCallouts, spreadMapPins } from './mapPins.js'

test('map callouts consolidate only when more than a quarter of their area overlaps', () => {
  const first = { id: 'a', x: 0, y: 0 }
  const second = { id: 'b', x: 75, y: 0 }
  assert.equal(clusterMapPins([first, second]).length, 2)
  const third = { id: 'c', x: 49, y: 16 }
  const clusters = clusterMapPins([first, third, { id: 'd', x: 200, y: 0 }])
  assert.deepEqual(clusters.map(({ pins }) => pins.map(({ id }) => id)), [['a', 'c'], ['d']])
  assert.equal(clusterMapPins([first, { ...third, x: 50 }]).length, 2)
})

test('map count bubbles aggregate repeated locations and can absorb other overlapping callouts', () => {
  const pins = [
    { id: 'a', x: 0, y: 0 },
    { id: 'b', x: 0, y: 0 },
    { id: 'c', x: 60, y: 0 },
    { id: 'd', x: 85, y: 0 },
  ]
  assert.deepEqual(clusterMapPins(pins), [{ x: 36.25, y: 0, pins }])
})

test('maximum zoom gives every nearby or co-located listing its own callout', () => {
  const pins = Array.from({ length: 10 }, (_, id) => ({ id, x: 0, y: 0 }))
  pins.push({ id: 10, x: 130, y: 0 })
  const spread = spreadMapPins(pins)
  assert.equal(spread.length, pins.length)
  assert.equal(new Set(spread.map(({ id }) => id)).size, pins.length)
  assert.ok(spread.includes(pins[0]) && spread.includes(pins[10]))
  assert.ok(pins.slice(0, 10).every(({ x, y }) => x === 0 && y === 0))
  for (const [index, pin] of spread.entries()) {
    assert.ok(spread.slice(index + 1).every((other) =>
      Math.abs(other.x - pin.x) >= CALLOUT_WIDTH || Math.abs(other.y - pin.y) >= CALLOUT_HEIGHT))
  }
})

test('expanding six nearby listings separates addresses without splitting shared locations', () => {
  const locations = Array.from({ length: 6 }, (_, index) => [40.8 + index * 0.0001, -77.8])
  const ids = new Set([0, 1, 2, 3, 4, 5])
  const pins = [...ids, 6].map((id, index) => ({
    listing: { _id: id },
    location: locations[index < 2 ? 0 : index - 1],
    x: index < 2 ? 0 : index,
    y: 0,
  }))
  assert.equal(layoutMapCallouts(pins, null, false).length, 1)
  const callouts = layoutMapCallouts(pins, ids, false)
  assert.equal(callouts.length, 6)
  assert.deepEqual(callouts.find(({ pins }) => pins.length === 2).pins.map(({ listing }) => listing._id), [0, 1])
  assert.ok(callouts.some(({ x, y, anchorX, anchorY }) => x !== anchorX || y !== anchorY))
  for (const [index, callout] of callouts.entries()) {
    assert.ok(callouts.slice(index + 1).every((other) =>
      Math.abs(other.x - callout.x) >= CALLOUT_WIDTH || Math.abs(other.y - callout.y) >= CALLOUT_HEIGHT))
  }
})
