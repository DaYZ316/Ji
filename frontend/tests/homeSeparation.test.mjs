import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import home from '../src/pages/home/locales/zh-CN.ts'
import common from '../src/shared/i18n/locales/zh-CN.ts'
import account from '../src/pages/account/locales/zh-CN.ts'
import ai from '../src/pages/account/locales/ai.zh-CN.ts'
import training from '../src/pages/training/locales/zh-CN.ts'

let auth = { status: 'anonymous' }
let data
let error
let accountReads = 0
globalThis.BroadcastChannel = undefined
const user = { username: 'PrivateAccount', role: 'USER', createdAt: '2026-10-29T00:00:00Z' }
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/shared/layout/LanguageButton.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const LanguageButton = () => null',
      }
    if (url.endsWith('/shared/layout/ThemeButton.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const ThemeButton = () => null',
      }
    if (url.endsWith('/shared/jio/JioLauncher.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const JioLauncher = () => null',
      }
    if (url.endsWith('/shared/jio/JioNotifications.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const JioNotifications = () => null',
      }
    if (url.endsWith('/shared/recommendations/PlanRecommendations.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const PlanRecommendations = () => null',
      }
    if (url.endsWith('/shared/jio/context.ts'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const useJio = () => ({ open: false, setTitleHost() {} })',
      }
    if (url.endsWith('/shared/ui/tooltip/Tooltip.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const Tooltip = ({ children }) => children',
      }
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    return nextLoad(url, context)
  },
})
mock.module('react-i18next', {
  namedExports: {
    useTranslation: (namespace) => ({
      t: (selector, options) => {
        const message = selector({ home, common, account, ai, training }[namespace] ?? common)
        return typeof message === 'string' && options
          ? message.replace(/{{\s*(\w+)\s*}}/g, (match, key) => options[key] ?? match)
          : message
      },
    }),
  },
})
mock.module('../src/shared/auth/useAuth.ts', { namedExports: { useAuth: () => auth } })
mock.module('../src/shared/auth/currentUser.ts', {
  namedExports: { useCurrentUser: () => ({ user }) },
})
mock.module('../src/pages/account/useAccountData.ts', {
  namedExports: {
    useAccountData: (enabled = true) => {
      if (!enabled) return { data: null, error: undefined }
      accountReads++
      return { data, error }
    },
  },
})
mock.module('../src/shared/account/aiPlan.ts', {
  namedExports: {
    useAiPlan: () => undefined,
    announceAiPlanRefresh() {},
    subscribeAiPlan: () => () => {},
    claimDailyBonus: async () => ({ grantedPoints: 0, alreadyClaimed: true, plan: undefined }),
    redeemPointCode: async () => ({ grantedPoints: 0, codeMask: '', plan: undefined }),
    isDailyCheckinDismissed: () => false,
    dismissDailyCheckin() {},
  },
})
mock.module('../src/shared/training/currentWorkout.ts', {
  namedExports: {
    useCurrentWorkout: () => ({ loaded: true, data: undefined, refresh() {}, update() {} }),
    workoutRoute: (id) => '/training/workouts/' + id,
  },
})
const calendar = {
  month: '2026-11',
  days: [{ date: '2026-11-03', recordCount: 1, completedSets: 5 }],
}
mock.module('../src/pages/account/homeData.ts', {
  namedExports: {
    currentMonth: () => '2026-11',
    monthLength: () => 30,
    monthStart: () => '2026-11-01T04:00:00.000Z',
    calendarTotals: (days) =>
      days.reduce(
        (total, day) => ({
          days: total.days + 1,
          records: total.records + day.recordCount,
          sets: total.sets + day.completedSets,
        }),
        { days: 0, records: 0, sets: 0 },
      ),
    useHomePlans: () => ({ loaded: true, data: [] }),
    useHomeBrief: () => ({ loaded: true, data: undefined }),
    selectVisibleMuscleRecovery: () => [],
    startPlanWorkout: async () => ({}),
    useHomeNutrition: () => ({ loaded: true, data: undefined }),
    useHomeCalendar: () => ({ loaded: true, data: calendar }),
  },
})
mock.module('../src/shared/lib/preferences.ts', {
  namedExports: { usePreferences: () => ({ theme: 'light' }) },
})
mock.module('../src/shared/i18n/i18n.ts', {
  namedExports: { getLocale: () => 'zh-CN', i18n: { t: (select) => select(common) } },
})
mock.module('../src/shared/ui/startup/useStartupTask.ts', {
  namedExports: {
    useStartupTask() {},
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: {
    useErrorNotification() {},
  },
})
mock.module('../src/shared/ui/toast/toastContext.ts', {
  namedExports: {
    useToast: () => ({
      dismiss() {},
    }),
  },
})
const { HomePage } = await import('../src/pages/home/HomePage.tsx')
const { AccountHomePage } = await import('../src/pages/account/AccountHomePage.tsx')
const { MembershipPage } = await import('../src/pages/account/MembershipPage.tsx')

function render(component, pathname) {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [pathname] }, createElement(component)),
  )
}

test('public home keeps the same content and public header across authentication states', () => {
  auth = { status: 'anonymous' }
  const anonymous = render(HomePage, '/')
  auth = { status: 'ready' }
  const signedIn = render(HomePage, '/')
  assert.equal(signedIn, anonymous)
  assert.match(signedIn, /publicHeader/)
  assert.match(signedIn, /publicMain/)
  assert.match(signedIn, /href="\/pricing"/)
  assert.match(signedIn, /href="\/home"/)
  assert.doesNotMatch(signedIn, /PrivateAccount|aria-label="主导航"/)
})

test('authenticated home keeps shared account navigation and shows the training overview', () => {
  auth = { status: 'ready' }
  data = { user, membership: { tier: 'FREE', status: 'NONE' } }
  error = undefined
  const html = render(AccountHomePage, '/home')
  assert.match(html, /PrivateAccount/)
  assert.match(html, /appHeader/)
  assert.match(html, /aria-current="page"[^>]*href="\/home"/)
  assert.match(html, /aria-expanded="false"/)
  assert.match(html, /href="\/profile"/)
  assert.match(html, /href="\/account"/)
  assert.match(html, /href="\/training"/)
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
  assert.match(main, /id="home-focus-title"[^>]*>准备好，开始今天的训练/)
  assert.match(main, /十一月轨迹/)
  assert.doesNotMatch(main, /home-plans-title|我的计划|还没有训练计划/)
  assert.match(main, /href="\/training\/plans\/new"/)
  assert.doesNotMatch(html, /publicHeader|产品构想|home-title/)
})

test('authenticated home does not request account details or depend on their state', () => {
  auth = { status: 'ready' }
  accountReads = 0
  data = null
  error = undefined
  const loadingMain = render(AccountHomePage, '/home').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
  assert.match(loadingMain, /十一月轨迹/)
  error = { kind: 'local', key: 'network' }
  const failed = render(AccountHomePage, '/home')
  const failedMain = failed.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
  assert.equal(failedMain, loadingMain)
  assert.equal(accountReads, 0)
})

test('public pricing renders four tiers anonymously without reading account or membership data', () => {
  auth = { status: 'anonymous' }
  accountReads = 0
  data = null
  error = undefined
  const html = render(MembershipPage, '/pricing')
  assert.match(html, /publicHeader/)
  assert.match(html, /publicMain/)
  assert.match(html, /href="\/"/)
  assert.match(html, /href="\/register\?returnTo=%2Fmembership"/)
  const loginMatches = html.match(/href="\/login\?returnTo=%2Fmembership"/g) ?? []
  assert.ok(loginMatches.length >= 4)
  assert.doesNotMatch(html, /<div class="(?:cardAction|mobileDockAction)"><button/)
  assert.match(html, /role="tablist"/)
  assert.match(html, /role="tabpanel"/)
  assert.match(html, /role="tab"[^>]*aria-selected="true"[^>]*>Plus<\/button>/)
  assert.match(html, /Free[\s\S]*¥0[\s\S]*Go[\s\S]*¥6[\s\S]*Plus[\s\S]*¥18[\s\S]*Direct[\s\S]*¥68/)
  assert.equal(accountReads, 0)
  assert.doesNotMatch(html, /PrivateAccount|currentPill|当前生效方案/)
})

test('signed-in membership renders app header and current tier status', () => {
  auth = { status: 'ready' }
  accountReads = 0
  data = { user, membership: { tier: 'PREMIUM', status: 'ACTIVE' } }
  error = undefined
  const html = render(MembershipPage, '/membership')
  assert.match(html, /appHeader/)
  assert.match(html, /PrivateAccount/)
  assert.match(html, /currentPill[^>]*>当前方案/)
  assert.match(html, /role="tab"[^>]*aria-selected="true"[^>]*>Plus<\/button>/)
  assert.doesNotMatch(html, /href="\/login\?returnTo=%2Fmembership"/)
  assert.match(html, /href="\/profile"/)
  assert.match(html, /href="\/account#ai"/)
  assert.equal(accountReads, 1)
})
