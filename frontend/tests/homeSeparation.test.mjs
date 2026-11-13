import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import home from '../src/pages/home/locales/zh-CN.ts'
import common from '../src/shared/i18n/locales/zh-CN.ts'
import account from '../src/pages/account/locales/zh-CN.ts'
import training from '../src/pages/training/locales/zh-CN.ts'

let auth = { status: 'anonymous' }
let data
let error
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
      t: (selector) => selector({ home, common, account, training }[namespace]),
    }),
  },
})
mock.module('../src/shared/auth/useAuth.ts', { namedExports: { useAuth: () => auth } })
mock.module('../src/shared/auth/currentUser.ts', {
  namedExports: { useCurrentUser: () => ({ user }) },
})
mock.module('../src/pages/account/useAccountData.ts', {
  namedExports: { useAccountData: () => ({ data, error }) },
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
  assert.match(signedIn, /href="\/home"/)
  assert.doesNotMatch(signedIn, /PrivateAccount|aria-label="主导航"/)
})

test('authenticated home shows actual account data and its own active home navigation', () => {
  auth = { status: 'ready' }
  data = { user, membership: { tier: 'FREE', status: 'NONE' } }
  error = undefined
  const html = render(AccountHomePage, '/home')
  assert.match(html, /我的主页/)
  assert.match(html, /PrivateAccount/)
  assert.match(html, /普通用户/)
  assert.match(html, /暂无订阅/)
  assert.match(html, /appHeader/)
  assert.match(html, /aria-current="page"[^>]*href="\/home"/)
  assert.match(html, /aria-expanded="false"/)
  assert.match(html, /href="\/profile"/)
  assert.match(html, /href="\/exercises\?view=FAVORITES"/)
  assert.match(html, /href="\/account"/)
  assert.match(html, /href="\/membership"/)
  assert.match(html, /href="\/training"/)
  assert.doesNotMatch(html, /publicHeader|产品构想|home-title/)
})

test('authenticated home keeps its loading and request-failure states', () => {
  auth = { status: 'ready' }
  data = null
  error = undefined
  const loadingMain = render(AccountHomePage, '/home').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
  assert.ok(loadingMain)
  assert.match(loadingMain, /role="status"/)
  error = { kind: 'local', key: 'network' }
  const failed = render(AccountHomePage, '/home')
  assert.match(failed, /我的主页/)
  const failedMain = failed.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
  assert.ok(failedMain)
  assert.doesNotMatch(failedMain, /role="status"|重试|暂无订阅/)
})
