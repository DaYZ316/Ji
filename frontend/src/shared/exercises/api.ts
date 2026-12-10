import type { RecordType } from './catalog'
import { requestJson } from '@/shared/api/client'
import { invalidateTags } from '@/shared/api/queryCache'

export type Metadata = {
  muscles: Record<string, string>
  equipment: Record<string, string>
  categories: Record<string, string>
  recordTypes: Record<string, string>
  difficulties?: Record<string, string>
}
export type Credit = {
  sourceName: string
  sourceUrl: string
  author: string
  license: string
  licenseUrl: string
  changes: string
}
export type Media = { path: string; caption: string; credit: Credit }
export type ExerciseTranslation = {
  name: string
  instructions: string
  tips: string
  mistakes: string
}
export type ExerciseInput = {
  name: string
  englishName: string
  aliases: string[]
  primaryMuscles: string[]
  secondaryMuscles: string[]
  equipment: string[]
  category: string
  recordType: string
  instructions: string
  tips: string
  mistakes: string
  copiedFromId?: string
}
export type ExerciseSummary = {
  provenance?: {
    copiedFromId: string
    officialSourceId: string | null
    copiedFromName: string
  } | null
  id: string
  name: string
  englishName: string
  origin: 'SYSTEM' | 'CUSTOM'
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
  primaryMuscles: string[]
  equipment: string[]
  category: string
  recordType: RecordType
  favorite: boolean
  thumbnail: string | null
  /** Up to two ordered demo frames: start and end position. Older servers omit it. */
  frames?: string[]
}
export type ExerciseDetail = Omit<ExerciseSummary, 'thumbnail' | 'frames'> &
  ExerciseInput & {
    credit: Credit
    media: Media[]
    updatedAt: string
    source?: string
    sourceId?: string | null
    difficulty?: string | null
    sourceCredit?: Credit | null
    translations?: Record<string, ExerciseTranslation>
  }
export type ExercisePage = {
  items: ExerciseSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
export type ExerciseIndexItem = {
  id: string
  origin: 'SYSTEM' | 'CUSTOM'
  names: string[]
  aliases: string[]
}
export type ExerciseE1rmPoint = {
  date: string
  workoutAt: string
  workoutId: string
  weight: number
  reps: number
  e1rm: number
}
export type ExerciseRecentSetPoint = {
  workoutAt: string
  position: number
  setType: 'NORMAL' | 'WARMUP' | 'DROP' | 'FAILURE'
  actual: {
    reps: number | null
    weight: number | null
    durationSeconds: number | null
    distanceMeters: number | null
  }
  rpe: number | null
}
export type ExerciseStats = {
  exerciseId: string
  recordType: RecordType
  bestWeight: number | null
  bestE1rm: number | null
  bestSetVolume: number | null
  totalEffectiveSets: number
  e1rmTrend: ExerciseE1rmPoint[]
  recentSets: ExerciseRecentSetPoint[]
}
export const EXERCISE_INDEX_PATH = '/api/v1/exercises/index'

export function fetchExerciseIndex(signal?: AbortSignal) {
  return requestJson<ExerciseIndexItem[]>(EXERCISE_INDEX_PATH, { signal })
}

export const exercisePath = (id: string, admin = false) =>
  `/api/v1/${admin ? 'admin/' : ''}exercises/${encodeURIComponent(id)}`

export function exerciseStatsPath(id: string, days = 90) {
  const params = new URLSearchParams({ days: String(days) })
  return `${exercisePath(id)}/stats?${params.toString()}`
}

export function fetchExerciseStats(id: string, days = 90, signal?: AbortSignal) {
  return requestJson<ExerciseStats>(exerciseStatsPath(id, days), { signal })
}

export async function saveExercise(
  input: ExerciseInput,
  id: string | undefined,
  admin: boolean,
  credit: Credit,
  media: Media[],
  signal: AbortSignal,
  translations?: Record<string, ExerciseTranslation>,
) {
  const {
    name,
    englishName,
    aliases,
    primaryMuscles,
    secondaryMuscles,
    equipment,
    category,
    recordType,
    instructions,
    tips,
    mistakes,
    copiedFromId,
  } = input
  const exercise = {
    name,
    englishName,
    aliases,
    primaryMuscles,
    secondaryMuscles,
    equipment,
    category,
    recordType,
    instructions,
    tips,
    mistakes,
    copiedFromId,
  }
  const saved = await requestJson<ExerciseDetail>(
    id ? exercisePath(id, admin) : `/api/v1/${admin ? 'admin/' : ''}exercises`,
    {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(admin ? { exercise, credit, media, translations } : exercise),
      signal,
    },
  )
  invalidateTags(['exercises:list', 'exercises:detail', 'exercises:index'])
  for (const listener of exerciseIndexListeners) listener()
  return saved
}

export async function setFavorite(id: string, favorite: boolean, signal: AbortSignal) {
  await requestJson<void>(exercisePath(id) + '/favorite', {
    method: favorite ? 'PUT' : 'DELETE',
    signal,
  })
  invalidateTags(['exercises:list', 'exercises:detail'])
  for (const listener of favoriteListeners) listener()
}

const favoriteListeners = new Set<() => void>()
const exerciseIndexListeners = new Set<() => void>()

export function subscribeFavorites(listener: () => void) {
  favoriteListeners.add(listener)
  return () => {
    favoriteListeners.delete(listener)
  }
}

export function subscribeExerciseIndex(listener: () => void) {
  exerciseIndexListeners.add(listener)
  return () => {
    exerciseIndexListeners.delete(listener)
  }
}

export const setExerciseStatus = async (
  id: string,
  status: string,
  admin: boolean,
  signal: AbortSignal,
) => {
  const updated = await requestJson<ExerciseDetail>(exercisePath(id, admin) + '/status', {
    method: 'PUT',
    body: JSON.stringify({ status }),
    signal,
  })
  invalidateTags(['exercises:list', 'exercises:detail', 'exercises:index'])
  for (const listener of exerciseIndexListeners) listener()
  return updated
}

export function exerciseReturn(value: string | null, admin: boolean) {
  const base = admin ? '/admin/exercises' : '/exercises'
  if (!admin && (value === '/admin/exercises' || value?.startsWith('/admin/exercises?')))
    return value
  return value === base || value?.startsWith(base + '?') ? value : base
}

export function sourceLink(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
  } catch {
    return undefined
  }
}
