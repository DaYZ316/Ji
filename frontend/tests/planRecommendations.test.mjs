import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import commonZh from '../src/shared/i18n/locales/zh-CN.ts'
import {
  derivePlanRecommendations,
  readSkippedRecommendations,
  restoreSkippedRecommendations,
  skipRecommendation,
} from '../src/shared/recommendations/deriveRecommendations.ts'

let currentUserState = {
  user: {
    id: 'u1',
    username: 'Athlete',
    nickname: '阿迹',
    role: 'USER',
    onboardingStep: 'COMPLETED',
  },
}
let currentRecData = {
  timeZone: 'Asia/Shanghai',
  today: '2026-12-07',
  nutritionProfile: undefined,
  userProfile: undefined,
  dailyNutrition: undefined,
  dailyLoaded: true,
  plans: [],
  plansLoaded: true,
  brief: undefined,
  briefLoaded: true,
  weeklyReport: null,
  weeklyProgression: null,
  loading: false,
  setWeeklyReport() {},
  setWeeklyProgression() {},
}
let currentJioState = { open: false, aiEnabled: true, plan: undefined, setTitleHost() {} }

globalThis.BroadcastChannel = undefined
if (!globalThis.window) {
  globalThis.window = new EventTarget()
}

registerHooks({
  load(url, context, nextLoad) {
    const pathname = new URL(url).pathname
    if (pathname.endsWith('/shared/ui/tooltip/Tooltip.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const Tooltip = ({ children }) => children',
      }
    }
    if (pathname.endsWith('/shared/layout/LanguageButton.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const LanguageButton = () => null',
      }
    }
    if (pathname.endsWith('/shared/layout/ThemeButton.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const ThemeButton = () => null',
      }
    }
    if (pathname.endsWith('/shared/jio/JioLauncher.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const JioLauncher = () => null',
      }
    }
    if (pathname.endsWith('/shared/jio/JioNotifications.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const JioNotifications = () => "<jio-notifications-marker />"',
      }
    }
    if (pathname.endsWith('.module.css')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    }
    return nextLoad(url, context)
  },
})

mock.module('react-i18next', {
  exports: {
    useTranslation: () => ({
      t: (selector, options) => {
        const message = selector(commonZh)
        return typeof message === 'string' && options
          ? message.replace(/{{\s*(\w+)\s*}}/g, (match, key) => options[key] ?? match)
          : message
      },
    }),
  },
})

mock.module('../src/shared/i18n/i18n.ts', {
  exports: {
    getLocale: () => 'zh-CN',
    i18n: { t: (select) => select(commonZh) },
  },
})
mock.module('../src/shared/auth/useAuth.ts', {
  exports: { useAuth: () => ({ status: 'ready' }) },
})
mock.module('../src/shared/auth/currentUser.ts', {
  exports: { useCurrentUser: () => currentUserState },
})
mock.module('../src/shared/jio/context.ts', {
  exports: { useJio: () => currentJioState },
})
mock.module('../src/shared/lib/preferences.ts', {
  exports: { usePreferences: () => ({ theme: 'light' }) },
})
mock.module('../src/shared/ui/startup/useStartupTask.ts', {
  exports: { useStartupTask() {} },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  exports: { useErrorNotification() {} },
})
mock.module('../src/shared/ui/toast/toastContext.ts', {
  exports: { useToast: () => ({ dismiss() {}, show() {}, showError() {} }) },
})
mock.module('../src/shared/recommendations/recommendationsData.ts', {
  exports: { usePlanRecommendationsData: () => currentRecData },
})

const { PlanRecommendations } =
  await import('../src/shared/recommendations/PlanRecommendations.tsx')
const { PublicHeader } = await import('../src/shared/layout/PublicHeader.tsx')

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
    gender: null,
    heightCm: null,
    weightKg: null,
    trainingGoal: null,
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

test('derivePlanRecommendations surfaces ordered cold-start guidance and daily items without workout start', () => {
  const result = derivePlanRecommendations({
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

test('derivePlanRecommendations handles weekly-schedule appearance and disappearance', () => {
  const withoutSchedule = derivePlanRecommendations({
    plans: [{ id: 'p1', name: '推力训练', exerciseCount: 5 }],
    plansLoaded: true,
    brief: { todaySchedule: null },
    briefLoaded: true,
    nutritionLoaded: true,
    nutrition: undefined,
    aiEnabled: false,
  })
  assert.deepEqual(
    withoutSchedule.pending.map((item) => item.id),
    ['weekly-schedule'],
  )

  const withSchedule = derivePlanRecommendations({
    plans: [{ id: 'p1', name: '推力训练', exerciseCount: 5 }],
    plansLoaded: true,
    brief: {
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

test('derivePlanRecommendations suppresses adaptive-tdee while weekly-metabolism is pending', () => {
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

  const withReport = derivePlanRecommendations({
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

  const afterDismiss = derivePlanRecommendations({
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

test('derivePlanRecommendations retains session-completed items and promotes completed skipped items', () => {
  const result = derivePlanRecommendations({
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

  assert.deepEqual(readSkippedRecommendations('u1', '2026-12-07'), [])
  assert.deepEqual(skipRecommendation('u1', '2026-12-07', 'daily-weight'), ['daily-weight'])
  assert.deepEqual(skipRecommendation('u1', '2026-12-07', 'daily-weight'), ['daily-weight'])
  assert.deepEqual(skipRecommendation('u1', '2026-12-07', 'body-profile'), [
    'daily-weight',
    'body-profile',
  ])
  assert.deepEqual(readSkippedRecommendations('u1', '2026-12-07'), ['daily-weight', 'body-profile'])
  assert.deepEqual(readSkippedRecommendations('u1', '2026-12-08'), [])
  assert.deepEqual(restoreSkippedRecommendations('u1', '2026-12-07'), [])
  assert.deepEqual(readSkippedRecommendations('u1', '2026-12-07'), [])
})

test('derivePlanRecommendations includes today pending workout reports when AI is enabled and respects skip', () => {
  const pendingTodayReports = {
    date: '2026-12-07',
    generatedCount: 1,
    pending: [
      {
        workoutId: 'w-111',
        name: '背部强化训练',
        status: 'COMPLETED',
        startedAt: '2026-12-07T08:00:00Z',
        endedAt: '2026-12-07T09:00:00Z',
        completedSets: 13,
        effectiveSets: 10,
      },
      {
        workoutId: 'w-222',
        name: '肩臂补充',
        status: 'ENDED_EARLY',
        startedAt: '2026-12-07T10:00:00Z',
        endedAt: '2026-12-07T10:20:00Z',
        completedSets: 4,
        effectiveSets: 4,
      },
    ],
  }

  const withAi = derivePlanRecommendations({
    nutritionLoaded: false,
    plansLoaded: false,
    briefLoaded: false,
    pendingTodayReports,
    aiEnabled: true,
    skippedIds: new Set(['workout-report:w-222']),
  })
  assert.deepEqual(
    withAi.pending.map((item) => item.id),
    ['workout-report:w-111'],
  )
  assert.equal(withAi.skippedCount, 1)

  const withoutAi = derivePlanRecommendations({
    nutritionLoaded: false,
    plansLoaded: false,
    briefLoaded: false,
    pendingTodayReports,
    aiEnabled: false,
  })
  assert.deepEqual(withoutAi.pending, [])
})

test('PlanRecommendations renders header trigger to the right of notifications with pending badge', () => {
  currentUserState = {
    user: {
      id: 'u1',
      username: 'Athlete',
      nickname: '阿迹',
      role: 'USER',
      onboardingStep: 'COMPLETED',
    },
  }
  currentRecData = {
    ...currentRecData,
    nutritionProfile: baseNutritionProfile({ version: 0 }),
    plans: [],
  }

  assert.equal(commonZh.recommendations.progressLabel, '进度')
  assert.equal(commonZh.recommendations.skipToday, '暂时忽略')

  const triggerHtml = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(PlanRecommendations)),
  )
  assert.match(triggerHtml, /aria-label="计划推荐，2 项待处理"/)
  assert.match(triggerHtml, /data-pending="true"/)
  assert.match(triggerHtml, />2<\/span>/)

  const headerHtml = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(PublicHeader, { account: true }),
    ),
  )
  const notificationsPos = headerHtml.indexOf('&lt;jio-notifications-marker /&gt;')
  const planTriggerPos = headerHtml.indexOf('aria-label="计划推荐，2 项待处理"')
  const avatarPos = headerHtml.indexOf('accountAvatar')
  assert.ok(notificationsPos >= 0)
  assert.ok(planTriggerPos > notificationsPos)
  assert.ok(avatarPos > planTriggerPos)

  currentUserState = { user: undefined }
  const anonHtml = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(PlanRecommendations)),
  )
  assert.equal(anonHtml, '')
})
