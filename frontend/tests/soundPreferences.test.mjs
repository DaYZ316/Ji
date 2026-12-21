import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'

registerHooks({
  load(url, context, nextLoad) {
    const { pathname } = new URL(url)
    if (pathname.endsWith('/toastContext.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const useToast = () => ({showError() {}, show() {}})',
      }
    }
    return nextLoad(url, context)
  },
})

let slots = []
let cursor = 0
let cleanups = []
const changed = (old, dependencies) =>
  !old || !dependencies || dependencies.some((value, index) => old.dependencies[index] !== value)

function runEffect(effect, dependencies) {
  const index = cursor++
  const old = slots[index]
  if (changed(old, dependencies)) {
    old?.cleanup?.()
    const cleanup = effect()
    slots[index] = { cleanup, dependencies }
    if (cleanup) cleanups.push(cleanup)
  }
}

mock.module('react', {
  namedExports: {
    ...React,
    useSyncExternalStore: (_, get) => get(),
    useEffect: runEffect,
  },
})

class MockApiError extends Error {
  constructor(status, problem = {}) {
    super(problem.detail ?? `HTTP ${status}`)
    this.status = status
    this.code = problem.code
  }
}

let requests = []
let respond = async () => ({
  version: 0,
  sound: {
    enabled: true,
    preset: 'CHIME',
    volume: 75,
    restEndEnabled: true,
    countdownEnabled: true,
    setCompleteEnabled: true,
    workoutCompleteEnabled: true,
    vibrationEnabled: true,
    restAlertMode: 'ONCE',
    restAlertDurationSeconds: 15,
  },
})

mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError: MockApiError,
    describeError: (error) => error,
    requestJson: async (path, options) => {
      requests.push({ path, ...options })
      return respond(path, options)
    },
  },
})

const prefs = await import('../src/shared/training/soundPreferences.ts')
const engine = await import('../src/shared/training/soundEngine.ts')

test('training sound preferences default to enabled and handle conflict retry and account isolation', async () => {
  assert.equal(prefs.defaultTrainingSoundPreferences.enabled, true)
  assert.equal(prefs.defaultTrainingSoundPreferences.preset, 'CHIME')
  assert.equal(prefs.defaultTrainingSoundPreferences.volume, 75)
  assert.equal(prefs.defaultTrainingSoundPreferences.restAlertMode, 'ONCE')
  assert.equal(prefs.defaultTrainingSoundPreferences.restAlertDurationSeconds, 15)
  assert.deepEqual(prefs.useTrainingSoundPreferences(), prefs.defaultTrainingSoundPreferences)

  globalThis.document = { hidden: false }
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
  }

  slots = []
  cursor = 0
  requests = []
  let serverState = {
    version: 0,
    sound: { ...prefs.defaultTrainingSoundPreferences },
  }
  respond = async (_, options) => {
    if (options?.method === 'PUT') {
      const body = JSON.parse(options.body)
      if (body.version !== serverState.version) {
        throw new MockApiError(409, { code: 'TRAINING_VERSION_CONFLICT' })
      }
      serverState = { version: serverState.version + 1, sound: body.sound }
      return serverState
    }
    return serverState
  }

  prefs.useTrainingPreferencesSession('user-a')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(requests.length, 1)
  assert.equal(requests[0].path, '/api/v1/training-preferences')
  assert.equal(prefs.useTrainingPreferences()?.version, 0)

  // Simulate remote update causing 409 on stale local version; updateTrainingSoundPreferences retries once.
  serverState = {
    version: 2,
    sound: { ...prefs.defaultTrainingSoundPreferences, volume: 65 },
  }
  requests = []
  const saved = await prefs.updateTrainingSoundPreferences({ preset: 'BELL', enabled: false })
  assert.equal(saved.version, 3)
  assert.equal(saved.sound.preset, 'BELL')
  assert.equal(saved.sound.enabled, false)
  assert.equal(saved.sound.volume, 65)
  assert.equal(requests.length, 3)

  // Account switch discards stale in-flight responses.
  let finishOldFetch
  respond = () =>
    new Promise((resolve) => {
      finishOldFetch = resolve
    })
  const staleRefresh = prefs.refreshTrainingPreferences(new AbortController().signal)
  const resolveStale = finishOldFetch
  cleanups.forEach((cleanup) => cleanup())
  cleanups = []
  slots = []
  cursor = 0
  respond = async () => ({
    version: 0,
    sound: { ...prefs.defaultTrainingSoundPreferences },
  })
  prefs.useTrainingPreferencesSession('user-b')
  resolveStale({
    version: 99,
    sound: { ...prefs.defaultTrainingSoundPreferences, enabled: false, preset: 'BEEP' },
  })
  await staleRefresh
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(prefs.useTrainingSoundPreferences().enabled, true)
  assert.equal(prefs.useTrainingSoundPreferences().preset, 'CHIME')
  cleanups.forEach((cleanup) => cleanup())
  cleanups = []
})

test('soundEngine synthesizes cues when running and degrades gracefully without AudioContext or vibrate', async () => {
  const originalWindow = globalThis.window
  const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')

  // Without AudioContext or navigator.vibrate, calls do not throw.
  globalThis.window = {}
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {},
  })
  assert.equal(engine.isTrainingAudioSupported(), false)
  assert.equal(await engine.unlockTrainingAudio(), false)
  assert.equal(engine.playTrainingCue('restEnd', prefs.defaultTrainingSoundPreferences), false)
  assert.equal(engine.triggerTrainingVibration('restEnd'), false)

  // With mock AudioContext & navigator.vibrate, cues respect toggles and presets.
  const startedFrequencies = []
  const vibrationPatterns = []
  class FakeAudioContext {
    constructor() {
      this.state = 'suspended'
      this.currentTime = 0
      this.destination = {}
    }
    async resume() {
      this.state = 'running'
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: {
          setValueAtTime: (freq) => startedFrequencies.push(freq),
        },
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
        onended: null,
      }
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        disconnect() {},
      }
    }
  }

  globalThis.window = { AudioContext: FakeAudioContext }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      vibrate: (pattern) => {
        vibrationPatterns.push(pattern)
        return true
      },
    },
  })

  assert.equal(engine.isTrainingAudioSupported(), true)
  assert.equal(await engine.previewTrainingSound('BELL', 80, 'restEnd'), true)
  assert.ok(startedFrequencies.length > 0)

  startedFrequencies.length = 0
  vibrationPatterns.length = 0
  assert.equal(
    engine.playTrainingCue('countdown', {
      ...prefs.defaultTrainingSoundPreferences,
      countdownEnabled: false,
    }),
    false,
  )
  assert.equal(startedFrequencies.length, 0)
  assert.equal(vibrationPatterns.length, 0)

  assert.equal(
    engine.playTrainingCue('setComplete', {
      ...prefs.defaultTrainingSoundPreferences,
      preset: 'SOFT',
      volume: 100,
    }),
    true,
  )
  assert.ok(startedFrequencies.length > 0)
  assert.equal(vibrationPatterns.length, 1)

  // Vibration works independently even when sound master toggle is off.
  startedFrequencies.length = 0
  vibrationPatterns.length = 0
  assert.equal(
    engine.playTrainingCue('restEnd', {
      ...prefs.defaultTrainingSoundPreferences,
      enabled: false,
      vibrationEnabled: true,
    }),
    true,
  )
  assert.equal(startedFrequencies.length, 0)
  assert.equal(vibrationPatterns.length, 1)

  globalThis.window = originalWindow
  if (originalNavigatorDescriptor) {
    Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor)
  }
})

test('rest alert controller handles ONCE, INTERVAL, LOOP and auto-stop / manual stop', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  const originalWindow = globalThis.window
  const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const vibrationPulses = []
  let cancelVibrations = 0

  globalThis.window = {}
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      vibrate: (pattern) => {
        if (pattern === 0) {
          cancelVibrations += 1
        } else {
          vibrationPulses.push(pattern)
        }
        return true
      },
    },
  })

  // ONCE plays once and does not keep active state.
  assert.equal(
    engine.startRestEndAlert({
      ...prefs.defaultTrainingSoundPreferences,
      enabled: false,
      vibrationEnabled: true,
      restAlertMode: 'ONCE',
    }),
    true,
  )
  assert.equal(engine.useActiveRestAlert(), false)
  assert.equal(vibrationPulses.length, 1)

  // LOOP fires immediately and every 1.5s, then auto-stops after durationSeconds (5s).
  vibrationPulses.length = 0
  assert.equal(
    engine.startRestEndAlert({
      ...prefs.defaultTrainingSoundPreferences,
      enabled: false,
      vibrationEnabled: true,
      restAlertMode: 'LOOP',
      restAlertDurationSeconds: 5,
    }),
    true,
  )
  assert.equal(engine.useActiveRestAlert(), true)
  assert.equal(vibrationPulses.length, 1)

  t.mock.timers.tick(1500)
  assert.equal(vibrationPulses.length, 2)
  t.mock.timers.tick(1500)
  assert.equal(vibrationPulses.length, 3)
  t.mock.timers.tick(2000)
  assert.equal(engine.useActiveRestAlert(), false)

  // INTERVAL fires every 5s until stopped manually when duration is 0.
  vibrationPulses.length = 0
  cancelVibrations = 0
  assert.equal(
    engine.startRestEndAlert({
      ...prefs.defaultTrainingSoundPreferences,
      enabled: false,
      vibrationEnabled: true,
      restAlertMode: 'INTERVAL',
      restAlertDurationSeconds: 0,
    }),
    true,
  )
  assert.equal(engine.useActiveRestAlert(), true)
  t.mock.timers.tick(5000)
  assert.equal(vibrationPulses.length, 2)
  const cancelsBeforeManualStop = cancelVibrations
  engine.stopRestEndAlert()
  assert.equal(engine.useActiveRestAlert(), false)
  assert.equal(cancelVibrations, cancelsBeforeManualStop + 1)
  t.mock.timers.tick(10_000)
  assert.equal(vibrationPulses.length, 2)

  // Native rest alert state sync updates active indicator without starting web timers.
  engine.syncNativeRestAlertActive(true)
  assert.equal(engine.useActiveRestAlert(), true)
  t.mock.timers.tick(10_000)
  assert.equal(vibrationPulses.length, 2)
  engine.syncNativeRestAlertActive(false)
  assert.equal(engine.useActiveRestAlert(), false)
  engine.syncNativeRestAlertActive(true)
  assert.equal(engine.useActiveRestAlert(), true)
  engine.stopRestEndAlert()
  assert.equal(engine.useActiveRestAlert(), false)

  globalThis.window = originalWindow
  if (originalNavigatorDescriptor) {
    Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor)
  }
})
