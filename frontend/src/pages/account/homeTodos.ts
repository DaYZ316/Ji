import type { AiPlan } from '@/shared/account/aiPlan'
import type { Daily, NutritionProfile, WeeklyMetabolismReport } from '@/shared/nutrition/api'
import type { WeeklyProgressionView } from '@/shared/training/weeklySchedule'
import type { Profile } from './api'
import type { DailyBrief, HomePlan } from './homeData'

export type HomeTodoId =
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

export type HomeTodoCategory = 'goal' | 'calibration' | 'training' | 'profile' | 'points' | 'daily'

export type MissingProfileField = 'gender' | 'heightCm' | 'weightKg' | 'trainingGoal'

export type HomeTodoItem =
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

export type HomeTodoDerivationInput = {
  nutritionProfile?: NutritionProfile
  userProfile?: Profile
  nutrition?: Daily
  nutritionLoaded: boolean
  plans?: readonly HomePlan[]
  plansLoaded: boolean
  brief?: DailyBrief
  briefLoaded: boolean
  weeklyReport?: WeeklyMetabolismReport | null
  weeklyProgression?: WeeklyProgressionView | null
  aiPlan?: AiPlan
  aiEnabled: boolean
  skippedIds?: ReadonlySet<HomeTodoId>
  sessionCompletedIds?: ReadonlySet<HomeTodoId>
}

export type HomeTodoGroups = {
  pending: HomeTodoItem[]
  completed: HomeTodoItem[]
  skippedCount: number
}

const VALID_TODO_IDS = new Set<HomeTodoId>([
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

function isTodoId(value: unknown): value is HomeTodoId {
  return typeof value === 'string' && VALID_TODO_IDS.has(value as HomeTodoId)
}

function getMissingProfileFields(profile: Profile): MissingProfileField[] {
  const missing: MissingProfileField[] = []
  if (profile.gender == null) missing.push('gender')
  if (profile.heightCm == null) missing.push('heightCm')
  if (profile.weightKg == null) missing.push('weightKg')
  if (!profile.trainingGoal?.trim()) missing.push('trainingGoal')
  return missing
}

/**
 * Derives the ordered list of recommended guidance, calibration, and daily logging todos
 * from existing real module state. Workout start is intentionally excluded.
 */
export function deriveHomeTodos(input: HomeTodoDerivationInput): HomeTodoGroups {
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
    aiPlan,
    aiEnabled,
    skippedIds,
    sessionCompletedIds,
  } = input

  const candidates: HomeTodoItem[] = []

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

  const pending: HomeTodoItem[] = []
  const completed: HomeTodoItem[] = []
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
  return `ji:home-todo-skipped:${userId || 'anon'}:${todayIso}`
}

export function readSkippedHomeTodos(userId: string | undefined, todayIso: string): HomeTodoId[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(skipStorageKey(userId, todayIso))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isTodoId)
  } catch {
    return []
  }
}

export function skipHomeTodo(
  userId: string | undefined,
  todayIso: string,
  id: HomeTodoId,
): HomeTodoId[] {
  const existing = readSkippedHomeTodos(userId, todayIso)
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

export function restoreSkippedHomeTodos(
  userId: string | undefined,
  todayIso: string,
): HomeTodoId[] {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(skipStorageKey(userId, todayIso))
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return []
}
