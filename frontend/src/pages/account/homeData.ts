import { useEffect, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

export type HomePlan = { id: string; name: string; exerciseCount: number }
export type HomeCalendarDay = { date: string; recordCount: number; completedSets: number }
export type HomeCalendar = { month: string; days: HomeCalendarDay[] }

type Resource<T> = {
  path: string
  data?: T
  loaded: boolean
  error?: ErrorDescription
}

export const homePlansPath = '/api/v1/training-plans'

export function currentMonth(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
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
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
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
    return () => {
      window.removeEventListener('ji:agent-data-updated', refresh)
      window.removeEventListener('ji:workout-updated', refresh)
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

  return { data: current?.data, loaded: !!current?.loaded }
}

export function useHomePlans() {
  return useHomeResource<HomePlan[]>('home:plans', homePlansPath)
}

export function useHomeCalendar(month: string) {
  return useHomeResource<HomeCalendar>('home:calendar', homeCalendarPath(month))
}
