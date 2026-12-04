import { requestJson } from '@/shared/api/client'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import type { ExerciseStats } from '@/shared/exercises/api'

export type MuscleSetCount = {
  muscle: string
  primarySets: number
  secondarySets: number
}

export type MuscleDistribution = {
  days: number
  totalEffectiveSets: number
  workoutCount: number
  muscles: MuscleSetCount[]
}

export type WorkoutCalendarDay = {
  date: string
  recordCount: number
  completed: number
  endedEarly: number
  abandoned: number
  completedSets: number
}

export type WorkoutCalendar = {
  month: string
  timeZone: string
  days: WorkoutCalendarDay[]
}

export type RecentExercise = {
  id: string
  name: string
  recordType: string
}

function currentMonthString(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function recentExercisesPath(limit = 6) {
  return '/api/v1/exercises/recent?limit=' + limit
}

export function exerciseProgressStatsPath(id: string, timeZone: string, days = 180) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return '/api/v1/exercises/' + encodeURIComponent(id) + '/stats?' + params.toString()
}

export function muscleStatsPath(days: 7 | 30, timeZone: string) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return '/api/v1/workouts/stats/muscles?' + params.toString()
}

export function workoutCalendarPath(month: string, timeZone: string) {
  const params = new URLSearchParams({ month, timeZone })
  return '/api/v1/workouts/calendar?' + params.toString()
}

export function readCachedRecentExercises(limit = 6) {
  return readQuery<RecentExercise[]>(recentExercisesPath(limit))?.data
}

export function readCachedExerciseProgressStats(id: string, timeZone: string, days = 180) {
  return readQuery<ExerciseStats>(exerciseProgressStatsPath(id, timeZone, days))?.data
}

export function readCachedMuscleStats(days: 7 | 30, timeZone: string) {
  return readQuery<MuscleDistribution>(muscleStatsPath(days, timeZone))?.data
}

export function readCachedWorkoutCalendar(month: string, timeZone: string) {
  return readQuery<WorkoutCalendar>(workoutCalendarPath(month, timeZone))?.data
}

export function fetchRecentExercises(limit = 6, signal?: AbortSignal) {
  const path = recentExercisesPath(limit)
  return fetchQuery(
    path,
    (nextSignal) => requestJson<RecentExercise[]>(path, { signal: nextSignal }),
    {
      staleMs: 60_000,
      tags: ['progress:training'],
      signal,
    },
  )
}

export function fetchExerciseProgressStats(
  id: string,
  timeZone: string,
  days = 180,
  signal?: AbortSignal,
) {
  const path = exerciseProgressStatsPath(id, timeZone, days)
  return fetchQuery(
    path,
    (nextSignal) => requestJson<ExerciseStats>(path, { signal: nextSignal }),
    {
      staleMs: 60_000,
      tags: ['exercises:stats', 'progress:training'],
      signal,
    },
  )
}

export function fetchMuscleStats(days: 7 | 30, timeZone: string, signal?: AbortSignal) {
  const path = muscleStatsPath(days, timeZone)
  return fetchQuery(
    path,
    (nextSignal) => requestJson<MuscleDistribution>(path, { signal: nextSignal }),
    {
      staleMs: 60_000,
      tags: ['training:history', 'progress:training'],
      signal,
    },
  )
}

export function fetchWorkoutCalendar(month: string, timeZone: string, signal?: AbortSignal) {
  const path = workoutCalendarPath(month, timeZone)
  const isCurrent = month === currentMonthString()
  return fetchQuery(
    path,
    (nextSignal) => requestJson<WorkoutCalendar>(path, { signal: nextSignal }),
    {
      staleMs: isCurrent ? 60_000 : 600_000,
      maxAgeMs: isCurrent ? 300_000 : 1_800_000,
      tags: ['training:history', 'progress:training'],
      signal,
    },
  )
}
