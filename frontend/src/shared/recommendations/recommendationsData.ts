import { useEffect, useState } from 'react'
import { requestJson } from '@/shared/api/client'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import {
  currentTimeZone,
  dailyPath,
  fetchLatestWeeklyReport,
  localDateString,
  profilePath,
  readCachedLatestWeeklyReport,
  type Daily,
  type NutritionProfile,
  type WeeklyMetabolismReport,
} from '@/shared/nutrition/api'
import {
  fetchLatestProgression,
  SCHEDULE_UPDATED_EVENT,
  type WeeklyProgressionView,
} from '@/shared/training/weeklySchedule'
import {
  pendingTodayReportsPath,
  WORKOUT_REPORT_UPDATED_EVENT,
  type PendingTodayReports,
} from '@/shared/training/workoutAiReport'
import type {
  RecommendationDailyBrief,
  RecommendationPlanSummary,
  RecommendationUserProfile,
} from './deriveRecommendations'

const USER_PROFILE_PATH = '/api/v1/users/me/profile'
const PLANS_PATH = '/api/v1/training-plans'

const NUTRITION_PROFILE_TAGS = ['nutrition', 'nutrition:profile'] as const
const USER_PROFILE_TAGS = ['account:me', 'account:profile'] as const
const NUTRITION_DAILY_TAGS = ['nutrition', 'nutrition:daily', 'home:nutrition'] as const
const PLANS_TAGS = ['training:plans'] as const
const BRIEF_TAGS = ['training:brief'] as const
const WORKOUT_REPORTS_TAGS = ['ai:workout-reports', 'training:history'] as const

const REFRESH_EVENTS = [
  'ji:agent-data-updated',
  'ji:nutrition-updated',
  'ji:weight-updated',
  'ji:plans-updated',
  'ji:workout-updated',
  WORKOUT_REPORT_UPDATED_EVENT,
  SCHEDULE_UPDATED_EVENT,
] as const

type ResourceState<T> = {
  path: string
  data?: T
  loaded: boolean
}

function useSharedOptionalQuery<T>(
  enabled: boolean,
  open: boolean,
  path: string,
  options: {
    staleMs: number
    maxAgeMs?: number
    tags: readonly string[]
    revision: number
  },
) {
  const { staleMs, maxAgeMs, tags, revision } = options
  const [result, setResult] = useState<ResourceState<T>>()
  const cached = enabled ? readQuery<T>(path) : undefined
  const current = !enabled
    ? undefined
    : result?.path === path
      ? result
      : cached
        ? { path, data: cached.data, loaded: true }
        : undefined

  useEffect(() => {
    if (!enabled) return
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
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({
            path,
            data: previous?.path === path ? previous.data : readQuery<T>(path)?.data,
            loaded: true,
          }))
        }
      })
    return () => controller.abort()
  }, [enabled, open, path, revision, staleMs, maxAgeMs, tags])

  return { data: current?.data, loaded: Boolean(current?.loaded) }
}

export function usePlanRecommendationsData(enabled: boolean, open: boolean) {
  const timeZone = currentTimeZone()
  const today = localDateString()
  const [revision, setRevision] = useState(0)
  const [weeklyReport, setWeeklyReport] = useState<WeeklyMetabolismReport | null>(
    () => readCachedLatestWeeklyReport(timeZone) ?? null,
  )
  const [weeklyProgression, setWeeklyProgression] = useState<WeeklyProgressionView | null>(null)

  useEffect(() => {
    if (!enabled) return
    const refresh = () => setRevision((value) => value + 1)
    for (const eventName of REFRESH_EVENTS) {
      window.addEventListener(eventName, refresh)
    }
    return () => {
      for (const eventName of REFRESH_EVENTS) {
        window.removeEventListener(eventName, refresh)
      }
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    fetchLatestWeeklyReport(timeZone, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setWeeklyReport(value)
      })
      .catch(() => undefined)
    fetchLatestProgression(timeZone, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setWeeklyProgression(value)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [enabled, open, revision, timeZone])

  const nutritionProfile = useSharedOptionalQuery<NutritionProfile>(
    enabled,
    open,
    profilePath(timeZone),
    {
      staleMs: 60_000,
      tags: NUTRITION_PROFILE_TAGS,
      revision,
    },
  )

  const userProfile = useSharedOptionalQuery<RecommendationUserProfile>(
    enabled,
    open,
    USER_PROFILE_PATH,
    {
      staleMs: 60_000,
      tags: USER_PROFILE_TAGS,
      revision,
    },
  )

  const dailyNutrition = useSharedOptionalQuery<Daily>(enabled, open, dailyPath(today, timeZone), {
    staleMs: 20_000,
    maxAgeMs: 300_000,
    tags: NUTRITION_DAILY_TAGS,
    revision,
  })

  const plans = useSharedOptionalQuery<RecommendationPlanSummary[]>(enabled, open, PLANS_PATH, {
    staleMs: 30_000,
    tags: PLANS_TAGS,
    revision,
  })

  const brief = useSharedOptionalQuery<RecommendationDailyBrief>(
    enabled,
    open,
    '/api/v1/workouts/daily-brief?' + new URLSearchParams({ timeZone }).toString(),
    {
      staleMs: 20_000,
      tags: BRIEF_TAGS,
      revision,
    },
  )

  const pendingTodayReports = useSharedOptionalQuery<PendingTodayReports>(
    enabled,
    open,
    pendingTodayReportsPath(timeZone),
    {
      staleMs: 20_000,
      tags: WORKOUT_REPORTS_TAGS,
      revision,
    },
  )

  const loading =
    enabled && !nutritionProfile.loaded && !dailyNutrition.loaded && !plans.loaded && !brief.loaded

  return {
    timeZone,
    today,
    nutritionProfile: nutritionProfile.data,
    userProfile: userProfile.data,
    dailyNutrition: dailyNutrition.data,
    dailyLoaded: dailyNutrition.loaded,
    plans: plans.data,
    plansLoaded: plans.loaded,
    brief: brief.data,
    briefLoaded: brief.loaded,
    weeklyReport,
    weeklyProgression,
    pendingTodayReports: pendingTodayReports.data,
    loading,
    setWeeklyReport,
    setWeeklyProgression,
  }
}
