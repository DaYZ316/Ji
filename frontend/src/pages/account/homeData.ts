import { useEffect, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import {
  profilePath as nutritionProfilePath,
  type Daily,
  type NutritionProfile,
} from '@/shared/nutrition/api'
import type { WorkoutSummary } from '@/shared/training/currentWorkout'
import { SCHEDULE_UPDATED_EVENT, type TodaySchedule } from '@/shared/training/weeklySchedule'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import type { Profile } from './api'

export type HomePlan = { id: string; name: string; exerciseCount: number }
export type HomeCalendarDay = { date: string; recordCount: number; completedSets: number }
export type HomeCalendar = { month: string; days: HomeCalendarDay[] }
export type RecoveryStatus = 'FRESH' | 'RECOVERING' | 'FATIGUED'
export type MuscleRecovery = {
  muscle: string
  setsLast7Days: number
  hoursSinceLastTrained: number | null
  status: RecoveryStatus
}
export type RecommendedPlan = {
  id: string
  name: string
  version: number
  exerciseCount: number
  targetMuscles: string[]
  reasonCode: string
}
export type DailyBrief = {
  activeWorkout:
    | (WorkoutSummary & {
        startedAt?: string
        endedAt?: string | null
        completedSets?: number
        totalSets?: number
      })
    | null
  daysSinceLastWorkout: number | null
  lastWorkoutAt: string | null
  lastWorkoutName: string | null
  muscleRecovery: MuscleRecovery[]
  recommendedPlan: RecommendedPlan | null
  briefText: string
  todaySchedule?: TodaySchedule | null
}

type Resource<T> = {
  path: string
  data?: T
  loaded: boolean
  error?: ErrorDescription
}

export const homePlansPath = '/api/v1/training-plans'

export function currentTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function dailyBriefPath(timeZone = currentTimeZone()) {
  return '/api/v1/workouts/daily-brief?' + new URLSearchParams({ timeZone }).toString()
}

export function fetchDailyBrief(timeZone = currentTimeZone(), signal?: AbortSignal) {
  return requestJson<DailyBrief>(dailyBriefPath(timeZone), { signal })
}

export function startPlanWorkout(
  planId: string,
  planVersion: number,
  options?: { operationId?: string; occurredAt?: string; signal?: AbortSignal },
) {
  return requestJson<WorkoutSummary>('/api/v1/workouts', {
    method: 'POST',
    body: JSON.stringify({
      operationId: options?.operationId ?? crypto.randomUUID(),
      occurredAt: options?.occurredAt ?? new Date().toISOString(),
      planId,
      planVersion,
    }),
    signal: options?.signal,
  })
}

export function selectVisibleMuscleRecovery(
  recovery: readonly MuscleRecovery[],
  targetMuscles: readonly string[] = [],
  limit = 8,
): MuscleRecovery[] {
  const targets = new Set(targetMuscles)
  const relevant = recovery.filter(
    (item) => item.status !== 'FRESH' || targets.has(item.muscle) || item.setsLast7Days > 0,
  )
  const rank: Record<RecoveryStatus, number> = {
    FATIGUED: 0,
    RECOVERING: 1,
    FRESH: 2,
  }
  return [...relevant]
    .sort((a, b) => {
      const rankDiff = rank[a.status] - rank[b.status]
      if (rankDiff !== 0) return rankDiff
      const aTarget = targets.has(a.muscle) ? 0 : 1
      const bTarget = targets.has(b.muscle) ? 0 : 1
      if (aTarget !== bTarget) return aTarget - bTarget
      return b.setsLast7Days - a.setsLast7Days
    })
    .slice(0, limit)
}

export function currentMonth(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function currentLocalDate(now = new Date()) {
  return `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function nutritionDailyPath() {
  const params = new URLSearchParams({
    date: currentLocalDate(),
    timeZone: currentTimeZone(),
  })
  return '/api/v1/nutrition/daily?' + params.toString()
}

export function monthLength(month: string) {
  const [year, value] = month.split('-').map(Number)
  return new Date(year, value, 0).getDate()
}

export function monthStart(month: string) {
  const [year, value] = month.split('-').map(Number)
  return new Date(year, value - 1, 1, 12).toISOString()
}

export function calendarTotals(days: HomeCalendarDay[]) {
  return days.reduce(
    (total, day) => ({
      days: total.days + 1,
      records: total.records + day.recordCount,
      sets: total.sets + day.completedSets,
    }),
    { days: 0, records: 0, sets: 0 },
  )
}

function homeCalendarPath(month: string) {
  const timeZone = currentTimeZone()
  return '/api/v1/workouts/calendar?' + new URLSearchParams({ month, timeZone }).toString()
}

const HOME_EVENTS_PLANS = [
  'ji:agent-data-updated',
  'ji:plans-updated',
  SCHEDULE_UPDATED_EVENT,
] as const
const HOME_EVENTS_CALENDAR = ['ji:agent-data-updated', 'ji:workout-updated'] as const
const HOME_EVENTS_BRIEF = [
  'ji:agent-data-updated',
  'ji:workout-updated',
  'ji:plans-updated',
  SCHEDULE_UPDATED_EVENT,
] as const
const HOME_EVENTS_NUTRITION = [
  'ji:agent-data-updated',
  'ji:nutrition-updated',
  'ji:weight-updated',
  'ji:workout-updated',
] as const

function useHomeResource<T>(
  key: string,
  path: string,
  options: {
    staleMs: number
    maxAgeMs?: number
    tags: readonly string[]
    events: readonly string[]
  },
) {
  const { staleMs, maxAgeMs, tags, events } = options
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<Resource<T>>()
  const cached = readQuery<T>(path)
  const current =
    result?.path === path ? result : cached ? { path, data: cached.data, loaded: true } : undefined
  useStartupTask(key, !!current?.loaded)
  useErrorNotification(key, current?.error)

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    for (const eventName of events) {
      window.addEventListener(eventName, refresh)
    }
    return () => {
      for (const eventName of events) {
        window.removeEventListener(eventName, refresh)
      }
    }
  }, [events])

  useEffect(() => {
    const existing = readQuery<T>(path)
    if (revision === 0 && existing?.fresh) {
      return
    }
    const controller = new AbortController()
    fetchQuery(path, (signal) => requestJson<T>(path, { signal }), {
      staleMs,
      maxAgeMs,
      tags,
      signal: controller.signal,
      force: revision > 0,
    })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data, loaded: true })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({
            path,
            data: readQuery<T>(path)?.data,
            loaded: true,
            error: describeError(error),
          })
        }
      })
    return () => controller.abort()
  }, [path, revision, staleMs, maxAgeMs, tags])

  return { data: current?.data, loaded: !!current?.loaded, error: current?.error }
}

const PLANS_TAGS = ['training:plans'] as const
const CALENDAR_TAGS = ['training:history', 'progress:training'] as const
const BRIEF_TAGS = ['training:brief'] as const
const NUTRITION_TAGS = ['nutrition', 'nutrition:daily', 'home:nutrition'] as const
const NUTRITION_PROFILE_TAGS = ['nutrition', 'nutrition:profile'] as const
const USER_PROFILE_TAGS = ['account:me', 'account:profile'] as const
const HOME_EVENTS_NUTRITION_PROFILE = [
  'ji:agent-data-updated',
  'ji:nutrition-updated',
  'ji:weight-updated',
] as const
const HOME_EVENTS_USER_PROFILE = ['ji:agent-data-updated', 'ji:weight-updated'] as const

function useOptionalHomeResource<T>(
  path: string,
  options: {
    staleMs: number
    tags: readonly string[]
    events: readonly string[]
  },
) {
  const { staleMs, tags, events } = options
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<Resource<T>>()
  const cached = readQuery<T>(path)
  const current =
    result?.path === path ? result : cached ? { path, data: cached.data, loaded: true } : undefined

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    for (const eventName of events) {
      window.addEventListener(eventName, refresh)
    }
    return () => {
      for (const eventName of events) {
        window.removeEventListener(eventName, refresh)
      }
    }
  }, [events])

  useEffect(() => {
    const existing = readQuery<T>(path)
    if (revision === 0 && existing?.fresh) {
      return
    }
    const controller = new AbortController()
    fetchQuery(path, (signal) => requestJson<T>(path, { signal }), {
      staleMs,
      tags,
      signal: controller.signal,
      force: revision > 0,
    })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data, loaded: true })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({
            path,
            data: readQuery<T>(path)?.data,
            loaded: true,
          })
        }
      })
    return () => controller.abort()
  }, [path, revision, staleMs, tags])

  return { data: current?.data, loaded: !!current?.loaded }
}

export function useHomePlans() {
  return useHomeResource<HomePlan[]>('home:plans', homePlansPath, {
    staleMs: 30_000,
    tags: PLANS_TAGS,
    events: HOME_EVENTS_PLANS,
  })
}

export function useHomeCalendar(month: string) {
  const isCurrent = month === currentMonth()
  return useHomeResource<HomeCalendar>('home:calendar', homeCalendarPath(month), {
    staleMs: isCurrent ? 60_000 : 600_000,
    maxAgeMs: isCurrent ? 300_000 : 1_800_000,
    tags: CALENDAR_TAGS,
    events: HOME_EVENTS_CALENDAR,
  })
}

export function useHomeBrief() {
  return useHomeResource<DailyBrief>('home:brief', dailyBriefPath(), {
    staleMs: 20_000,
    tags: BRIEF_TAGS,
    events: HOME_EVENTS_BRIEF,
  })
}

export function useHomeNutrition() {
  return useHomeResource<Daily>('home:nutrition', nutritionDailyPath(), {
    staleMs: 20_000,
    tags: NUTRITION_TAGS,
    events: HOME_EVENTS_NUTRITION,
  })
}

export function useHomeNutritionProfile() {
  return useOptionalHomeResource<NutritionProfile>(nutritionProfilePath(currentTimeZone()), {
    staleMs: 60_000,
    tags: NUTRITION_PROFILE_TAGS,
    events: HOME_EVENTS_NUTRITION_PROFILE,
  })
}

export function useHomeUserProfile() {
  return useOptionalHomeResource<Profile>('/api/v1/users/me/profile', {
    staleMs: 60_000,
    tags: USER_PROFILE_TAGS,
    events: HOME_EVENTS_USER_PROFILE,
  })
}
