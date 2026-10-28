import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeMessages, initials } from './messages.js'

test('polling, send responses and older pages merge without duplicates or lost sends', () => {
  const older = { _id: 'a', body: 'Older synthetic message', createdAt: '2026-10-28T12:00:00Z' }
  const first = { _id: 'b', body: 'First synthetic message', createdAt: '2026-10-28T13:00:00Z' }
  const sent = { _id: 'c', body: 'New synthetic message', createdAt: '2026-10-28T13:00:00Z' }
  assert.deepEqual(mergeMessages(mergeMessages([first], [sent]), [older, first]), [older, first, sent])
  assert.deepEqual(mergeMessages([sent, first], [first, sent]).map((m) => m._id), ['b', 'c'])
})

test('avatars handle empty, single and multiple display names', () => {
  assert.equal(initials(''), '?')
  assert.equal(initials(' Synthetic  Test Owner '), 'ST')
  assert.equal(initials('Renter'), 'R')
})

test('only new arrivals animate; initial history, older pages and repeated polls do not replay', () => {
  const historical = { _id: 'a', body: 'Synthetic history', createdAt: '2026-10-28T12:00:00Z' }
  const sent = { _id: 'b', body: 'Synthetic new arrival', createdAt: '2026-10-28T13:00:00Z' }
  const initial = mergeMessages([], [historical])
  assert.equal(initial[0].animateIn, undefined)
  const arrived = mergeMessages(initial, [sent], { animateNew: true })
  assert.equal(arrived[1].animateIn, true)
  const polled = mergeMessages(arrived, [historical, sent], { animateNew: true })
  assert.equal(polled[0].animateIn, undefined)
  assert.equal(polled[1].animateIn, true)
  const older = { ...historical, _id: '0' }
  const withHistory = mergeMessages([older], polled)
  assert.equal(withHistory[0].animateIn, undefined)
  assert.equal(withHistory.at(-1).animateIn, true)
  assert.equal(withHistory.length, 3)
})
