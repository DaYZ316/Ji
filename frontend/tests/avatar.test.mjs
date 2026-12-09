import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clampCropOffset,
  computeCoverScale,
  MAX_RAW_AVATAR_BYTES,
  validateAvatarFile,
} from '../src/pages/account/avatarImage.ts'

test('validateAvatarFile accepts raster images up to 10 MiB and rejects SVG, non-images and oversized files', () => {
  assert.equal(validateAvatarFile({ type: 'image/jpeg', size: 1024 }), null)
  assert.equal(validateAvatarFile({ type: 'image/png', size: MAX_RAW_AVATAR_BYTES }), null)
  assert.equal(validateAvatarFile({ type: 'image/webp', size: 2048 }), null)

  assert.equal(validateAvatarFile({ type: 'image/svg+xml', size: 512 }), 'invalidType')
  assert.equal(validateAvatarFile({ type: 'application/pdf', size: 512 }), 'invalidType')
  assert.equal(validateAvatarFile({ type: 'image/jpeg', size: 0 }), 'tooLarge')
  assert.equal(
    validateAvatarFile({ type: 'image/jpeg', size: MAX_RAW_AVATAR_BYTES + 1 }),
    'tooLarge',
  )
})

test('computeCoverScale covers viewport for landscape, portrait and square images', () => {
  assert.equal(computeCoverScale(1600, 800, 280), 280 / 800)
  assert.equal(computeCoverScale(800, 1600, 280), 280 / 800)
  assert.equal(computeCoverScale(280, 280, 280), 1)
})

test('clampCropOffset keeps image edges inside circular viewport', () => {
  const viewport = 280
  const base = computeCoverScale(1600, 800, viewport)
  assert.deepEqual(clampCropOffset(500, 500, 1600, 800, base, viewport), { x: 140, y: 0 })
  assert.deepEqual(clampCropOffset(-500, -500, 1600, 800, base, viewport), { x: -140, y: 0 })
  assert.deepEqual(clampCropOffset(100, 500, 1600, 800, base * 2, viewport), { x: 100, y: 140 })
})

test('uploadAvatar sends FormData without forcing application/json and deleteAvatar sends DELETE', async (t) => {
  const savedStorage = new Map()
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const originalBroadcast = Object.getOwnPropertyDescriptor(globalThis, 'BroadcastChannel')
  const originalFetch = globalThis.fetch
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => savedStorage.get(key) ?? null,
      setItem: (key, value) => savedStorage.set(key, value),
    },
  })
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { documentElement: { lang: 'zh-CN' } },
  })
  Object.defineProperty(globalThis, 'BroadcastChannel', {
    configurable: true,
    value: undefined,
  })
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
    else delete globalThis.localStorage
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument)
    else delete globalThis.document
    if (originalBroadcast) Object.defineProperty(globalThis, 'BroadcastChannel', originalBroadcast)
    else delete globalThis.BroadcastChannel
    globalThis.fetch = originalFetch
  })

  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (url.endsWith('/csrf')) {
      return Response.json({ token: 'csrf-123', headerName: 'X-CSRF-TOKEN' })
    }
    if (url.endsWith('/api/v1/users/me/avatar') && options.method === 'POST') {
      return Response.json({ avatarUrl: 'https://cdn.ji.example/avatars/u1/new.jpg' })
    }
    if (url.endsWith('/api/v1/users/me/avatar') && options.method === 'DELETE') {
      return Response.json({ avatarUrl: null })
    }
    return Response.json({}, { status: 404 })
  }

  const { uploadAvatar, deleteAvatar } = await import('../src/pages/account/api.ts')
  const blob = new Blob(['jpeg-data'], { type: 'image/jpeg' })
  const uploaded = await uploadAvatar(blob)
  assert.equal(uploaded.avatarUrl, 'https://cdn.ji.example/avatars/u1/new.jpg')

  const postCall = calls.find((call) => call.options?.method === 'POST')
  assert.ok(postCall)
  assert.ok(postCall.options.body instanceof FormData)
  assert.equal(postCall.options.headers.get('Content-Type'), null)
  assert.equal(postCall.options.headers.get('X-CSRF-TOKEN'), 'csrf-123')

  const removed = await deleteAvatar()
  assert.equal(removed.avatarUrl, null)
  const deleteCall = calls.find((call) => call.options?.method === 'DELETE')
  assert.ok(deleteCall)
  assert.equal(deleteCall.options.headers.get('X-CSRF-TOKEN'), 'csrf-123')
})
