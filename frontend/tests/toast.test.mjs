import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCountdown } from '../src/shared/ui/toast/countdown.ts'
import { createToastStore } from '../src/shared/ui/toast/toastStore.ts'

function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const store = createToastStore()
  store.start()
  t.after(() => store.clear())
  return store
}

test('countdown resumes its remaining time and can be paused repeatedly', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  let expired = 0
  const clock = createCountdown(8000, () => expired++)
  clock.resume()
  t.mock.timers.tick(3000)
  clock.pause()
  clock.pause()
  t.mock.timers.tick(20000)
  assert.equal(expired, 0)
  clock.resume()
  clock.resume()
  t.mock.timers.tick(4999)
  assert.equal(expired, 0)
  t.mock.timers.tick(1)
  assert.equal(expired, 1)
})

test('tones use 4/5 second lifetimes and release space after exit', (t) => {
  const store = setup(t)
  store.show({ id: 'success', title: 'Saved', tone: 'success' })
  store.show({ id: 'info', title: 'Info' })
  store.show({ id: 'error', title: 'Failed', tone: 'error' })
  assert.deepEqual(
    store.getSnapshot().map((item) => item.duration),
    [4000, 5000, 5000],
  )
  t.mock.timers.tick(4000)
  assert.equal(store.getSnapshot()[0].open, false)
  t.mock.timers.tick(120)
  assert.deepEqual(
    store.getSnapshot().map((item) => item.id),
    ['info', 'error'],
  )
  t.mock.timers.tick(880)
  assert.ok(store.getSnapshot().every((item) => !item.open))
  t.mock.timers.tick(120)
  assert.deepEqual(store.getSnapshot(), [])
})

test('only three messages count down, and queued messages get their full lifetime', (t) => {
  const store = setup(t)
  for (let i = 0; i < 4; i++)
    store.show({ id: `${i}`, title: `Message ${i}`, duration: i < 3 ? 1000 : 8000 })
  t.mock.timers.tick(1000)
  assert.deepEqual(
    store.getSnapshot().map((item) => item.open),
    [false, false, false, true],
  )
  t.mock.timers.tick(120)
  assert.deepEqual(
    store.getSnapshot().map((item) => item.id),
    ['3'],
  )
  t.mock.timers.tick(7999)
  assert.equal(store.getSnapshot()[0].open, true)
  t.mock.timers.tick(1)
  assert.equal(store.getSnapshot()[0].open, false)
})

test('hover/focus and window pauses compose, including notifications added while blurred', (t) => {
  const store = setup(t)
  store.show({ title: 'Error', tone: 'error' })
  t.mock.timers.tick(3000)
  store.pause('interaction')
  store.pause('focus')
  store.pause('window')
  store.resume('interaction')
  store.show({ title: 'New message', tone: 'warning' })
  t.mock.timers.tick(20000)
  assert.ok(store.getSnapshot().every((item) => item.open))
  store.resume('window')
  t.mock.timers.tick(20000)
  assert.ok(store.getSnapshot().every((item) => item.open))
  store.resume('focus')
  t.mock.timers.tick(1999)
  assert.ok(store.getSnapshot().every((item) => item.open))
  t.mock.timers.tick(1)
  assert.equal(store.getSnapshot()[0].open, false)
  assert.equal(store.getSnapshot()[1].open, true)
})

test('same IDs update in place and reset timing; old exit callbacks cannot remove a replacement', (t) => {
  const store = setup(t)
  store.show({ id: 'a', title: 'Old', tone: 'error' })
  store.show({ id: 'b', title: 'Second' })
  t.mock.timers.tick(3000)
  store.update('a', { title: 'Updated' })
  assert.equal(store.getSnapshot()[0].title, 'Updated')
  store.dismiss('a')
  const revision = store.getSnapshot()[0].revision
  store.show({ id: 'a', title: 'Replacement', tone: 'error' })
  store.finish('a', revision)
  t.mock.timers.tick(120)
  assert.equal(store.getSnapshot()[0].title, 'Replacement')
  t.mock.timers.tick(4879)
  assert.equal(store.getSnapshot()[0].open, true)
  t.mock.timers.tick(1)
  assert.equal(store.getSnapshot()[0].open, false)
})

test('manual dismissal, pending dismissal, clear and provider cleanup cancel timers', (t) => {
  const store = setup(t)
  let changes = 0
  const unsubscribe = store.subscribe(() => changes++)
  for (let i = 0; i < 4; i++) store.show({ id: `${i}`, title: 'Long-lived', duration: 60000 })
  store.dismiss('3')
  assert.equal(store.getSnapshot().length, 3)
  store.pause('interaction')
  store.clear()
  store.show({ id: 'new', title: 'New', duration: 500 })
  t.mock.timers.tick(500)
  assert.equal(store.getSnapshot()[0].open, false)
  store.stop()
  const stoppedChanges = changes
  t.mock.timers.tick(50000)
  assert.equal(changes, stoppedChanges)
  assert.deepEqual(store.getSnapshot(), [])
  store.start()
  store.show({ title: 'After StrictMode effect restart', duration: 500 })
  t.mock.timers.tick(500)
  assert.equal(store.getSnapshot()[0].open, false)
  unsubscribe()
  store.clear()
  const clearedChanges = changes
  t.mock.timers.tick(50000)
  assert.equal(changes, clearedChanges)
})

test('closing a message while hovered does not leave the next message permanently paused', (t) => {
  const store = setup(t)
  store.show({ id: 'first', title: 'First' })
  store.pause('interaction')
  store.dismiss('first')
  t.mock.timers.tick(120)
  store.show({ title: 'Next', duration: 1000 })
  t.mock.timers.tick(1000)
  assert.equal(store.getSnapshot()[0].open, false)
})

test('persistent notifications do not auto-dismiss and updating to persistent cancels countdown', (t) => {
  const store = setup(t)
  store.show({ id: 'confirm', title: 'Confirm navigation', persistent: true })
  t.mock.timers.tick(60000)
  assert.equal(store.getSnapshot()[0].open, true)
  store.dismiss('confirm')
  assert.equal(store.getSnapshot()[0].open, false)
  t.mock.timers.tick(120)
  assert.deepEqual(store.getSnapshot(), [])

  store.show({ id: 'upgraded', title: 'Timed', duration: 1000 })
  t.mock.timers.tick(500)
  store.show({ id: 'upgraded', title: 'Persistent', persistent: true })
  t.mock.timers.tick(60000)
  assert.equal(store.getSnapshot()[0].open, true)
})
