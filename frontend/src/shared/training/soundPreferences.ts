import { useEffect, useSyncExternalStore } from 'react'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { cancelRestNotification } from './restNotification'

export const SOUND_PRESETS = ['CHIME', 'BEEP', 'BELL', 'SOFT'] as const

export type SoundPreset = (typeof SOUND_PRESETS)[number]

export const REST_ALERT_MODES = ['ONCE', 'INTERVAL', 'LOOP'] as const

export type RestAlertMode = (typeof REST_ALERT_MODES)[number]

export const REST_ALERT_DURATION_PRESETS = [5, 10, 15, 30, 60, 0] as const

export type TrainingSoundPreferences = {
  enabled: boolean
  preset: SoundPreset
  volume: number
  restEndEnabled: boolean
  countdownEnabled: boolean
  setCompleteEnabled: boolean
  workoutCompleteEnabled: boolean
  vibrationEnabled: boolean
  restAlertMode: RestAlertMode
  restAlertDurationSeconds: number
}

export type TrainingPreferences = {
  version: number
  sound: TrainingSoundPreferences
}

export const defaultTrainingSoundPreferences: TrainingSoundPreferences = {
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
}

let owner = ''
let current: TrainingPreferences | undefined
let writeQueue: Promise<unknown> = Promise.resolve()
const listeners = new Set<() => void>()
const publish = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function normalizeRestAlertDuration(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return defaultTrainingSoundPreferences.restAlertDurationSeconds
  }
  const rounded = Math.round(value)
  if (rounded === 0) return 0
  return Math.min(120, Math.max(5, rounded))
}

function normalizeSoundPreferences(
  value?: Partial<TrainingSoundPreferences>,
): TrainingSoundPreferences {
  const preset =
    value?.preset && SOUND_PRESETS.includes(value.preset)
      ? value.preset
      : defaultTrainingSoundPreferences.preset
  const restAlertMode =
    value?.restAlertMode && REST_ALERT_MODES.includes(value.restAlertMode)
      ? value.restAlertMode
      : defaultTrainingSoundPreferences.restAlertMode
  const rawVolume = value?.volume
  const volume =
    typeof rawVolume === 'number' && Number.isFinite(rawVolume)
      ? Math.min(100, Math.max(10, Math.round(rawVolume)))
      : defaultTrainingSoundPreferences.volume
  return {
    enabled: value?.enabled ?? defaultTrainingSoundPreferences.enabled,
    preset,
    volume,
    restEndEnabled: value?.restEndEnabled ?? defaultTrainingSoundPreferences.restEndEnabled,
    countdownEnabled: value?.countdownEnabled ?? defaultTrainingSoundPreferences.countdownEnabled,
    setCompleteEnabled:
      value?.setCompleteEnabled ?? defaultTrainingSoundPreferences.setCompleteEnabled,
    workoutCompleteEnabled:
      value?.workoutCompleteEnabled ?? defaultTrainingSoundPreferences.workoutCompleteEnabled,
    vibrationEnabled: value?.vibrationEnabled ?? defaultTrainingSoundPreferences.vibrationEnabled,
    restAlertMode,
    restAlertDurationSeconds: normalizeRestAlertDuration(value?.restAlertDurationSeconds),
  }
}

export function acceptTrainingPreferences(value: TrainingPreferences) {
  if (current && value.version < current.version) return
  current = {
    version: value.version,
    sound: normalizeSoundPreferences(value.sound),
  }
  publish()
}

export async function refreshTrainingPreferences(signal?: AbortSignal) {
  const user = owner
  const value = await requestJson<TrainingPreferences>('/api/v1/training-preferences', { signal })
  if (!signal?.aborted && user === owner) acceptTrainingPreferences(value)
  return value
}

export async function saveTrainingSoundPreferences(
  sound: TrainingSoundPreferences,
  version: number,
  signal?: AbortSignal,
) {
  const user = owner
  const normalized = normalizeSoundPreferences(sound)
  const value = await requestJson<TrainingPreferences>('/api/v1/training-preferences', {
    method: 'PUT',
    signal,
    body: JSON.stringify({
      operationId: crypto.randomUUID(),
      version,
      sound: normalized,
    }),
  })
  if (!signal?.aborted && user === owner) acceptTrainingPreferences(value)
  return value
}

export function updateTrainingSoundPreferences(
  patch: Partial<TrainingSoundPreferences>,
  signal?: AbortSignal,
): Promise<TrainingPreferences> {
  const user = owner
  const task = writeQueue.then(async () => {
    if (signal?.aborted || user !== owner) {
      throw new DOMException('Aborted', 'AbortError')
    }
    const base = current && user === owner ? current : await refreshTrainingPreferences(signal)
    if (signal?.aborted || user !== owner) {
      throw new DOMException('Aborted', 'AbortError')
    }
    const nextSound = normalizeSoundPreferences({ ...base.sound, ...patch })
    try {
      return await saveTrainingSoundPreferences(nextSound, base.version, signal)
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        error.code === 'TRAINING_VERSION_CONFLICT'
      ) {
        const latest = await refreshTrainingPreferences(signal)
        if (signal?.aborted || user !== owner) {
          throw new DOMException('Aborted', 'AbortError')
        }
        const retriedSound = normalizeSoundPreferences({ ...latest.sound, ...patch })
        return await saveTrainingSoundPreferences(retriedSound, latest.version, signal)
      }
      throw error
    }
  })
  writeQueue = task.catch(() => undefined)
  return task
}

export function useTrainingPreferences() {
  return useSyncExternalStore(subscribe, () => current)
}

export function useTrainingSoundPreferences() {
  return useSyncExternalStore(subscribe, () => current?.sound ?? defaultTrainingSoundPreferences)
}

const FOCUS_REFRESH_COOLDOWN_MS = 30_000

export function useTrainingPreferencesSession(userId: string) {
  const toast = useToast()
  useEffect(() => {
    owner = userId
    current = undefined
    writeQueue = Promise.resolve()
    publish()
    if (!userId) {
      cancelRestNotification()
      return
    }
    const abort = new AbortController()
    let lastFetchedAt = 0
    const refresh = (force = false) => {
      if (document.hidden) return
      const now = Date.now()
      if (!force && now - lastFetchedAt < FOCUS_REFRESH_COOLDOWN_MS) return
      lastFetchedAt = now
      void refreshTrainingPreferences(abort.signal).catch((failure: unknown) => {
        if (!abort.signal.aborted) {
          toast.showError({ id: 'training-preferences', error: describeError(failure) })
        }
      })
    }
    const onFocus = () => refresh(false)
    refresh(true)
    window.addEventListener('focus', onFocus)
    return () => {
      abort.abort()
      window.removeEventListener('focus', onFocus)
      cancelRestNotification()
      owner = ''
      current = undefined
      writeQueue = Promise.resolve()
      publish()
    }
  }, [userId, toast])
}
