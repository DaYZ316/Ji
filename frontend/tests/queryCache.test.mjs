import assert from 'node:assert/strict'
import { test } from 'node:test'

globalThis.BroadcastChannel = undefined
Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
if (!globalThis.window) {
  globalThis.window = new EventTarget()
}

const cache = await import('../src/shared/api/queryCache.ts')
const client = await import('../src/shared/api/client.ts')

test('fetchQuery serves fresh cache hits, revalidates when stale, and deduplicates in-flight calls', async () => {
  cache.clearQueryCache()
  let calls = 0
  let resolveSlow
  const first = cache.fetchQuery(
    '/api/v1/training-plans',
    () => {
      calls++
      return new Promise((resolve) => {
        resolveSlow = resolve
      })
    },
    { staleMs: 5000, tags: ['training:plans'] },
  )
  const concurrent = cache.fetchQuery(
    '/api/v1/training-plans',
    () => {
      calls++
      return Promise.resolve(['unexpected'])
    },
    { staleMs: 5000, tags: ['training:plans'] },
  )
  assert.equal(calls, 1)
  resolveSlow([{ id: 'p1' }])
  assert.deepEqual(await Promise.all([first, concurrent]), [[{ id: 'p1' }], [{ id: 'p1' }]])

  const hit = await cache.fetchQuery(
    '/api/v1/training-plans',
    () => {
      calls++
      return Promise.resolve([{ id: 'p2' }])
    },
    { staleMs: 5000, tags: ['training:plans'] },
  )
  assert.deepEqual(hit, [{ id: 'p1' }])
  assert.equal(calls, 1)

  cache.invalidateTags(['training:plans'])
  const cachedAfterInvalidate = cache.readQuery('/api/v1/training-plans')
  assert.equal(cachedAfterInvalidate.fresh, false)
  assert.deepEqual(cachedAfterInvalidate.data, [{ id: 'p1' }])

  const refreshed = await cache.fetchQuery(
    '/api/v1/training-plans',
    () => {
      calls++
      return Promise.resolve([{ id: 'p2' }])
    },
    { staleMs: 5000, tags: ['training:plans'] },
  )
  assert.deepEqual(refreshed, [{ id: 'p2' }])
  assert.equal(calls, 2)
})

test('aborting one shared waiter keeps the underlying fetch alive until the last waiter aborts', async () => {
  cache.clearQueryCache()
  let signalUsed
  let resolveFetch
  const firstController = new AbortController()
  const secondController = new AbortController()
  const p1 = cache.fetchQuery(
    '/api/v1/nutrition/daily?date=2026-12-04',
    (signal) => {
      signalUsed = signal
      return new Promise((resolve) => {
        resolveFetch = resolve
      })
    },
    { staleMs: 5000, signal: firstController.signal },
  )
  const p2 = cache.fetchQuery(
    '/api/v1/nutrition/daily?date=2026-12-04',
    () => Promise.reject(new Error('should share')),
    { staleMs: 5000, signal: secondController.signal },
  )

  firstController.abort()
  await assert.rejects(p1, { name: 'AbortError' })
  assert.equal(signalUsed.aborted, false)

  resolveFetch({ calories: 2000 })
  assert.deepEqual(await p2, { calories: 2000 })

  cache.clearQueryCache()
  const soloController = new AbortController()
  const solo = cache.fetchQuery(
    '/api/v1/nutrition/daily?date=2026-12-05',
    (signal) => {
      signalUsed = signal
      return new Promise(() => {})
    },
    { staleMs: 5000, signal: soloController.signal },
  )
  soloController.abort()
  await assert.rejects(solo, { name: 'AbortError' })
  assert.equal(signalUsed.aborted, true)
})

test('evicts LRU entries past 200 and keeps domain events scoped', () => {
  cache.clearQueryCache()
  for (let i = 0; i < 205; i++) {
    cache.writeQuery(`/api/v1/items/${i}`, i, { staleMs: 60_000, tags: ['exercises:list'] })
  }
  assert.equal(cache.readQuery('/api/v1/items/0'), undefined)
  assert.equal(cache.readQuery('/api/v1/items/204').data, 204)

  cache.writeQuery(
    '/api/v1/exercises/metadata',
    { chest: '胸部' },
    {
      staleMs: Infinity,
      maxAgeMs: Infinity,
      tags: ['exercises:metadata'],
    },
  )
  cache.writeQuery('/api/v1/training-plans', ['plan'], {
    staleMs: 60_000,
    tags: ['training:plans'],
  })
  globalThis.window.dispatchEvent(new Event('ji:agent-data-updated'))
  assert.equal(cache.readQuery('/api/v1/exercises/metadata').fresh, true)
  assert.equal(cache.readQuery('/api/v1/training-plans').fresh, false)
})

test('session changes and late responses from a prior epoch never pollute the new session cache', async () => {
  cache.clearQueryCache()
  let resolveOld
  const oldFetch = cache.fetchQuery(
    '/api/v1/users/me',
    () =>
      new Promise((resolve) => {
        resolveOld = resolve
      }),
    { staleMs: 60_000, tags: ['account:me'] },
  )
  cache.writeQuery('/api/v1/training-plans', ['user-a-plan'], { staleMs: 60_000 })

  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/csrf')) {
      return Response.json({ token: 'csrf', headerName: 'X-CSRF-TOKEN' })
    }
    return Response.json({ accessToken: 'new-token', expiresAt: '2026-12-05T00:00:00Z' })
  }
  await client.authenticate('login', 'userb', 'password123')
  assert.equal(cache.readQuery('/api/v1/training-plans'), undefined)

  resolveOld({ id: 'user-a' })
  await oldFetch
  assert.equal(cache.readQuery('/api/v1/users/me'), undefined)

  cache.writeQuery('/api/v1/training-plans', ['user-b-plan'], { staleMs: 60_000 })
  await client.logout()
  assert.equal(cache.readQuery('/api/v1/training-plans'), undefined)
})
