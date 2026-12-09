import type { AiPlan } from '@/shared/account/aiPlan'
import type { Daily, NutritionProfile, WeeklyMetabolismReport } from '@/shared/nutrition/api'
import type { TodaySchedule, WeeklyProgressionView } from '@/shared/training/weeklySchedule'
import type { PendingTodayReports } from '@/shared/training/workoutAiReport'

export type WorkoutReportRecommendationId = `workout-report:${string}`

export type PlanRecommendationId =
  | 'nutrition-goal'
  | 'weekly-metabolism'
  | 'weekly-progression'
  | 'adaptive-tdee'
  | 'body-profile'
  | 'first-plan'
  | 'weekly-schedule'
  | 'daily-checkin'
  | 'daily-meal'
  | 'daily-weight'
  | WorkoutReportRecommendationId

export type PlanRecommendationCategory =
  'goal' | 'calibration' | 'training' | 'profile' | 'points' | 'daily'

export type MissingProfileField = 'gender' | 'heightCm' | 'weightKg' | 'trainingGoal'

export type RecommendationUserProfile = {
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null
  heightCm: number | null
  weightKg: number | null
  trainingGoal: string | null
}

export type RecommendationPlanSummary = {
  id: string
  name: string
  exerciseCount: number
}

export type RecommendationDailyBrief = {
  todaySchedule?: TodaySchedule | null
}

export type PlanRecommendationItem =
  | {
      id: 'nutrition-goal'
      category: 'goal'
      done: boolean
      skippable: boolean
      calories: number
      protein: number
      carbs: number
      fat: number
    }
  | {
      id: 'weekly-metabolism'
      category: 'calibration'
      done: boolean
      skippable: boolean
      currentTdee: number
      calories: number
      delta: number
    }
  | {
      id: 'weekly-progression'
      category: 'training'
      done: boolean
      skippable: boolean
      count: number
    }
  | {
      id: 'adaptive-tdee'
      category: 'calibration'
      done: boolean
      skippable: boolean
      estimatedTdee: number
      calories: number
      delta: number
    }
  | {
      id: 'body-profile'
      category: 'profile'
      done: boolean
      skippable: boolean
      missingFields: MissingProfileField[]
    }
  | {
      id: 'first-plan'
      category: 'training'
      done: boolean
      skippable: boolean
      aiEnabled: boolean
    }
  | {
      id: 'weekly-schedule'
      category: 'training'
      done: boolean
      skippable: boolean
    }
  | {
      id: 'daily-checkin'
      category: 'points'
      done: boolean
      skippable: boolean
      points: number
      ttlDays: number
    }
  | {
      id: 'daily-meal'
      category: 'daily'
      done: boolean
      skippable: boolean
      mealCount: number
      calories: number
    }
  | {
      id: 'daily-weight'
      category: 'daily'
      done: boolean
      skippable: boolean
      weightKg: number | null
    }
  | {
      id: WorkoutReportRecommendationId
      category: 'training'
      done: false
      skippable: true
      workoutId: string
      workoutName: string
      completedSets: number
      effectiveSets: number
      endedAt: string | null
    }

export type PlanRecommendationInput = {
  nutritionProfile?: NutritionProfile
  userProfile?: RecommendationUserProfile
  nutrition?: Daily
  nutritionLoaded: boolean
  plans?: readonly RecommendationPlanSummary[]
  plansLoaded: boolean
  brief?: RecommendationDailyBrief
  briefLoaded: boolean
  weeklyReport?: WeeklyMetabolismReport | null
  weeklyProgression?: WeeklyProgressionView | null
  pendingTodayReports?: PendingTodayReports
  aiPlan?: AiPlan
  aiEnabled: boolean
  skippedIds?: ReadonlySet<PlanRecommendationId>
  sessionCompletedIds?: ReadonlySet<PlanRecommendationId>
}

export type PlanRecommendationGroups = {
  pending: PlanRecommendationItem[]
  completed: PlanRecommendationItem[]
  skippedCount: number
}

const VALID_IDS = new Set<PlanRecommendationId>([
  'nutrition-goal',
  'weekly-metabolism',
  'weekly-progression',
  'adaptive-tdee',
  'body-profile',
  'first-plan',
  'weekly-schedule',
  'daily-checkin',
  'daily-meal',
  'daily-weight',
])

const WORKOUT_REPORT_ID_RE = /^workout-report:[0-9a-zA-Z-]+$/

function isRecommendationId(value: unknown): value is PlanRecommendationId {
  return (
    typeof value === 'string' &&
    (VALID_IDS.has(value as PlanRecommendationId) || WORKOUT_REPORT_ID_RE.test(value))
  )
}

function getMissingProfileFields(profile: RecommendationUserProfile): MissingProfileField[] {
  const missing: MissingProfileField[] = []
  if (profile.gender == null) missing.push('gender')
  if (profile.heightCm == null) missing.push('heightCm')
  if (profile.weightKg == null) missing.push('weightKg')
  if (!profile.trainingGoal?.trim()) missing.push('trainingGoal')
  return missing
}

/**
 * Derives ordered guidance, calibration, and daily logging recommendations from
 * existing module state. One-click workout start is intentionally excluded.
 */
export function derivePlanRecommendations(
  input: PlanRecommendationInput,
): PlanRecommendationGroups {
  const {
    nutritionProfile,
    userProfile,
    nutrition,
    nutritionLoaded,
    plans,
    plansLoaded,
    brief,
    briefLoaded,
    weeklyReport,
    weeklyProgression,
    pendingTodayReports,
    aiPlan,
    aiEnabled,
    skippedIds,
    sessionCompletedIds,
  } = input

  const candidates: PlanRecommendationItem[] = []

  if (nutritionProfile) {
    if (nutritionProfile.version === 0) {
      candidates.push({
        id: 'nutrition-goal',
        category: 'goal',
        done: false,
        skippable: true,
        calories: nutritionProfile.recommendation.caloriesKcal,
        protein: nutritionProfile.recommendation.proteinG,
        carbs: nutritionProfile.recommendation.carbsG,
        fat: nutritionProfile.recommendation.fatG,
      })
    } else if (sessionCompletedIds?.has('nutrition-goal')) {
      candidates.push({
        id: 'nutrition-goal',
        category: 'goal',
        done: true,
        skippable: true,
        calories: nutritionProfile.targetCaloriesKcal,
        protein: nutritionProfile.targetProteinG,
        carbs: nutritionProfile.targetCarbsG,
        fat: nutritionProfile.targetFatG,
      })
    }
  }

  const weeklyMetabolismPending = Boolean(
    weeklyReport &&
    weeklyReport.status === 'READY' &&
    !weeklyReport.appliedAt &&
    !weeklyReport.dismissedAt &&
    weeklyReport.recommendedTargets != null &&
    weeklyReport.currentTdeeKcal != null,
  )

  if (
    weeklyReport &&
    weeklyReport.status === 'READY' &&
    !weeklyReport.dismissedAt &&
    weeklyReport.recommendedTargets != null &&
    weeklyReport.currentTdeeKcal != null
  ) {
    if (!weeklyReport.appliedAt) {
      candidates.push({
        id: 'weekly-metabolism',
        category: 'calibration',
        done: false,
        skippable: false,
        currentTdee: Math.round(weeklyReport.currentTdeeKcal),
        calories: weeklyReport.recommendedTargets.caloriesKcal,
        delta: Math.round(weeklyReport.targetDeltaKcal ?? 0),
      })
    } else if (sessionCompletedIds?.has('weekly-metabolism')) {
      candidates.push({
        id: 'weekly-metabolism',
        category: 'calibration',
        done: true,
        skippable: false,
        currentTdee: Math.round(weeklyReport.currentTdeeKcal),
        calories: weeklyReport.recommendedTargets.caloriesKcal,
        delta: Math.round(weeklyReport.targetDeltaKcal ?? 0),
      })
    }
  }

  if (weeklyProgression && weeklyProgression.items.length > 0) {
    if (weeklyProgression.status === 'PENDING') {
      candidates.push({
        id: 'weekly-progression',
        category: 'training',
        done: false,
        skippable: false,
        count: weeklyProgression.items.length,
      })
    } else if (
      weeklyProgression.status === 'APPLIED' &&
      sessionCompletedIds?.has('weekly-progression')
    ) {
      candidates.push({
        id: 'weekly-progression',
        category: 'training',
        done: true,
        skippable: false,
        count: weeklyProgression.items.length,
      })
    }
  }

  if (nutritionProfile && !weeklyMetabolismPending) {
    const adaptive = nutritionProfile.adaptiveTdee
    if (
      adaptive.status === 'READY' &&
      adaptive.calibrationSuggested &&
      adaptive.recommendedTargets != null &&
      adaptive.estimatedTdeeKcal != null
    ) {
      candidates.push({
        id: 'adaptive-tdee',
        category: 'calibration',
        done: false,
        skippable: true,
        estimatedTdee: Math.round(adaptive.estimatedTdeeKcal),
        calories: adaptive.recommendedTargets.caloriesKcal,
        delta: Math.round(adaptive.targetDeltaKcal ?? 0),
      })
    } else if (!adaptive.calibrationSuggested && sessionCompletedIds?.has('adaptive-tdee')) {
      candidates.push({
        id: 'adaptive-tdee',
        category: 'calibration',
        done: true,
        skippable: true,
        estimatedTdee: Math.round(adaptive.estimatedTdeeKcal ?? adaptive.formulaTdeeKcal),
        calories: nutritionProfile.targetCaloriesKcal,
        delta: Math.round(adaptive.targetDeltaKcal ?? 0),
      })
    }
  }

  if (userProfile) {
    const missingFields = getMissingProfileFields(userProfile)
    if (missingFields.length > 0) {
      candidates.push({
        id: 'body-profile',
        category: 'profile',
        done: false,
        skippable: true,
        missingFields,
      })
    } else if (sessionCompletedIds?.has('body-profile')) {
      candidates.push({
        id: 'body-profile',
        category: 'profile',
        done: true,
        skippable: true,
        missingFields: [],
      })
    }
  }

  if (plansLoaded && plans) {
    if (plans.length === 0) {
      candidates.push({
        id: 'first-plan',
        category: 'training',
        done: false,
        skippable: true,
        aiEnabled,
      })
    } else if (sessionCompletedIds?.has('first-plan')) {
      candidates.push({
        id: 'first-plan',
        category: 'training',
        done: true,
        skippable: true,
        aiEnabled,
      })
    }
  }

  if (plansLoaded && plans && plans.length > 0 && briefLoaded && brief) {
    if (!brief.todaySchedule) {
      candidates.push({
        id: 'weekly-schedule',
        category: 'training',
        done: false,
        skippable: true,
      })
    } else if (sessionCompletedIds?.has('weekly-schedule')) {
      candidates.push({
        id: 'weekly-schedule',
        category: 'training',
        done: true,
        skippable: true,
      })
    }
  }

  if (aiEnabled && pendingTodayReports && pendingTodayReports.pending.length > 0) {
    for (const workout of pendingTodayReports.pending) {
      candidates.push({
        id: `workout-report:${workout.workoutId}`,
        category: 'training',
        done: false,
        skippable: true,
        workoutId: workout.workoutId,
        workoutName: workout.name,
        completedSets: workout.completedSets,
        effectiveSets: workout.effectiveSets,
        endedAt: workout.endedAt,
      })
    }
  }

  if (aiPlan && aiPlan.usesPoints && !aiPlan.admin && aiPlan.dailyGrantPoints > 0) {
    candidates.push({
      id: 'daily-checkin',
      category: 'points',
      done: !aiPlan.dailyClaimable,
      skippable: false,
      points: aiPlan.dailyGrantPoints,
      ttlDays: aiPlan.dailyTtlDays,
    })
  }

  if (nutritionLoaded && nutrition) {
    candidates.push({
      id: 'daily-meal',
      category: 'daily',
      done: nutrition.meals.length > 0,
      skippable: true,
      mealCount: nutrition.meals.length,
      calories: Math.round(nutrition.consumed.caloriesKcal),
    })

    candidates.push({
      id: 'daily-weight',
      category: 'daily',
      done: nutrition.weightEntry?.weightKg != null,
      skippable: true,
      weightKg: nutrition.weightEntry?.weightKg ?? null,
    })
  }

  const pending: PlanRecommendationItem[] = []
  const completed: PlanRecommendationItem[] = []
  let skippedCount = 0

  for (const item of candidates) {
    if (item.done) {
      completed.push(item)
    } else if (item.skippable && skippedIds?.has(item.id)) {
      skippedCount += 1
    } else {
      pending.push(item)
    }
  }

  return { pending, completed, skippedCount }
}

function skipStorageKey(userId: string | undefined, todayIso: string): string {
  return `ji:plan-rec-skipped:${userId || 'anon'}:${todayIso}`
}

export function readSkippedRecommendations(
  userId: string | undefined,
  todayIso: string,
): PlanRecommendationId[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(skipStorageKey(userId, todayIso))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isRecommendationId)
  } catch {
    return []
  }
}

export function skipRecommendation(
  userId: string | undefined,
  todayIso: string,
  id: PlanRecommendationId,
): PlanRecommendationId[] {
  const existing = readSkippedRecommendations(userId, todayIso)
  const next = existing.includes(id) ? existing : [...existing, id]
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(skipStorageKey(userId, todayIso), JSON.stringify(next))
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return next
}

export function restoreSkippedRecommendations(
  userId: string | undefined,
  todayIso: string,
): PlanRecommendationId[] {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(skipStorageKey(userId, todayIso))
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return []
}
