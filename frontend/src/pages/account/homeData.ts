import { useEffect, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import type { Daily } from '@/shared/nutrition/api'
import type { WorkoutSummary } from '@/shared/training/currentWorkout'
import { SCHEDULE_UPDATED_EVENT, type TodaySchedule } from '@/shared/training/weeklySchedule'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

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

function useHomeResource<T>(key: string, path: string) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<Resource<T>>()
  const current = result?.path === path ? result : undefined
  useStartupTask(key, !!current?.loaded)
  useErrorNotification(key, current?.error)

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('ji:agent-data-updated', refresh)
    window.addEventListener('ji:workout-updated', refresh)
    window.addEventListener('ji:nutrition-updated', refresh)
    window.addEventListener('ji:weight-updated', refresh)
    window.addEventListener(SCHEDULE_UPDATED_EVENT, refresh)
    return () => {
      window.removeEventListener('ji:agent-data-updated', refresh)
      window.removeEventListener('ji:workout-updated', refresh)
      window.removeEventListener('ji:nutrition-updated', refresh)
      window.removeEventListener('ji:weight-updated', refresh)
      window.removeEventListener(SCHEDULE_UPDATED_EVENT, refresh)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    requestJson<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data, loaded: true })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setResult({ path, loaded: true, error: describeError(error) })
      })
    return () => controller.abort()
  }, [path, revision])

  return { data: current?.data, loaded: !!current?.loaded, error: current?.error }
}

export function useHomePlans() {
  return useHomeResource<HomePlan[]>('home:plans', homePlansPath)
}

export function useHomeCalendar(month: string) {
  return useHomeResource<HomeCalendar>('home:calendar', homeCalendarPath(month))
}

export function useHomeBrief() {
  return useHomeResource<DailyBrief>('home:brief', dailyBriefPath())
}

export function useHomeNutrition() {
  return useHomeResource<Daily>('home:nutrition', nutritionDailyPath())
}
