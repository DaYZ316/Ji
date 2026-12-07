import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  deriveHomeTodos,
  readSkippedHomeTodos,
  restoreSkippedHomeTodos,
  skipHomeTodo,
} from '../src/pages/account/homeTodos.ts'

function baseNutritionProfile(overrides = {}) {
  return {
    goal: 'MAINTAIN',
    targetCaloriesKcal: 2200,
    targetProteinG: 150,
    targetCarbsG: 240,
    targetFatG: 70,
    trainingDayBonusEnabled: true,
    version: 0,
    recommendation: {
      caloriesKcal: 2200,
      proteinG: 150,
      carbsG: 240,
      fatG: 70,
    },
    adaptiveTdee: {
      status: 'INSUFFICIENT_DATA',
      confidence: null,
      windowDays: 28,
      loggedMealDays: 2,
      requiredMealDays: 10,
      weightEntries: 2,
      requiredWeightEntries: 4,
      spanDays: 3,
      requiredSpanDays: 10,
      averageIntakeKcal: null,
      trendChangeKg: null,
      weeklyRateKg: null,
      formulaTdeeKcal: 2200,
      estimatedTdeeKcal: null,
      goal: 'MAINTAIN',
      currentBaseTargets: { caloriesKcal: 2200, proteinG: 150, carbsG: 240, fatG: 70 },
      recommendedTargets: null,
      targetDeltaKcal: null,
      calibrationSuggested: false,
      recommendedByGoal: null,
    },
    ...overrides,
  }
}

function baseUserProfile(overrides = {}) {
  return {
    nickname: '阿迹',
    email: null,
    gender: null,
    birthDate: null,
    heightCm: null,
    weightKg: null,
    trainingGoal: null,
    trainingExperience: null,
    trainingLocation: null,
    trainingLimitations: null,
    updatedAt: null,
    avatarUrl: null,
    onboardingStep: 'COMPLETED',
    ...overrides,
  }
}

function baseDailyNutrition(overrides = {}) {
  return {
    date: '2026-12-07',
    timeZone: 'Asia/Shanghai',
    baseTargets: { caloriesKcal: 2200, proteinG: 150, carbsG: 240, fatG: 70 },
    bonus: { level: 'NONE', caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    effectiveTargets: { caloriesKcal: 2200, proteinG: 150, carbsG: 240, fatG: 70 },
    consumed: { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    remaining: { caloriesKcal: 2200, proteinG: 150, carbsG: 240, fatG: 70 },
    meals: [],
    weightEntry: null,
    latestTrendWeightKg: null,
    profileWeightKg: null,
    ...overrides,
  }
}

function baseAiPlan(overrides = {}) {
  return {
    tier: 'FREE',
    aiEnabled: true,
    officialEnabled: true,
    byokEnabled: false,
    usesPoints: true,
    admin: false,
    totalPoints: 500,
    baseRemainingPoints: 500,
    baseTotalPoints: 500,
    dailyRemainingPoints: 0,
    dailyGrantPoints: 5,
    dailyTtlDays: 7,
    nextDailyExpiryAt: null,
    monthlyPoints: null,
    usedPoints: 0,
    periodStart: null,
    periodEnd: null,
    fastAiEnabled: true,
    freeDailyFastLimit: 0,
    freeDailyFastUsed: 0,
    freeDailyResetsAt: '2026-12-08T00:00:00Z',
    fastFixedPoints: 1,
    dailyClaimedToday: false,
    dailyClaimable: true,
    ...overrides,
  }
}

test('deriveHomeTodos surfaces ordered cold-start guidance and daily items without workout start', () => {
  const result = deriveHomeTodos({
    nutritionProfile: baseNutritionProfile({ version: 0 }),
    userProfile: baseUserProfile({ gender: 'MALE' }),
    nutrition: baseDailyNutrition(),
    nutritionLoaded: true,
    plans: [],
    plansLoaded: true,
    brief: undefined,
    briefLoaded: true,
    weeklyReport: null,
    weeklyProgression: null,
    aiPlan: baseAiPlan({ dailyClaimable: true }),
    aiEnabled: true,
  })

  assert.deepEqual(
    result.pending.map((item) => item.id),
    ['nutrition-goal', 'body-profile', 'first-plan', 'daily-checkin', 'daily-meal', 'daily-weight'],
  )
  assert.deepEqual(result.completed, [])
  assert.equal(result.skippedCount, 0)

  const profileItem = result.pending.find((item) => item.id === 'body-profile')
  assert.ok(profileItem && profileItem.id === 'body-profile')
  assert.deepEqual(profileItem.missingFields, ['heightCm', 'weightKg', 'trainingGoal'])
  assert.equal(
    result.pending.some((item) => item.id.includes('workout') || item.id.includes('start')),
    false,
  )
})

test('deriveHomeTodos handles weekly-schedule appearance and disappearance', () => {
  const withoutSchedule = deriveHomeTodos({
    plans: [{ id: 'p1', name: '推力训练', exerciseCount: 5 }],
    plansLoaded: true,
    brief: {
      activeWorkout: null,
      daysSinceLastWorkout: 1,
      lastWorkoutAt: '2026-12-06T10:00:00Z',
      lastWorkoutName: '拉力',
      muscleRecovery: [],
      recommendedPlan: null,
      briefText: '...',
      todaySchedule: null,
    },
    briefLoaded: true,
    nutritionLoaded: true,
    nutrition: undefined,
    aiEnabled: false,
  })
  assert.deepEqual(
    withoutSchedule.pending.map((item) => item.id),
    ['weekly-schedule'],
  )

  const withSchedule = deriveHomeTodos({
    plans: [{ id: 'p1', name: '推力训练', exerciseCount: 5 }],
    plansLoaded: true,
    brief: {
      activeWorkout: null,
      daysSinceLastWorkout: 1,
      lastWorkoutAt: '2026-12-06T10:00:00Z',
      lastWorkoutName: '拉力',
      muscleRecovery: [],
      recommendedPlan: null,
      briefText: '...',
      todaySchedule: {
        scheduleName: '推拉腿',
        todayDayOfWeek: 1,
        dayType: 'TRAINING',
        dayLabel: '推',
        dayNotes: '',
        completedToday: false,
        planMissing: false,
        plannedTrainingDays: 3,
        completedTrainingDays: 0,
        nextTrainingDayOfWeek: 3,
        nextTrainingPlanName: '拉',
      },
    },
    briefLoaded: true,
    nutritionLoaded: true,
    nutrition: undefined,
    aiEnabled: false,
  })
  assert.deepEqual(withSchedule.pending, [])
})

test('deriveHomeTodos suppresses adaptive-tdee while weekly-metabolism is pending and reveals it once dismissed', () => {
  const adaptiveReadyProfile = baseNutritionProfile({
    version: 2,
    adaptiveTdee: {
      ...baseNutritionProfile().adaptiveTdee,
      status: 'READY',
      confidence: 'HIGH',
      estimatedTdeeKcal: 2450,
      recommendedTargets: { caloriesKcal: 2450, proteinG: 160, carbsG: 280, fatG: 75 },
      targetDeltaKcal: 250,
      calibrationSuggested: true,
    },
  })

  const readyWeeklyReport = {
    id: 'wr-1',
    weekStartDate: '2026-12-07',
    timeZone: 'Asia/Shanghai',
    status: 'READY',
    previousTdeeKcal: 2200,
    currentTdeeKcal: 2450,
    formulaTdeeKcal: 2200,
    averageIntakeKcal: 2400,
    trendWeightStartKg: 70.2,
    trendWeightEndKg: 70.1,
    weeklyRateKg: -0.1,
    goal: 'MAINTAIN',
    recommendedTargets: { caloriesKcal: 2450, proteinG: 160, carbsG: 280, fatG: 75 },
    targetDeltaKcal: 250,
    summaryText: 'weekly report',
    appliedAt: null,
    dismissedAt: null,
    version: 1,
    createdAt: '2026-12-07T00:00:00Z',
  }

  const withReport = deriveHomeTodos({
    nutritionProfile: adaptiveReadyProfile,
    nutritionLoaded: false,
    plansLoaded: false,
    briefLoaded: false,
    weeklyReport: readyWeeklyReport,
    aiEnabled: true,
  })
  assert.deepEqual(
    withReport.pending.map((item) => item.id),
    ['weekly-metabolism'],
  )

  const afterDismiss = deriveHomeTodos({
    nutritionProfile: adaptiveReadyProfile,
    nutritionLoaded: false,
    plansLoaded: false,
    briefLoaded: false,
    weeklyReport: { ...readyWeeklyReport, dismissedAt: '2026-12-07T08:00:00Z' },
    aiEnabled: true,
  })
  assert.deepEqual(
    afterDismiss.pending.map((item) => item.id),
    ['adaptive-tdee'],
  )
})

test('deriveHomeTodos retains session-completed one-time items and promotes completed skipped items', () => {
  const result = deriveHomeTodos({
    nutritionProfile: baseNutritionProfile({ version: 1 }),
    nutrition: baseDailyNutrition({
      meals: [{ id: 'm1' }],
      consumed: { caloriesKcal: 620, proteinG: 40, carbsG: 70, fatG: 18 },
      weightEntry: null,
    }),
    nutritionLoaded: true,
    plans: [{ id: 'p1', name: '推力', exerciseCount: 4 }],
    plansLoaded: true,
    briefLoaded: false,
    aiPlan: baseAiPlan({ dailyClaimable: false, dailyClaimedToday: true }),
    aiEnabled: true,
    skippedIds: new Set(['daily-meal', 'daily-weight']),
    sessionCompletedIds: new Set(['nutrition-goal']),
  })

  // daily-weight is skipped while still undone; daily-meal is completed so it moves to completed despite skip
  assert.deepEqual(result.pending, [])
  assert.deepEqual(
    result.completed.map((item) => item.id),
    ['nutrition-goal', 'daily-checkin', 'daily-meal'],
  )
  assert.equal(result.skippedCount, 1)
})

test('skip helpers persist per user and date in localStorage and restore cleanly', () => {
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: (key) => store.delete(key),
    },
  })

  assert.deepEqual(readSkippedHomeTodos('u1', '2026-12-07'), [])
  assert.deepEqual(skipHomeTodo('u1', '2026-12-07', 'daily-weight'), ['daily-weight'])
  assert.deepEqual(skipHomeTodo('u1', '2026-12-07', 'daily-weight'), ['daily-weight'])
  assert.deepEqual(skipHomeTodo('u1', '2026-12-07', 'body-profile'), [
    'daily-weight',
    'body-profile',
  ])
  assert.deepEqual(readSkippedHomeTodos('u1', '2026-12-07'), ['daily-weight', 'body-profile'])
  assert.deepEqual(readSkippedHomeTodos('u1', '2026-12-08'), [])
  assert.deepEqual(restoreSkippedHomeTodos('u1', '2026-12-07'), [])
  assert.deepEqual(readSkippedHomeTodos('u1', '2026-12-07'), [])
})
