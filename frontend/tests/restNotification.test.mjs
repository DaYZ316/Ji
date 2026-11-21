import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cancelRestNotification,
  requestRestNotificationPermission,
  restNotificationTag,
  scheduleRestNotification,
  triggerRestNotification,
} from '../src/shared/training/restNotification.ts'

function installGlobals(t, overrides) {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const previousNotification = Object.getOwnPropertyDescriptor(globalThis, 'Notification')

  const apply = (name, value) => {
    if (value === undefined) {
      delete globalThis[name]
    } else {
      Object.defineProperty(globalThis, name, {
        value,
        configurable: true,
        writable: true,
      })
    }
  }

  const restore = (name, desc) => {
    if (desc) {
      Object.defineProperty(globalThis, name, desc)
    } else {
      delete globalThis[name]
    }
  }

  apply('window', overrides.window)
  apply('document', overrides.document)
  apply('Notification', overrides.Notification)

  t.after(() => {
    cancelRestNotification()
    restore('window', previousWindow)
    restore('document', previousDocument)
    restore('Notification', previousNotification)
  })
}

function createMockNotificationClass(permission = 'granted', options = {}) {
  const instances = []
  let requestCalls = 0

  class MockNotification {
    static permission = permission
    static async requestPermission() {
      requestCalls += 1
      if (options.rejectRequest) {
        throw new Error('permission prompt failed')
      }
      const next = options.requestResult ?? 'granted'
      MockNotification.permission = next
      return next
    }

    constructor(title, init) {
      if (options.throwOnConstruct) {
        throw new TypeError('Illegal constructor')
      }
      this.title = title
      this.body = init?.body
      this.tag = init?.tag
      this.closed = false
      instances.push(this)
    }

    close() {
      this.closed = true
    }
  }

  return {
    MockNotification,
    instances,
    getRequestCalls: () => requestCalls,
  }
}

test('missing window, document, and Notification globals are handled safely', async (t) => {
  installGlobals(t, {
    window: undefined,
    document: undefined,
    Notification: undefined,
  })

  assert.equal(await requestRestNotificationPermission(), 'unsupported')
  assert.doesNotThrow(() => {
    scheduleRestNotification(Date.now() + 5_000, '休息结束', '可以开始下一组', '深蹲')
    cancelRestNotification()
  })
  assert.equal(triggerRestNotification(Date.now() + 5_000, '休息结束', '可以开始下一组'), false)
})

test('prefers Android JiNative bridge when available and skips Web Notification', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const scheduled = []
  let cancelled = 0
  const { MockNotification, instances, getRequestCalls } = createMockNotificationClass('default')

  installGlobals(t, {
    window: {
      JiNative: {
        scheduleRestTimer(endAtEpochMs, exerciseName) {
          scheduled.push({ endAtEpochMs, exerciseName })
        },
        cancelRestTimer() {
          cancelled += 1
        },
      },
    },
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: MockNotification,
  })

  assert.equal(await requestRestNotificationPermission(), 'granted')
  assert.equal(getRequestCalls(), 0)

  const invalidPast = Date.now()
  scheduleRestNotification(invalidPast, '休息结束', '可以开始下一组', '深蹲')
  assert.equal(scheduled.length, 0)

  const endAt = Date.now() + 15_000
  scheduleRestNotification(endAt, '休息结束 · 深蹲', '可以开始下一组', '深蹲')
  assert.deepEqual(scheduled, [{ endAtEpochMs: endAt, exerciseName: '深蹲' }])

  t.mock.timers.tick(20_000)
  assert.equal(instances.length, 0)
  assert.equal(triggerRestNotification(endAt, '休息结束 · 深蹲', '可以开始下一组'), false)

  cancelRestNotification()
  assert.equal(cancelled, 1)
})

test('schedules Web Notification fallback when tab is hidden and cancels cleanly', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const { MockNotification, instances } = createMockNotificationClass('granted')

  installGlobals(t, {
    window: {},
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: MockNotification,
  })

  const cancelledEndAt = Date.now() + 10_000
  scheduleRestNotification(cancelledEndAt, '休息结束 · 卧推', '可以开始下一组', '卧推')
  t.mock.timers.tick(5_000)
  cancelRestNotification()
  t.mock.timers.tick(10_000)
  assert.equal(instances.length, 0)

  const firstEndAt = Date.now() + 8_000
  const secondEndAt = Date.now() + 12_000
  scheduleRestNotification(firstEndAt, '休息结束 · 划船', '可以开始下一组', '划船')
  scheduleRestNotification(secondEndAt, '休息结束 · 硬拉', '可以开始下一组', '硬拉')

  t.mock.timers.tick(8_000)
  assert.equal(instances.length, 0)

  t.mock.timers.tick(4_000)
  assert.equal(instances.length, 1)
  assert.equal(instances[0].title, '休息结束 · 硬拉')
  assert.equal(instances[0].body, '可以开始下一组')
  assert.equal(instances[0].tag, restNotificationTag(secondEndAt))

  cancelRestNotification()
  assert.equal(instances[0].closed, true)
})

test('respects tab visibility for background timer and deduplicates by tag or endAtEpochMs', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const { MockNotification, instances } = createMockNotificationClass('granted')
  const doc = { hidden: false, visibilityState: 'visible' }

  installGlobals(t, {
    window: {},
    document: doc,
    Notification: MockNotification,
  })

  const visibleEndAt = Date.now() + 3_000
  scheduleRestNotification(visibleEndAt, '休息结束 · 推举', '可以开始下一组', '推举')
  t.mock.timers.tick(3_000)
  assert.equal(instances.length, 0)

  // Manual trigger still fires once for that endAtEpochMs and deduplicates subsequent calls.
  assert.equal(triggerRestNotification(visibleEndAt, '休息结束 · 推举', '可以开始下一组'), true)
  assert.equal(triggerRestNotification(visibleEndAt, '休息结束 · 推举', '可以开始下一组'), false)
  assert.equal(instances.length, 1)

  // Explicit tag deduplicates even across different timestamps, while distinct tags do not.
  assert.equal(
    triggerRestNotification(visibleEndAt + 1_000, '休息结束', '可以开始下一组', 'custom-tag'),
    true,
  )
  assert.equal(
    triggerRestNotification(visibleEndAt + 2_000, '休息结束', '可以开始下一组', 'custom-tag'),
    false,
  )
  assert.equal(instances.length, 2)

  // With onlyWhenHidden: false, timer fires even when tab is visible.
  const forcedEndAt = Date.now() + 4_000
  scheduleRestNotification(forcedEndAt, '休息结束 · 引体向上', '可以开始下一组', '引体向上', {
    onlyWhenHidden: false,
  })
  t.mock.timers.tick(4_000)
  assert.equal(instances.length, 3)
  assert.equal(triggerRestNotification(forcedEndAt, '休息结束 · 引体向上', '可以开始下一组'), false)
})

test('handles Notification permission states and constructor failures gracefully', async (t) => {
  const denied = createMockNotificationClass('denied')
  installGlobals(t, {
    window: {},
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: denied.MockNotification,
  })
  assert.equal(await requestRestNotificationPermission(), 'denied')
  assert.equal(denied.getRequestCalls(), 0)
  assert.equal(triggerRestNotification(Date.now() + 1_000, '休息结束', '可以开始下一组'), false)

  const defaultPrompt = createMockNotificationClass('default', { requestResult: 'granted' })
  installGlobals(t, {
    window: {},
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: defaultPrompt.MockNotification,
  })
  assert.equal(await requestRestNotificationPermission(), 'granted')
  assert.equal(defaultPrompt.getRequestCalls(), 1)
  assert.equal(await requestRestNotificationPermission(), 'granted')
  assert.equal(defaultPrompt.getRequestCalls(), 1)

  const rejectedPrompt = createMockNotificationClass('default', { rejectRequest: true })
  installGlobals(t, {
    window: {},
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: rejectedPrompt.MockNotification,
  })
  assert.equal(await requestRestNotificationPermission(), 'denied')

  const brokenCtor = createMockNotificationClass('granted', { throwOnConstruct: true })
  installGlobals(t, {
    window: {},
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: brokenCtor.MockNotification,
  })
  assert.equal(triggerRestNotification(Date.now() + 9_000, '休息结束', '可以开始下一组'), false)
})

test('catches throwing Android JiNative bridge calls and falls back to Web Notification safely', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const { MockNotification, instances } = createMockNotificationClass('granted')

  installGlobals(t, {
    window: {
      JiNative: {
        scheduleRestTimer() {
          throw new Error('Android WebView bridge detached')
        },
        cancelRestTimer() {
          throw new Error('Android WebView bridge detached')
        },
      },
    },
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: MockNotification,
  })

  const fallbackEndAt = Date.now() + 6_000
  assert.doesNotThrow(() => {
    scheduleRestNotification(fallbackEndAt, '休息结束 · 卧推', '可以开始下一组', '卧推')
  })

  t.mock.timers.tick(6_000)
  assert.equal(instances.length, 1)
  assert.equal(instances[0].title, '休息结束 · 卧推')
  assert.equal(instances[0].body, '可以开始下一组')
  assert.equal(instances[0].tag, restNotificationTag(fallbackEndAt))

  assert.doesNotThrow(() => {
    cancelRestNotification()
  })
  assert.equal(instances[0].closed, true)

  // Also verify throwing scheduleRestTimer does not throw when Notification API is absent.
  installGlobals(t, {
    window: {
      JiNative: {
        scheduleRestTimer() {
          throw new Error('Android WebView bridge detached')
        },
        cancelRestTimer() {
          throw new Error('Android WebView bridge detached')
        },
      },
    },
    document: { hidden: true, visibilityState: 'hidden' },
    Notification: undefined,
  })

  assert.doesNotThrow(() => {
    scheduleRestNotification(Date.now() + 5_000, '休息结束', '可以开始下一组', '深蹲')
    cancelRestNotification()
  })
})
