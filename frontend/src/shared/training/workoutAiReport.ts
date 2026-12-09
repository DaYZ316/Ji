import { requestJson } from '@/shared/api/client'
import { invalidateTags } from '@/shared/api/queryCache'
import type { WorkoutStatus } from './currentWorkout'

export const WORKOUT_REPORT_UPDATED_EVENT = 'ji:workout-report-updated'

export type WorkoutAiReportStatus = 'NONE' | 'GENERATING' | 'READY'

export type WorkoutAiNutritionOption = {
  title: string
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
  note: string
}

export type WorkoutAiNutritionAdvice = {
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
  timingTip: string
  options: WorkoutAiNutritionOption[]
}

export type WorkoutAiRecoveryAdvice = {
  restWindow: string
  tips: string[]
}

export type WorkoutAiReport = {
  workoutId: string
  headline: string
  overallReview: string
  highlights: string[]
  improvements: string[]
  nutrition: WorkoutAiNutritionAdvice
  recovery: WorkoutAiRecoveryAdvice
  generatedAt: string
}

export type WorkoutAiReportState = {
  status: WorkoutAiReportStatus
  report: WorkoutAiReport | null
}

export type PendingWorkoutReportItem = {
  workoutId: string
  name: string
  status: WorkoutStatus
  startedAt: string
  endedAt: string | null
  completedSets: number
  effectiveSets: number
}

export type PendingTodayReports = {
  date: string
  pending: PendingWorkoutReportItem[]
  generatedCount: number
}

export function pendingTodayReportsPath(
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
) {
  return '/api/v1/ai/workout-reports/pending-today?' + new URLSearchParams({ timeZone }).toString()
}

export function fetchWorkoutAiReportState(workoutId: string, signal?: AbortSignal) {
  return requestJson<WorkoutAiReportState>(
    '/api/v1/ai/workout-reports/' + encodeURIComponent(workoutId),
    { signal },
  )
}

export function startWorkoutAiReport(
  workoutId: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  signal?: AbortSignal,
) {
  return requestJson<WorkoutAiReportState>(
    '/api/v1/ai/workout-reports/' + encodeURIComponent(workoutId),
    {
      method: 'POST',
      body: JSON.stringify({ timeZone }),
      signal,
      timeoutMs: 15000,
    },
  )
}

export function announceWorkoutReportUpdated() {
  invalidateTags(['ai:workout-reports', 'training:history'])
  window.dispatchEvent(new CustomEvent(WORKOUT_REPORT_UPDATED_EVENT))
}
