import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'
import account from '../src/pages/account/locales/zh-CN.ts'
import authLocale from '../src/pages/account/locales/auth.zh-CN.ts'
import { ApiError, describeError } from '../src/shared/api/errors.ts'

let slots = [],
  cursor = 0,
  effects = [],
  calls = [],
  notices = [],
  navigations = [],
  shown = [],
  busy = []
let values = new Map(),
  resets = 0,
  auth,
  location,
  pending,
  outcome,
  failure
if (!globalThis.window) {
  const win = new EventTarget()
  win.matchMedia = () => ({ matches: true })
  win.location = { assign() {} }
  globalThis.window = win
}
const binding = {
  id: 'binding-old',
  provider: 'future-service',
  providerName: 'Future Service',
  displayName: 'old-user',
}
const toast = {
  show: (entry) => shown.push(entry),
  dismiss() {},
}
registerHooks({
  load(url, context, next) {
    if (url.endsWith('/pages/account/AiSettings.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const AiSettings = () => null; export const AiLoading = () => null',
      }
    if (url.endsWith('/shared/layout/Shell.tsx'))
      return { format: 'module', shortCircuit: true, source: 'export const Shell = "main"' }
    if (url.endsWith('/shared/ui/LoadingButton.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const LoadingButton = "button"',
      }
    if (url.endsWith('/shared/ui/LoadingState.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const LoadingState = "output"',
      }
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    return next(url, context)
  },
})
mock.module('react', {
  namedExports: {
    ...React,
    useCallback: (callback) => callback,
    useState(initial) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = typeof initial === 'function' ? initial() : initial
      return [
        slots[i],
        (value) => {
          slots[i] = typeof value === 'function' ? value(slots[i]) : value
        },
      ]
    },
    useRef(initial) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = { current: initial }
      return slots[i]
    },
    useEffect(create, deps) {
      const i = cursor++,
        old = slots[i]
      if (old && deps.every((value, j) => value === old.deps[j])) return
      effects.push(() => {
        old?.cleanup?.()
        slots[i] = { deps, cleanup: create() }
      })
    },
  },
})
mock.module('../src/shared/i18n/i18n.ts', { namedExports: { getLocale: () => 'zh-CN' } })
mock.module('../src/shared/lib/preferences.ts', {
  namedExports: {
    usePreferences: () => ({ theme: 'light' }),
    toggleTheme() {},
  },
})
mock.module('react-i18next', {
  namedExports: {
    Trans: () => null,
    useTranslation: (namespace) => ({
      t: (select, args = {}) =>
        select(namespace === 'auth' ? authLocale : account).replace(
          /\{\{(\w+)\}\}/g,
          (_, key) => args[key],
        ),
    }),
  },
})
mock.module('react-router', {
  namedExports: {
    Link: 'a',
    Route: ({ children }) => children,
    Routes: ({ children }) => children,
    useLocation: () => location,
    useNavigate: () => async (to) => navigations.push(to),
    useNavigationType: () => 'PUSH',
  },
})
mock.module('../src/shared/auth/useAuth.ts', { namedExports: { useAuth: () => auth } })
mock.module('../src/shared/ui/startup/transitionNavigation.ts', {
  namedExports: { transitionNavigation: async (navigate) => navigate() },
})
mock.module('../src/shared/api/client.ts', {
  namedExports: { ApiError, describeError, requestJson: async () => undefined },
})
mock.module('../src/shared/ui/toast/toastContext.ts', { namedExports: { useToast: () => toast } })
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: { useErrorNotification: (id, error) => notices.push({ id, error }) },
})
mock.module('../src/pages/account/oauthApi.ts', {
  namedExports: {
    getOAuthPending: async () => {
      if (failure) throw failure
      return pending
    },
    getOAuthProviders: async () => [{ id: 'future-service', displayName: 'Future Service' }],
    getOAuthBindings: async () => [binding],
    bindOAuth: async (...args) => {
      calls.push(['bind', ...args])
      if (failure) throw failure
      return outcome
    },
    registerOAuth: async (...args) => {
      calls.push(['register', ...args])
      if (failure) throw failure
      return outcome
    },
    cancelOAuth: async () => {
      calls.push(['cancel'])
    },
    setupOAuthPassword: async (password) => {
      calls.push(['password', password])
    },
    unlinkOAuth: async (...args) => {
      calls.push(['unlink', ...args])
      if (failure) throw failure
    },
    startOAuth: async (...args) => {
      calls.push(['start', ...args])
      throw new TypeError('navigation unavailable in this harness')
    },
  },
})
const { OAuthCompletePage } = await import('../src/pages/account/OAuthCompletePage.tsx')
const { OAuthBindings } = await import('../src/pages/account/OAuthBindings.tsx')

function setup(t) {
  for (const slot of slots) slot?.cleanup?.()
  slots = []
  calls = []
  notices = []
  navigations = []
  shown = []
  busy = []
  values = new Map()
  resets = 0
  failure = undefined
  auth = { status: 'anonymous' }
  location = { pathname: '/welcome', search: '' }
  pending = {
    provider: 'future-service',
    providerName: 'Future Service',
    displayName: 'new-user',
    purpose: 'LOGIN',
    username: null,
    returnTo: '/home',
    expiresAt: '2026-10-27T12:00:00Z',
  }
  outcome = { accessToken: 'test-access', returnTo: '/home', replacement: null }
  t.mock.property(
    globalThis,
    'FormData',
    class {
      get(key) {
        return values.get(key)
      }
    },
  )
}

function find(node, predicate) {
  if (!React.isValidElement(node)) return
  if (predicate(node)) return node
  for (const child of React.Children.toArray(node.props.children)) {
    const result = find(child, predicate)
    if (result) return result
  }
}

function fieldFeedback(tree, name) {
  const node = find(
    tree,
    (element) => element.type.name === 'FieldFeedback' && element.props.name === name,
  )
  return node ? node.type(node.props) : null
}

function render(Component, props = {}) {
  cursor = 0
  effects = []
  notices = []
  const tree = Component(props)
  const form = find(tree, (node) => node.type === 'form')
  if (form?.props.ref)
    form.props.ref.current = {
      reset() {
        resets++
        values.clear()
      },
    }
  for (const effect of effects) effect()
  return tree
}

async function flush() {
  for (let i = 0; i < 50; i++) await Promise.resolve()
}

async function load(Component = OAuthCompletePage, props) {
  render(Component, props)
  await flush()
  return render(Component, props)
}

async function submit(tree) {
  find(tree, (node) => node.type === 'form').props.onSubmit({
    preventDefault() {},
    currentTarget: {},
  })
  await flush()
}

function byLabel(tree, label) {
  return find(
    tree,
    (node) =>
      (node.type === 'button' || node.type?.name === 'Button') &&
      (node.props.children === label || node.props['aria-label'] === label),
  )
}

test('unbound identities offer explicit bind or registration choices and cancel without creating an account', async (t) => {
  setup(t)
  const tree = await load()
  assert.ok(byLabel(tree, account.oauth.bindExisting))
  assert.ok(byLabel(tree, account.oauth.registerAndBind))
  assert.deepEqual(calls, [])
  assert.equal(
    find(tree, (node) => node.type === 'form'),
    undefined,
  )
  find(
    tree,
    (node) => node.type === 'button' && node.props.className?.split(' ').includes('back'),
  ).props.onClick()
  await flush()
  assert.deepEqual(calls, [['cancel']])
  assert.deepEqual(navigations, ['/login'])
})

test('GitHub identity uses the system avatar when the server omits avatarUrl', async (t) => {
  setup(t)
  pending = { ...pending, provider: 'github', providerName: 'GitHub', displayName: 'octocat' }
  const tree = await load()
  const avatar = find(
    tree,
    (node) => typeof node.type === 'function' && node.type.name === 'Avatar',
  )
  assert.equal(avatar.props.url, undefined)
})

test('GitHub identity displays the platform avatar when available', async (t) => {
  setup(t)
  pending = {
    ...pending,
    provider: 'github',
    displayName: 'octocat',
    profileName: 'The Octocat',
    avatarUrl: 'https://avatars.githubusercontent.com/u/123',
  }
  const tree = await load()
  const avatar = find(
    tree,
    (node) => typeof node.type === 'function' && node.type.name === 'Avatar',
  )
  assert.equal(avatar.props.url, 'https://avatars.githubusercontent.com/u/123')
})

test('Google identity shows its profile without a GitHub username or profile link', async (t) => {
  setup(t)
  pending = {
    ...pending,
    provider: 'google',
    providerName: 'Google',
    displayName: 'Example',
    profileName: 'Example',
    email: 'user@example.com',
    avatarUrl: 'https://lh3.googleusercontent.com/avatar',
  }
  const tree = await load()
  const avatar = find(
    tree,
    (node) => typeof node.type === 'function' && node.type.name === 'Avatar',
  )
  assert.equal(avatar.props.url, pending.avatarUrl)
  assert.ok(find(tree, (node) => node.type === 'dd' && node.props.children === pending.email))
  assert.equal(
    find(tree, (node) => node.type === 'a' && node.props.href?.includes('github.com')),
    undefined,
  )
})

test('switching to registration clears credentials and enters shared onboarding after success', async (t) => {
  setup(t)
  let tree = await load()
  byLabel(tree, account.welcome.continue).props.onClick()
  tree = render(OAuthCompletePage)
  values.set('username', 'old_user')
  values.set('password', 'old-password')
  byLabel(tree, account.oauth.back).props.onClick()
  assert.equal(resets, 1)
  assert.equal(values.size, 0)
  tree = render(OAuthCompletePage)
  assert.equal(
    find(tree, (node) => node.type === 'form'),
    undefined,
  )
  byLabel(tree, account.oauth.registerAndBind).props.onClick()
  tree = render(OAuthCompletePage)
  assert.deepEqual(calls, [])
  byLabel(tree, account.welcome.continue).props.onClick()
  tree = render(OAuthCompletePage)
  values.set('username', 'new_user')
  values.set('password', 'new-password')
  values.set('confirmPassword', 'new-password')
  await submit(tree)
  assert.deepEqual(calls, [['register', 'new_user', 'new-password']])
  assert.match(navigations[0], /^\/welcome\?step=identity&returnTo=/)
})

test('replacement shows both identities and requires a second explicit submission with the original binding ID', async (t) => {
  setup(t)
  byLabel(await load(), account.welcome.continue).props.onClick()
  values.set('username', 'target_user')
  values.set('password', 'correct-password')
  outcome = {
    accessToken: null,
    replacement: { username: 'target_user', existing: binding, incomingDisplayName: 'new-user' },
  }
  await submit(render(OAuthCompletePage))
  let tree = render(OAuthCompletePage)
  assert.ok(find(tree, (node) => node.props.id === 'oauth-replacement-title'))
  assert.ok(
    find(tree, (node) => node.type === 'p' && String(node.props.children).includes('old-user')),
  )
  assert.ok(
    find(tree, (node) => node.type === 'p' && String(node.props.children).includes('new-user')),
  )
  assert.deepEqual(navigations, [])
  assert.equal(resets, 0)
  outcome = { accessToken: 'test-access', replacement: null, returnTo: '/account' }
  await submit(tree)
  assert.deepEqual(calls, [
    ['bind', 'target_user', 'correct-password', undefined],
    ['bind', 'target_user', 'correct-password', 'binding-old'],
  ])
  assert.deepEqual(navigations, ['/account'])
  assert.equal(resets, 1)
})

test('changed session or binding clears password fields and stops further submissions', async (t) => {
  setup(t)
  byLabel(await load(), account.welcome.continue).props.onClick()
  values.set('username', 'target_user')
  values.set('password', 'secret')
  failure = new ApiError(409, { code: 'OAUTH_CONTEXT_CHANGED', detail: '会话已变化' })
  await submit(render(OAuthCompletePage))
  const tree = render(OAuthCompletePage)
  assert.equal(
    find(tree, (node) => node.type === 'form'),
    undefined,
  )
  assert.equal(resets, 1)
  assert.equal(notices.find((item) => item.id === 'oauth-completion').error.message, '会话已变化')
})

test('password mismatch never submits registration and legacy password setup uses only the verified flow', async (t) => {
  setup(t)
  pending = { ...pending, purpose: 'PASSWORD_SETUP', username: 'legacy_user' }
  auth = { status: 'ready' }
  let tree = await load()
  values.set('password', 'new-password')
  values.set('confirmPassword', 'different')
  await submit(tree)
  tree = render(OAuthCompletePage)
  const feedback = fieldFeedback(tree, 'confirmPassword')
  assert.equal(feedback.type.name, 'FieldMessage')
  assert.equal(feedback.props.signal.key, 'passwordMismatch')
  assert.equal(feedback.props.children.props.error.key, 'passwordMismatch')
  assert.equal(
    find(tree, (node) => node.props.id === 'oauth-confirm').props['aria-describedby'],
    feedback.props.id,
  )
  assert.deepEqual(calls, [])
  values.set('confirmPassword', 'new-password')
  await submit(tree)
  assert.deepEqual(calls, [['password', 'new-password']])
  assert.deepEqual(navigations, ['/account#connections'])
})

test('personal account management renders provider metadata and requires password before unlinking', async (t) => {
  setup(t)
  auth = { status: 'ready' }
  const props = {
    username: 'target_user',
    passwordEnabled: true,
    disabled: false,
    onBusyChange: (value) => busy.push(value),
  }
  let tree = await load(OAuthBindings, props)
  assert.ok(find(tree, (node) => node.type === 'h3' && node.props.children === 'Future Service'))
  assert.equal(byLabel(tree, account.oauth.startReplace), undefined)
  assert.equal(byLabel(tree, account.oauth.startBind), undefined)
  byLabel(tree, account.oauth.unlink).props.onClick({ currentTarget: { closest: () => null } })
  tree = render(OAuthBindings, props)
  assert.equal(byLabel(tree, account.oauth.unlink).props['aria-hidden'], true)
  assert.ok(find(tree, (node) => node.props.id === 'oauth-unlink-password').props.required)
  values.set('password', 'current-password')
  await submit(tree)
  assert.deepEqual(calls, [['unlink', binding, 'target_user', 'current-password']])
  assert.deepEqual(busy, [true, false])
  assert.equal(resets, 1)
})

test('passwordless account management offers platform reauthorization instead of unlinking', async (t) => {
  setup(t)
  const props = {
    username: 'legacy_user',
    passwordEnabled: false,
    disabled: false,
    onBusyChange: (value) => busy.push(value),
  }
  const tree = await load(OAuthBindings, props)
  assert.equal(byLabel(tree, account.oauth.unlink), undefined)
  byLabel(tree, account.oauth.initializePassword).props.onClick()
  await flush()
  assert.deepEqual(calls, [['start', 'future-service', 'PASSWORD_SETUP']])
})

for (const [result, tone] of [
  ['cancelled', 'info'],
  ['expired', 'warning'],
  ['context_changed', 'warning'],
  ['failed', 'error'],
]) {
  test(`authorization callback ${result} shows one ${tone} notification`, (t) => {
    setup(t)
    location = { pathname: '/welcome', search: `?result=${result}` }
    render(OAuthCompletePage)
    render(OAuthCompletePage)
    assert.equal(shown.length, 1)
    assert.equal(shown[0].tone, tone)
    assert.equal(shown[0].title.props.ns, 'accountFeedback')
    assert.deepEqual(calls, [])
  })
}
