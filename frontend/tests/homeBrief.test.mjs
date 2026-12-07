import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as reactRouter from 'react-router'
import { ApiError, RequestFailure, describeError } from '../src/shared/api/errors.ts'
import accountZh from '../src/pages/account/locales/zh-CN.ts'
import accountEn from '../src/pages/account/locales/en.ts'
import commonZh from '../src/shared/i18n/locales/zh-CN.ts'
import exercisesZh from '../src/pages/exercises/locales/zh-CN.ts'
import exercisesEn from '../src/pages/exercises/locales/en.ts'
import trainingZh from '../src/pages/training/locales/zh-CN.ts'
import trainingEn from '../src/pages/training/locales/en.ts'

const requests = []
let responder = async () => ({})
const navigated = []
let currentWorkoutState = { loaded: true, data: undefined, refresh() {}, update() {} }
let jioState = { open: false, aiEnabled: true, setTitleHost() {} }
let currentBriefState = { loaded: true, data: undefined }
let currentPlansState = { loaded: true, data: [] }
let currentNutritionState = { loaded: true, data: undefined }
let currentNutritionProfileState = { loaded: true, data: undefined }
let currentUserProfileState = { loaded: true, data: undefined }
let currentCalendarState = { loaded: true, data: undefined }
let currentLocale = 'zh-CN'
const calendarData = {
  month: '2026-11',
  days: [
    { date: '2026-11-03', recordCount: 1, completedSets: 5 },
    { date: '2026-11-18', recordCount: 2, completedSets: 12 },
  ],
}

globalThis.BroadcastChannel = undefined
if (!globalThis.window) {
  globalThis.window = new EventTarget()
}

registerHooks({
  load(url, context, nextLoad) {
    const pathname = new URL(url).pathname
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
        source: 'export const JioNotifications = () => null',
      }
    }
    if (pathname.endsWith('/shared/ui/tooltip/Tooltip.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const Tooltip = ({ children }) => children',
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

mock.module('../src/shared/api/client.ts', {
  exports: {
    ApiError,
    describeError,
    async logout() {},
    requestJson(path, options = {}) {
      requests.push({ path, options })
      return responder(path, options)
    },
  },
})

mock.module('react-i18next', {
  exports: {
    useTranslation: (namespace) => ({
      t: (selector, options) => {
        const resources =
          currentLocale === 'en'
            ? {
                account: accountEn,
                common: commonZh,
                exercises: exercisesEn,
                training: trainingEn,
              }
            : {
                account: accountZh,
                common: commonZh,
                exercises: exercisesZh,
                training: trainingZh,
              }
        let message = selector(resources[namespace])
        if (typeof message !== 'string' && options && typeof options.count === 'number') {
          message = selector(resources[namespace])
        }
        return typeof message === 'string' && options
          ? message.replace(/{{\s*(\w+)\s*}}/g, (match, key) => options[key] ?? match)
          : message
      },
    }),
  },
})

mock.module('react-router', {
  exports: {
    ...reactRouter,
    useNavigate: () => (to) => navigated.push(to),
  },
})

mock.module('../src/shared/auth/useAuth.ts', {
  exports: { useAuth: () => ({ status: 'ready' }) },
})
mock.module('../src/shared/auth/currentUser.ts', {
  exports: {
    useCurrentUser: () => ({
      user: { id: 'u1', username: 'Athlete', nickname: '阿迹', role: 'USER' },
    }),
  },
})
mock.module('../src/shared/jio/context.ts', {
  exports: { useJio: () => jioState },
})
mock.module('../src/shared/training/currentWorkout.ts', {
  exports: {
    useCurrentWorkout: () => currentWorkoutState,
    workoutRoute: (id) => '/training/workouts/' + encodeURIComponent(id),
  },
})
mock.module('../src/shared/lib/preferences.ts', {
  exports: { usePreferences: () => ({ theme: 'light' }) },
})
mock.module('../src/shared/i18n/i18n.ts', {
  exports: {
    getLocale: () => currentLocale,
    i18n: { t: (select) => select(commonZh) },
  },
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

const homeDataReal = await import('../src/pages/account/homeData.ts')
const exercisesApi = await import('../src/shared/exercises/api.ts')
const { E1rmTrendChart } = await import('../src/shared/training/E1rmTrendChart.tsx')

const sampleBrief = {
  activeWorkout: null,
  daysSinceLastWorkout: 3,
  lastWorkoutAt: '2026-11-18T10:00:00Z',
  lastWorkoutName: '拉力训练',
  muscleRecovery: [
    { muscle: 'BACK', setsLast7Days: 10, hoursSinceLastTrained: 18, status: 'FATIGUED' },
    { muscle: 'BICEPS', setsLast7Days: 6, hoursSinceLastTrained: 48, status: 'RECOVERING' },
    { muscle: 'CHEST', setsLast7Days: 8, hoursSinceLastTrained: 96, status: 'FRESH' },
    { muscle: 'SHOULDERS', setsLast7Days: 0, hoursSinceLastTrained: null, status: 'FRESH' },
    { muscle: 'CALVES', setsLast7Days: 0, hoursSinceLastTrained: null, status: 'FRESH' },
  ],
  recommendedPlan: {
    id: 'plan-push-1',
    name: '推力训练',
    version: 4,
    exerciseCount: 5,
    targetMuscles: ['CHEST', 'SHOULDERS'],
    reasonCode: 'NEXT_ROTATION',
  },
  briefText: '距离上次训练已过 3 天，胸部、肩部已充分恢复，推荐今天开练《推力训练》',
}

test('fetchDailyBrief requests daily-brief with timezone and signal through shared client', async () => {
  requests.length = 0
  const controller = new AbortController()
  responder = async () => sampleBrief

  const result = await homeDataReal.fetchDailyBrief('Asia/Shanghai', controller.signal)
  assert.deepEqual(result, sampleBrief)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].path, '/api/v1/workouts/daily-brief?timeZone=Asia%2FShanghai')
  assert.equal(requests[0].options.signal, controller.signal)
})

test('startPlanWorkout posts planId and planVersion and surfaces errors cleanly', async () => {
  requests.length = 0
  const controller = new AbortController()
  responder = async () => ({ id: 'workout-99', name: '推力训练', status: 'IN_PROGRESS' })

  const started = await homeDataReal.startPlanWorkout('plan-push-1', 4, {
    operationId: '00000000-0000-4000-8000-000000000001',
    occurredAt: '2026-11-21T14:00:00.000Z',
    signal: controller.signal,
  })
  assert.equal(started.id, 'workout-99')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].path, '/api/v1/workouts')
  assert.equal(requests[0].options.method, 'POST')
  assert.equal(requests[0].options.signal, controller.signal)
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    operationId: '00000000-0000-4000-8000-000000000001',
    occurredAt: '2026-11-21T14:00:00.000Z',
    planId: 'plan-push-1',
    planVersion: 4,
  })

  responder = async () => {
    throw new ApiError(409, { code: 'TRAINING_CONFLICT', detail: '已有进行中的训练' }, 'zh-CN')
  }
  await assert.rejects(
    () => homeDataReal.startPlanWorkout('plan-push-1', 4),
    (error) =>
      error instanceof ApiError && error.status === 409 && error.code === 'TRAINING_CONFLICT',
  )

  responder = async () => {
    throw new RequestFailure('network', true)
  }
  await assert.rejects(
    () => homeDataReal.startPlanWorkout('plan-push-1', 4),
    (error) => error instanceof RequestFailure && error.kind === 'network',
  )
})

test('selectVisibleMuscleRecovery prioritizes fatigued, recovering, target and trained muscles', () => {
  const visible = homeDataReal.selectVisibleMuscleRecovery(
    sampleBrief.muscleRecovery,
    sampleBrief.recommendedPlan.targetMuscles,
  )
  assert.deepEqual(
    visible.map((item) => item.muscle),
    ['BACK', 'BICEPS', 'CHEST', 'SHOULDERS'],
  )
  assert.equal(
    visible.some((item) => item.muscle === 'CALVES'),
    false,
  )
})

test('fetchExerciseStats requests exercise stats with days parameter and propagates errors', async () => {
  requests.length = 0
  const controller = new AbortController()
  const statsPayload = {
    exerciseId: 'ex-bench',
    recordType: 'WEIGHT_REPS',
    bestWeight: 100,
    bestE1rm: 113.3,
    bestSetVolume: 800,
    totalEffectiveSets: 24,
    e1rmTrend: [
      {
        date: '2026-11-01',
        workoutAt: '2026-11-01T10:00:00Z',
        workoutId: 'w1',
        weight: 80,
        reps: 8,
        e1rm: 101.3,
      },
      {
        date: '2026-11-15',
        workoutAt: '2026-11-15T10:00:00Z',
        workoutId: 'w2',
        weight: 100,
        reps: 4,
        e1rm: 113.3,
      },
    ],
    recentSets: [],
  }
  responder = async () => statsPayload

  const stats = await exercisesApi.fetchExerciseStats('ex/bench', 180, controller.signal)
  assert.deepEqual(stats, statsPayload)
  assert.equal(requests[0].path, '/api/v1/exercises/ex%2Fbench/stats?days=180')
  assert.equal(requests[0].options.signal, controller.signal)

  assert.equal(exercisesApi.exerciseStatsPath('ex-1'), '/api/v1/exercises/ex-1/stats?days=90')

  responder = async () => {
    throw new ApiError(400, { code: 'TRAINING_INVALID', detail: '统计范围无效' }, 'zh-CN')
  }
  await assert.rejects(
    () => exercisesApi.fetchExerciseStats('ex-1', 3),
    (error) => error instanceof ApiError && error.status === 400,
  )
})

test('E1rmTrendChart renders SVG trend curve and graceful empty state', () => {
  const populated = renderToStaticMarkup(
    createElement(E1rmTrendChart, {
      title: 'Epley 1RM 趋势',
      unitLabel: 'KG',
      emptyLabel: '暂无力量曲线记录',
      points: [
        { date: '2026-11-01', e1rm: 101.3, weight: 80, reps: 8 },
        { date: '2026-11-15', e1rm: 113.3, weight: 100, reps: 4 },
      ],
    }),
  )
  assert.match(populated, /<svg/)
  assert.match(populated, /101\.3/)
  assert.match(populated, /113\.3/)
  assert.doesNotMatch(populated, /暂无力量曲线记录/)

  const empty = renderToStaticMarkup(
    createElement(E1rmTrendChart, {
      title: 'Epley 1RM 趋势',
      unitLabel: 'KG',
      emptyLabel: '暂无力量曲线记录',
      points: [],
    }),
  )
  assert.match(empty, /暂无力量曲线记录/)
  assert.doesNotMatch(empty, /<svg/)
})

test('AccountHomePage renders Daily Brief card, recovery badges, direct-start CTA, active resume, and empty-plan links', async () => {
  mock.module('../src/pages/account/homeData.ts', {
    exports: {
      ...homeDataReal,
      currentMonth: () => '2026-11',
      monthLength: () => 30,
      monthStart: () => '2026-11-01T04:00:00.000Z',
      useHomePlans: () => currentPlansState,
      useHomeCalendar: () => currentCalendarState,
      useHomeBrief: () => currentBriefState,
      useHomeNutrition: () => currentNutritionState,
      useHomeNutritionProfile: () => currentNutritionProfileState,
      useHomeUserProfile: () => currentUserProfileState,
    },
  })
  const { AccountHomePage } = await import('../src/pages/account/AccountHomePage.tsx')

  currentLocale = 'zh-CN'
  currentCalendarState = { loaded: true, data: calendarData }
  currentNutritionState = { loaded: true, data: undefined }
  currentWorkoutState = { loaded: true, data: undefined, refresh() {}, update() {} }
  currentPlansState = {
    loaded: true,
    data: [{ id: 'plan-push-1', name: '推力训练', exerciseCount: 5 }],
  }
  currentBriefState = { loaded: true, data: sampleBrief }

  const briefHtml = renderToStaticMarkup(
    createElement(
      reactRouter.MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(AccountHomePage),
    ),
  )
  assert.match(briefHtml, /小迹今日简报/)
  assert.match(briefHtml, /距上次训练 3 天/)
  assert.match(briefHtml, /今日推荐《推力训练》/)
  assert.match(briefHtml, /直接开始《推力训练》训练/)
  assert.match(briefHtml, /data-status="FATIGUED"/)
  assert.match(briefHtml, /data-status="RECOVERING"/)
  assert.match(briefHtml, /data-status="FRESH"/)
  assert.match(briefHtml, /十一月轨迹/)
  assert.match(briefHtml, /class="trail"/)
  assert.match(briefHtml, /home-plans-title/)

  currentWorkoutState = {
    loaded: true,
    data: { id: 'active-w1', name: '腿部日', status: 'IN_PROGRESS' },
    refresh() {},
    update() {},
  }
  const activeHtml = renderToStaticMarkup(
    createElement(
      reactRouter.MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(AccountHomePage),
    ),
  )
  assert.match(activeHtml, /href="\/training\/workouts\/active-w1"/)
  assert.match(activeHtml, /继续训练/)
  assert.doesNotMatch(activeHtml, /直接开始《推力训练》训练/)

  currentWorkoutState = { loaded: true, data: undefined, refresh() {}, update() {} }
  currentPlansState = { loaded: true, data: [] }
  jioState = { open: false, aiEnabled: true, setTitleHost() {} }
  currentBriefState = {
    loaded: true,
    data: {
      activeWorkout: null,
      daysSinceLastWorkout: null,
      lastWorkoutAt: null,
      lastWorkoutName: null,
      muscleRecovery: [],
      recommendedPlan: null,
      briefText: '尚未有训练计划与记录，先创建一个训练计划吧',
    },
  }
  const emptyPlansHtml = renderToStaticMarkup(
    createElement(
      reactRouter.MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(AccountHomePage),
    ),
  )
  assert.match(emptyPlansHtml, /首次训练/)
  assert.match(emptyPlansHtml, /href="\/training\/plans\/new"/)
  assert.match(emptyPlansHtml, /href="\/training\/plans\/ai"/)
  assert.match(emptyPlansHtml, /让小迹制定/)
  assert.doesNotMatch(emptyPlansHtml, /home-plans-title|我的计划|全部计划/)

  currentPlansState = {
    loaded: true,
    data: [{ id: 'plan-push-1', name: '推力训练', exerciseCount: 5 }],
  }
  currentBriefState = {
    loaded: true,
    data: {
      ...sampleBrief,
      recommendedPlan: null,
      briefText: '今天按周计划安排为休息日，让肌群充分恢复，下次训练为周三《推力训练》',
      todaySchedule: {
        scheduleName: '推拉腿周计划',
        todayDayOfWeek: 2,
        dayType: 'REST',
        dayLabel: '主动恢复',
        dayNotes: '',
        completedToday: false,
        planMissing: false,
        plannedTrainingDays: 4,
        completedTrainingDays: 1,
        nextTrainingDayOfWeek: 3,
        nextTrainingPlanName: '推力训练',
      },
    },
  }
  const restScheduleHtml = renderToStaticMarkup(
    createElement(
      reactRouter.MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(AccountHomePage),
    ),
  )
  assert.match(restScheduleHtml, /本周 1 \/ 4 练/)
  assert.match(restScheduleHtml, /今日按周计划休息恢复/)
  assert.match(restScheduleHtml, /href="\/training#schedule"/)

  currentNutritionProfileState = {
    loaded: true,
    data: {
      goal: 'MAINTAIN',
      targetCaloriesKcal: 2150,
      targetProteinG: 145,
      targetCarbsG: 230,
      targetFatG: 65,
      trainingDayBonusEnabled: true,
      version: 0,
      recommendation: { caloriesKcal: 2150, proteinG: 145, carbsG: 230, fatG: 65 },
      adaptiveTdee: {
        status: 'INSUFFICIENT_DATA',
        confidence: null,
        windowDays: 28,
        loggedMealDays: 0,
        requiredMealDays: 10,
        weightEntries: 0,
        requiredWeightEntries: 4,
        spanDays: 0,
        requiredSpanDays: 10,
        averageIntakeKcal: null,
        trendChangeKg: null,
        weeklyRateKg: null,
        formulaTdeeKcal: 2150,
        estimatedTdeeKcal: null,
        goal: 'MAINTAIN',
        currentBaseTargets: { caloriesKcal: 2150, proteinG: 145, carbsG: 230, fatG: 65 },
        recommendedTargets: null,
        targetDeltaKcal: null,
        calibrationSuggested: false,
        recommendedByGoal: null,
      },
    },
  }
  const onboardingTodoHtml = renderToStaticMarkup(
    createElement(
      reactRouter.MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(AccountHomePage),
    ),
  )
  assert.match(onboardingTodoHtml, /今日待办/)
  assert.match(onboardingTodoHtml, /先定一个适合你的每日目标/)
  assert.match(onboardingTodoHtml, /href="\/nutrition\?targets=edit"/)

  currentWorkoutState = { loaded: true, data: undefined, refresh() {}, update() {} }
  currentBriefState = { loaded: false, data: undefined }
  currentNutritionState = { loaded: false, data: undefined }
  currentNutritionProfileState = { loaded: false, data: undefined }
  currentUserProfileState = { loaded: false, data: undefined }
  currentCalendarState = { loaded: false, data: undefined }
  currentPlansState = { loaded: false, data: undefined }
  const loadingHtml = renderToStaticMarkup(
    createElement(
      reactRouter.MemoryRouter,
      { initialEntries: ['/home'] },
      createElement(AccountHomePage),
    ),
  )
  assert.match(loadingHtml, /data-state="loading"/)
  assert.match(loadingHtml, /正在确认训练状态/)
  assert.match(loadingHtml, /正在读取今日饮食/)
  assert.match(loadingHtml, /正在读取本月训练/)
  assert.match(loadingHtml, /正在读取训练计划/)
  assert.match(loadingHtml, /heroTitleSkeleton/)
  assert.match(loadingHtml, /nutritionRingSkeleton/)
  assert.match(loadingHtml, /beatSkeleton/)
  assert.match(loadingHtml, /planIndexSkeleton/)
  assert.doesNotMatch(loadingHtml, /准备好，开始今天的训练/)
})
