import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'

const source = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8')
const origin = 'https://app.example.test'
function worker(fetch) {
  const handlers = {}
  const cached = new Map()
  const deleted = []
  const cache = {
    add: async (request) => cached.set(new URL(request.url, origin).pathname, 'public offline page'),
    match: async (url) => cached.get(url),
  }
  vm.runInNewContext(source, {
    URL, Request, Response, fetch,
    self: { location: { origin }, addEventListener: (name, handler) => { handlers[name] = handler }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches: { open: async () => cache, keys: async () => ['nittany-leasing-offline-v0', 'unrelated-app'], delete: async (name) => deleted.push(name) },
  })
  function dispatch(name, request) {
    let result
    handlers[name]({ request, waitUntil: (value) => { result = value }, respondWith: (value) => { result = value } })
    return result
  }
  return { dispatch, cached, deleted }
}
const navigation = (path) => ({ url: origin + path, method: 'GET', mode: 'navigate' })

test('online navigation returns the network response without caching it', async () => {
  const app = worker(async () => 'live page')
  assert.equal(await app.dispatch('fetch', navigation('/messages/123')), 'live page')
  assert.equal(app.cached.size, 0)
})
test('offline navigation returns only the public fallback', async () => {
  const app = worker(async () => { throw new Error('offline') })
  app.cached.set('/offline.html', 'public offline page')
  assert.equal(await app.dispatch('fetch', navigation('/profile')), 'public offline page')
})
test('API, POST, assets and other origins bypass offline interception', () => {
  const app = worker(() => assert.fail('unexpected fetch'))
  for (const request of [navigation('/api'), navigation('/api/conversations'), { ...navigation('/create'), method: 'POST' }, { ...navigation('/hero-state-college.mp4'), mode: 'no-cors' }, { ...navigation('/'), url: 'https://other.test/' }]) {
    assert.equal(app.dispatch('fetch', request), undefined)
  }
})
test('activation cleans up only this app’s old offline cache', async () => {
  const app = worker(async () => {})
  await app.dispatch('activate')
  assert.deepEqual(app.deleted, ['nittany-leasing-offline-v0'])
})
