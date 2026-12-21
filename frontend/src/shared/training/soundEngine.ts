import { useEffect, useSyncExternalStore } from 'react'
import {
  cancelNativeVibration,
  setNativeForegroundAlertActive,
  stopNativeRestAlert,
  triggerNativeVibration,
} from './restNotification'
import { type SoundPreset, type TrainingSoundPreferences } from './soundPreferences'

export type TrainingSoundCue = 'restEnd' | 'countdown' | 'setComplete' | 'workoutComplete'

export type PlayCueOptions = {
  countdownSecond?: number
}

type AudioContextConstructor = new () => AudioContext

let sharedContext: AudioContext | null = null

function getAudioContextConstructor(): AudioContextConstructor | undefined {
  if (typeof window === 'undefined') return undefined
  if (typeof window.AudioContext === 'function') {
    return window.AudioContext
  }
  const webkit = (window as Window & { webkitAudioContext?: AudioContextConstructor })
    .webkitAudioContext
  return typeof webkit === 'function' ? webkit : undefined
}

export function isTrainingAudioSupported(): boolean {
  return getAudioContextConstructor() !== undefined
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor()
  if (!Ctor) return null
  if (sharedContext && sharedContext.state !== 'closed') {
    return sharedContext
  }
  try {
    sharedContext = new Ctor()
    return sharedContext
  } catch {
    return null
  }
}

function isAudioContextRunning(context: AudioContext): boolean {
  return context.state === 'running'
}

export async function unlockTrainingAudio(): Promise<boolean> {
  const context = getOrCreateAudioContext()
  if (!context) return false
  if (isAudioContextRunning(context)) return true
  try {
    await context.resume()
    return isAudioContextRunning(context)
  } catch {
    return false
  }
}

export function useTrainingAudioUnlock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !isTrainingAudioSupported()) return

    let disposed = false
    let listening = false

    const detach = () => {
      if (!listening) return
      listening = false
      window.removeEventListener('pointerdown', handleGesture, true)
      window.removeEventListener('keydown', handleGesture, true)
    }

    const attach = () => {
      if (disposed || listening) return
      listening = true
      window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true })
      window.addEventListener('keydown', handleGesture, { capture: true, passive: true })
    }

    const handleGesture = () => {
      if (disposed) return
      void unlockTrainingAudio().then((ready) => {
        if (ready || disposed) detach()
      })
    }

    const ensureUnlocked = () => {
      if (disposed) return
      if (sharedContext && sharedContext.state === 'running') {
        detach()
        return
      }
      attach()
      void unlockTrainingAudio().then((ready) => {
        if (ready && !disposed) detach()
      })
    }

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        ensureUnlocked()
      }
    }

    if (!sharedContext || sharedContext.state !== 'running') {
      attach()
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility)
    }
    window.addEventListener('pageshow', ensureUnlocked)

    return () => {
      disposed = true
      detach()
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility)
      }
      window.removeEventListener('pageshow', ensureUnlocked)
    }
  }, [enabled])
}

type ToneStep = {
  freq: number
  delaySec: number
  durationSec: number
  gainScale?: number
  type?: OscillatorType
}

function perceptualGain(volume: number, maxGain = 0.28): number {
  const clamped = Math.min(100, Math.max(10, volume))
  return Math.pow(clamped / 100, 1.6) * maxGain
}

function scheduleTone(context: AudioContext, baseGain: number, step: ToneStep): void {
  const startAt = context.currentTime + step.delaySec
  const stopAt = startAt + step.durationSec
  const peak = Math.max(0.002, baseGain * (step.gainScale ?? 1))

  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.type = step.type ?? 'sine'
  oscillator.frequency.setValueAtTime(step.freq, startAt)

  const attackSec = Math.min(0.01, step.durationSec * 0.2)
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.linearRampToValueAtTime(peak, startAt + attackSec)
  gain.gain.exponentialRampToValueAtTime(0.0008, stopAt)

  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.onended = () => {
    oscillator.disconnect()
    gain.disconnect()
  }

  oscillator.start(startAt)
  oscillator.stop(stopAt + 0.01)
}

function buildCueSteps(
  preset: SoundPreset,
  cue: TrainingSoundCue,
  options?: PlayCueOptions,
): ToneStep[] {
  const finalCountdown = options?.countdownSecond === 1
  if (preset === 'CHIME') {
    switch (cue) {
      case 'restEnd':
        return [
          { freq: 1046.5, delaySec: 0, durationSec: 0.22, gainScale: 0.95, type: 'sine' },
          { freq: 1567.98, delaySec: 0.11, durationSec: 0.34, gainScale: 1, type: 'triangle' },
        ]
      case 'countdown':
        return [
          {
            freq: finalCountdown ? 1046.5 : 880,
            delaySec: 0,
            durationSec: 0.08,
            gainScale: finalCountdown ? 0.72 : 0.58,
            type: 'sine',
          },
        ]
      case 'setComplete':
        return [
          { freq: 783.99, delaySec: 0, durationSec: 0.07, gainScale: 0.55, type: 'sine' },
          { freq: 1046.5, delaySec: 0.045, durationSec: 0.09, gainScale: 0.65, type: 'sine' },
        ]
      case 'workoutComplete':
        return [
          { freq: 523.25, delaySec: 0, durationSec: 0.14, gainScale: 0.75, type: 'sine' },
          { freq: 659.25, delaySec: 0.09, durationSec: 0.16, gainScale: 0.85, type: 'sine' },
          { freq: 783.99, delaySec: 0.18, durationSec: 0.18, gainScale: 0.9, type: 'sine' },
          { freq: 1046.5, delaySec: 0.27, durationSec: 0.38, gainScale: 1, type: 'triangle' },
        ]
    }
  }

  if (preset === 'BEEP') {
    switch (cue) {
      case 'restEnd':
        return [
          { freq: 880, delaySec: 0, durationSec: 0.11, gainScale: 0.9, type: 'square' },
          { freq: 1174.66, delaySec: 0.14, durationSec: 0.18, gainScale: 0.95, type: 'square' },
        ]
      case 'countdown':
        return [
          {
            freq: finalCountdown ? 880 : 659.25,
            delaySec: 0,
            durationSec: 0.065,
            gainScale: finalCountdown ? 0.62 : 0.48,
            type: 'triangle',
          },
        ]
      case 'setComplete':
        return [
          { freq: 932.33, delaySec: 0, durationSec: 0.075, gainScale: 0.55, type: 'triangle' },
        ]
      case 'workoutComplete':
        return [
          { freq: 880, delaySec: 0, durationSec: 0.1, gainScale: 0.75, type: 'triangle' },
          { freq: 1046.5, delaySec: 0.12, durationSec: 0.1, gainScale: 0.85, type: 'triangle' },
          { freq: 1318.51, delaySec: 0.24, durationSec: 0.26, gainScale: 0.95, type: 'triangle' },
        ]
    }
  }

  if (preset === 'BELL') {
    switch (cue) {
      case 'restEnd':
        return [
          { freq: 783.99, delaySec: 0, durationSec: 0.42, gainScale: 1, type: 'sine' },
          { freq: 1567.98, delaySec: 0, durationSec: 0.3, gainScale: 0.48, type: 'sine' },
          { freq: 2110, delaySec: 0, durationSec: 0.18, gainScale: 0.26, type: 'sine' },
        ]
      case 'countdown':
        return [
          {
            freq: finalCountdown ? 1174.66 : 987.77,
            delaySec: 0,
            durationSec: 0.09,
            gainScale: finalCountdown ? 0.65 : 0.52,
            type: 'sine',
          },
        ]
      case 'setComplete':
        return [
          { freq: 1174.66, delaySec: 0, durationSec: 0.11, gainScale: 0.58, type: 'sine' },
          { freq: 2349.32, delaySec: 0, durationSec: 0.07, gainScale: 0.22, type: 'sine' },
        ]
      case 'workoutComplete':
        return [
          { freq: 783.99, delaySec: 0, durationSec: 0.28, gainScale: 0.85, type: 'sine' },
          { freq: 1174.66, delaySec: 0.15, durationSec: 0.45, gainScale: 1, type: 'sine' },
          { freq: 2349.32, delaySec: 0.15, durationSec: 0.26, gainScale: 0.35, type: 'sine' },
        ]
    }
  }

  // SOFT
  switch (cue) {
    case 'restEnd':
      return [
        { freq: 523.25, delaySec: 0, durationSec: 0.22, gainScale: 0.9, type: 'sine' },
        { freq: 659.25, delaySec: 0.13, durationSec: 0.3, gainScale: 0.95, type: 'sine' },
      ]
    case 'countdown':
      return [
        {
          freq: finalCountdown ? 523.25 : 440,
          delaySec: 0,
          durationSec: 0.085,
          gainScale: finalCountdown ? 0.68 : 0.54,
          type: 'sine',
        },
      ]
    case 'setComplete':
      return [{ freq: 587.33, delaySec: 0, durationSec: 0.085, gainScale: 0.55, type: 'sine' }]
    case 'workoutComplete':
      return [
        { freq: 523.25, delaySec: 0, durationSec: 0.18, gainScale: 0.8, type: 'sine' },
        { freq: 659.25, delaySec: 0.11, durationSec: 0.22, gainScale: 0.85, type: 'sine' },
        { freq: 783.99, delaySec: 0.22, durationSec: 0.34, gainScale: 0.95, type: 'sine' },
      ]
  }
}

export function triggerTrainingVibration(cue: TrainingSoundCue): boolean {
  const pattern =
    cue === 'restEnd'
      ? [220, 100, 220]
      : cue === 'countdown'
        ? 35
        : cue === 'setComplete'
          ? 28
          : [120, 70, 120, 70, 240]
  if (triggerNativeVibration(pattern)) {
    return true
  }
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false
  }
  try {
    return navigator.vibrate(pattern)
  } catch {
    return false
  }
}

export function previewTrainingVibration(): boolean {
  return triggerTrainingVibration('restEnd')
}

function isCueEnabled(cue: TrainingSoundCue, prefs: TrainingSoundPreferences): boolean {
  switch (cue) {
    case 'restEnd':
      return prefs.restEndEnabled
    case 'countdown':
      return prefs.countdownEnabled
    case 'setComplete':
      return prefs.setCompleteEnabled
    case 'workoutComplete':
      return prefs.workoutCompleteEnabled
  }
}

function playPresetCue(
  context: AudioContext,
  preset: SoundPreset,
  volume: number,
  cue: TrainingSoundCue,
  options?: PlayCueOptions,
): boolean {
  if (context.state !== 'running') return false
  const baseGain = perceptualGain(volume)
  const steps = buildCueSteps(preset, cue, options)
  for (const step of steps) {
    scheduleTone(context, baseGain, step)
  }
  return true
}

export function playTrainingCue(
  cue: TrainingSoundCue,
  prefs: TrainingSoundPreferences,
  options?: PlayCueOptions,
): boolean {
  if (!isCueEnabled(cue, prefs)) return false
  const vibrated = prefs.vibrationEnabled ? triggerTrainingVibration(cue) : false
  if (!prefs.enabled) return vibrated
  const context = getOrCreateAudioContext()
  if (!context) return vibrated
  if (context.state === 'running') {
    return playPresetCue(context, prefs.preset, prefs.volume, cue, options) || vibrated
  }
  void unlockTrainingAudio().then((ready) => {
    if (ready && sharedContext) {
      playPresetCue(sharedContext, prefs.preset, prefs.volume, cue, options)
    }
  })
  return vibrated
}

export async function previewTrainingSound(
  preset: SoundPreset,
  volume: number,
  cue: TrainingSoundCue = 'restEnd',
): Promise<boolean> {
  const ready = await unlockTrainingAudio()
  if (!ready || !sharedContext) return false
  return playPresetCue(sharedContext, preset, volume, cue)
}

let restAlertActive = false
let restAlertIntervalId: ReturnType<typeof setInterval> | null = null
let restAlertStopTimeoutId: ReturnType<typeof setTimeout> | null = null
const restAlertListeners = new Set<() => void>()

function publishRestAlert() {
  restAlertListeners.forEach((listener) => listener())
}

function subscribeRestAlert(listener: () => void) {
  restAlertListeners.add(listener)
  return () => {
    restAlertListeners.delete(listener)
  }
}

export function useActiveRestAlert(): boolean {
  return useSyncExternalStore(subscribeRestAlert, () => restAlertActive)
}

export function syncNativeRestAlertActive(active: boolean): void {
  if (restAlertActive !== active) {
    restAlertActive = active
    publishRestAlert()
  }
}

export function stopRestEndAlert(options?: { notifyNativeStop?: boolean }): void {
  if (restAlertIntervalId !== null) {
    clearInterval(restAlertIntervalId)
    restAlertIntervalId = null
  }
  if (restAlertStopTimeoutId !== null) {
    clearTimeout(restAlertStopTimeoutId)
    restAlertStopTimeoutId = null
  }
  cancelNativeVibration()
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0)
    } catch {
      // 忽略受限环境抛出的振动停止异常。
    }
  }
  if (options?.notifyNativeStop !== false) {
    stopNativeRestAlert()
  }
  setNativeForegroundAlertActive(false)
  if (restAlertActive) {
    restAlertActive = false
    publishRestAlert()
  }
}

export function startRestEndAlert(prefs: TrainingSoundPreferences): boolean {
  stopRestEndAlert({ notifyNativeStop: false })
  if (!prefs.restEndEnabled || (!prefs.enabled && !prefs.vibrationEnabled)) {
    return false
  }
  playTrainingCue('restEnd', prefs)
  if (prefs.restAlertMode === 'ONCE') {
    return true
  }
  const periodMs = prefs.restAlertMode === 'LOOP' ? 1500 : 5000
  restAlertActive = true
  setNativeForegroundAlertActive(true)
  publishRestAlert()
  restAlertIntervalId = setInterval(() => {
    playTrainingCue('restEnd', prefs)
  }, periodMs)
  if (prefs.restAlertDurationSeconds > 0) {
    restAlertStopTimeoutId = setTimeout(() => {
      stopRestEndAlert()
    }, prefs.restAlertDurationSeconds * 1000)
  }
  return true
}
