import { useEffect } from 'react'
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
    const existing = sharedContext
    if (existing && existing.state === 'running') return

    let disposed = false
    const detach = () => {
      window.removeEventListener('pointerdown', handleGesture, true)
      window.removeEventListener('keydown', handleGesture, true)
    }
    const handleGesture = () => {
      if (disposed) return
      void unlockTrainingAudio().then((ready) => {
        if (ready || disposed) detach()
      })
    }

    window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true })
    window.addEventListener('keydown', handleGesture, { capture: true, passive: true })
    return () => {
      disposed = true
      detach()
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
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false
  }
  const pattern =
    cue === 'restEnd'
      ? [140, 80, 140]
      : cue === 'countdown'
        ? 30
        : cue === 'setComplete'
          ? 25
          : [100, 60, 100, 60, 220]
  try {
    return navigator.vibrate(pattern)
  } catch {
    return false
  }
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
  if (!prefs.enabled || !isCueEnabled(cue, prefs)) return false
  if (prefs.vibrationEnabled) {
    triggerTrainingVibration(cue)
  }
  const context = getOrCreateAudioContext()
  if (!context) return false
  if (context.state === 'running') {
    return playPresetCue(context, prefs.preset, prefs.volume, cue, options)
  }
  if (cue === 'setComplete' || cue === 'workoutComplete') {
    void unlockTrainingAudio().then((ready) => {
      if (ready && sharedContext) {
        playPresetCue(sharedContext, prefs.preset, prefs.volume, cue, options)
      }
    })
  }
  return false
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
