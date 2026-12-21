import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'
import { ApiError, describeError, RequestFailure } from '../src/shared/api/errors.ts'

let states = []
let cursor = 0
let values = new Map()
let notifications = []
let dismissed = []
let requests = []
let authenticationCalls = []
let failure
let auth = { status: 'anonymous' }
let location = { pathname: '/account', search: '' }
let navigations = []
let effects = []
let shown = []
let githubAnnouncements = 0
let currentUser
let navigationTransitions = 0
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/shared/layout/Shell.tsx'))
      return { format: 'module', shortCircuit: true, source: 'export const Shell = "main"' }
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    return nextLoad(url, context)
  },
})
mock.module('react', {
  namedExports: {
    ...React,
    useCallback: (callback) => callback,
    useState: (initial) => {
      const index = cursor++
      if (!Object.hasOwn(states, index))
        states[index] = typeof initial === 'function' ? initial() : initial
      return [
        states[index],
        (next) => {
          states[index] = typeof next === 'function' ? next(states[index]) : next
        },
      ]
    },
    useRef: (initial) => {
      const index = cursor++
      if (!Object.hasOwn(states, index)) states[index] = { current: initial }
      return states[index]
    },
    useSyncExternalStore: (_, get) => get(),
    useEffect: (create) => effects.push(create),
  },
})
mock.module('react-i18next', {
  namedExports: {
    Trans: () => null,
    useTranslation: () => ({ t: () => 'Translated action' }),
  },
})
mock.module('react-router', {
  namedExports: {
    Link: 'a',
    NavLink: 'a',
    Route: 'div',
    Routes: 'div',
    Navigate: 'div',
    useLocation: () => location,
    useNavigate: () => async (to) => navigations.push(to),
    useNavigationType: () => 'PUSH',
  },
})
mock.module('../src/shared/auth/useAuth.ts', { namedExports: { useAuth: () => auth } })
mock.module('../src/shared/auth/currentUser.ts', {
  namedExports: { useCurrentUser: () => currentUser || {} },
})
mock.module('../src/shared/lib/preferences.ts', {
  namedExports: {
    usePreferences: () => ({ theme: 'light' }),
    toggleTheme() {},
    setTheme() {},
  },
})
mock.module('../src/shared/ui/startup/transitionLanguage.ts', {
  namedExports: { transitionLanguage: async (update) => update() },
})
mock.module('../src/shared/ui/startup/transitionNavigation.ts', {
  namedExports: {
    transitionNavigation: async (navigate) => {
      navigationTransitions++
      await navigate()
    },
  },
})
mock.module('../src/shared/ui/toast/toastContext.ts', {
  namedExports: {
    useToast: () => ({ dismiss: (id) => dismissed.push(id), show: (entry) => shown.push(entry) }),
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: {
    useErrorNotification: (id, error) => notifications.push({ id, error }),
  },
})
mock.module('../src/pages/account/useAccountData.ts', {
  namedExports: {
    useAccountData: () => ({
      data:
        auth.status === 'ready'
          ? {
              user: {
                id: 'test-user-id',
                username: 'test_user',
                nickname: null,
                role: 'USER',
                createdAt: '2026-10-27T00:00:00Z',
                passwordEnabled: true,
              },
              membership: { tier: 'FREE' },
            }
          : null,
      error: undefined,
    }),
  },
})

async function request(operation) {
  requests.push(operation)
  if (failure) throw failure
}

mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError,
    describeError,
    getAuthState: () => auth,
    subscribeAuth: () => () => {},
    announceGithubLogin: () => githubAnnouncements++,
    startGithubLogin: async () => ({
      authorizationUrl: 'https://github.com/login/oauth/authorize',
    }),
    startOAuthLogin: async () => ({
      authorizationUrl: 'https://github.com/login/oauth/authorize',
    }),
    authenticate: async (...args) => {
      authenticationCalls.push(args)
      await request('authenticate')
    },
    changePassword: async () => request('password'),
    deleteAccount: async () => request('deleteAccount'),
    exportAccountData: async () => ({}),
    logout: async () => request('logout'),
    restoreSession: async () => {},
    requestJson: async () => request('profile'),
    oauthWrite: async () => request('oauth'),
  },
})
mock.module('../src/shared/i18n/i18n.ts', {
  namedExports: {
    i18n: { t: () => 'Free' },
    getLocale: () => 'zh-CN',
    setLocale() {},
  },
})
const { AuthPage } = await import('../src/pages/account/AuthPage.tsx')
const { LoginCredentials } = await import('../src/pages/account/LoginCredentials.tsx')
const { AccountPage } = await import('../src/pages/account/AccountPage.tsx')
const { Protected } = await import('../src/app/routing/Protected.tsx')

function setup(t) {
  states = []
  values = new Map()
  requests = []
  authenticationCalls = []
  notifications = []
  dismissed = []
  failure = undefined
  auth = { status: 'anonymous' }
  currentUser = undefined
  location = { pathname: '/account', search: '' }
  navigations = []
  effects = []
  shown = []
  githubAnnouncements = 0
  navigationTransitions = 0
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

function render(component, props = {}) {
  cursor = 0
  notifications = []
  effects = []
  const tree = component(props)
  for (const create of effects) create()
  return tree
}

function find(node, predicate) {
  if (!React.isValidElement(node)) return undefined
  if (predicate(node)) return node
  for (const child of React.Children.toArray(node.props.children)) {
    const match = find(child, predicate)
    if (match) return match
  }
}

function fieldFeedback(tree, name) {
  const node = find(
    tree,
    (element) => element.type.name === 'FieldFeedback' && element.props.name === name,
  )
  return node ? node.type(node.props) : null
}

async function submit(tree) {
  find(tree, (node) => node.type === 'form').props.onSubmit({
    preventDefault() {},
    currentTarget: {},
  })
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

async function enterPasswordStep(mode = 'login') {
  if (!values.has('username')) values.set('username', 'test_user')
  await submit(render(AuthPage, { mode }))
  const tree = render(AuthPage, { mode })
  assert.equal(find(tree, (node) => node.type === LoginCredentials).props.step, 'password')
  assert.deepEqual(requests, [])
  assert.deepEqual(authenticationCalls, [])
  assert.deepEqual(navigations, [])
  return tree
}

for (const mode of ['login', 'register']) {
  test(`${mode} username step advances without authentication and back allows changing the account`, async (t) => {
    setup(t)
    values.set('username', 'first_user')
    values.set('password', 'saved-password')
    values.set('confirmPassword', 'saved-password')
    let tree = render(AuthPage, { mode })
    if (mode === 'login') {
      assert.equal(
        find(tree, (node) => node.props.className === 'loginOauthStage').props.inert,
        false,
      )
      assert.equal(
        find(tree, (node) => node.props.className === 'loginSubmit').props.disabled,
        true,
      )
    } else {
      assert.equal(find(tree, (node) => node.props.id === 'confirm-password').props.disabled, true)
      assert.equal(
        find(tree, (node) => node.props.className === 'loginSubmit').props.disabled,
        true,
      )
    }
    tree = await enterPasswordStep(mode)
    assert.equal(
      find(tree, (node) => node.type === LoginCredentials).props.usernameValue,
      'first_user',
    )
    if (mode === 'login')
      assert.equal(
        find(tree, (node) => node.props.className === 'loginOauthStage').props.inert,
        true,
      )
    else
      assert.equal(find(tree, (node) => node.props.id === 'confirm-password').props.disabled, false)
    assert.equal(find(tree, (node) => node.props.className === 'loginSubmit').props.disabled, false)
    find(tree, (node) => node.type === LoginCredentials).props.onBack()
    tree = render(AuthPage, { mode })
    assert.equal(find(tree, (node) => node.type === LoginCredentials).props.step, 'username')
    if (mode === 'login')
      assert.equal(
        find(tree, (node) => node.props.className === 'loginOauthStage').props.inert,
        false,
      )
    else
      assert.equal(find(tree, (node) => node.props.id === 'confirm-password').props.disabled, true)
    values.set('username', 'second_user')
    tree = await enterPasswordStep(mode)
    assert.equal(
      find(tree, (node) => node.type === LoginCredentials).props.usernameValue,
      'second_user',
    )
    await submit(tree)
    assert.deepEqual(authenticationCalls, [[mode, 'second_user', 'saved-password']])
    assert.deepEqual(navigations, [
      mode === 'register' ? '/welcome?step=identity&returnTo=%2Fhome' : '/home',
    ])
  })
}

test('GitHub callback announces login only after the refresh session is ready', (t) => {
  setup(t)
  location = { pathname: '/login', search: '?oauth=success&returnTo=%2Faccount' }
  auth = { status: 'loading' }
  render(AuthPage, { mode: 'login' })
  assert.equal(githubAnnouncements, 0)
  auth = { status: 'ready' }
  assert.equal(render(AuthPage, { mode: 'login' }).props.to, '/account')
  render(AuthPage, { mode: 'login' })
  assert.equal(githubAnnouncements, 1)
  assert.deepEqual(shown, [])
})

for (const result of ['cancelled', 'invalid_state', 'disabled', 'failed', 'success']) {
  test(`GitHub ${result} with an anonymous session shows one global notification`, (t) => {
    setup(t)
    location = { pathname: '/login', search: `?oauth=${result}&returnTo=%2Fhome` }
    render(AuthPage, { mode: 'login' })
    render(AuthPage, { mode: 'login' })
    assert.equal(shown.length, 1)
    assert.equal(shown[0].id, 'github-oauth-result')
    assert.equal(
      shown[0].tone,
      result === 'cancelled' ? 'info' : result === 'invalid_state' ? 'warning' : 'error',
    )
    assert.deepEqual(navigations, [{ pathname: '/login', search: 'returnTo=%2Fhome' }])
    assert.equal(githubAnnouncements, 0)
  })
}

test('registration password mismatch stays inline and remains associated with its field', async (t) => {
  setup(t)
  values.set('password', 'first-password')
  values.set('confirmPassword', 'other-password')
  await submit(await enterPasswordStep('register'))
  const tree = render(AuthPage, { mode: 'register' })
  const input = find(tree, (node) => node.props.id === 'confirm-password')
  assert.equal(input.props['aria-invalid'], true)
  assert.equal(input.props['aria-describedby'], 'field-error-confirmPassword')
  const feedback = fieldFeedback(tree, 'confirmPassword')
  assert.equal(feedback.props.id, input.props['aria-describedby'])
  assert.equal(feedback.type.name, 'FieldMessage')
  assert.equal(feedback.props.signal.key, 'passwordMismatch')
  assert.equal(feedback.props.children.props.error.key, 'passwordMismatch')
  assert.ok(notifications.every((item) => item.error === undefined))
  assert.deepEqual(requests, [])
})

test('login failure uses global details and a second attempt clears the previous message', async (t) => {
  setup(t)
  failure = new ApiError(401, { detail: 'Invalid credentials' }, 'en')
  await submit(await enterPasswordStep())
  const tree = render(AuthPage, { mode: 'login' })
  assert.equal(notifications[0].error.message, 'Invalid credentials')
  assert.equal(notifications[0].error.locale, 'en')
  assert.equal(fieldFeedback(tree, 'confirmPassword').props.children, undefined)
  assert.equal(
    find(tree, (node) => node.props.id === 'authenticate'),
    undefined,
  )
  failure = undefined
  await submit(tree)
  render(AuthPage, { mode: 'login' })
  assert.equal(notifications[0].error, undefined)
  assert.deepEqual(dismissed, ['authenticate', 'authenticate'])
})

test('settings category follows the hash and preserves an open password form', (t) => {
  setup(t)
  auth = { status: 'ready' }
  location.hash = '#security-title'
  let tree = render(AccountPage)
  assert.equal(
    find(tree, (node) => node.props.id === 'tab-security-title').props['aria-selected'],
    true,
  )
  location.hash = '#connections'
  tree = render(AccountPage)
  assert.equal(find(tree, (node) => node.props.id === 'panel-security-title').props.inert, true)
  location.hash = '#security-title'
  tree = render(AccountPage)
  assert.ok(find(tree, (node) => node.props.id === 'current-password'))
})

test('password change keeps validation inline, then routes request errors to notifications', async (t) => {
  setup(t)
  auth = { status: 'ready' }
  values.set('newPassword', 'new-password')
  values.set('confirmPassword', 'other-password')
  await submit(render(AccountPage))
  let tree = render(AccountPage)
  const input = find(tree, (node) => node.props.id === 'confirm-new-password')
  assert.equal(input.props['aria-invalid'], true)
  assert.equal(input.props['aria-describedby'], 'field-error-confirmPassword')
  assert.equal(fieldFeedback(tree, 'confirmPassword').props.id, input.props['aria-describedby'])
  assert.equal(
    fieldFeedback(tree, 'confirmPassword').props.children.props.error.key,
    'passwordMismatch',
  )
  assert.ok(notifications.every((item) => item.error === undefined))
  values.set('confirmPassword', 'new-password')
  failure = new RequestFailure('network')
  await submit(tree)
  tree = render(AccountPage)
  assert.equal(notifications.find((item) => item.id === 'password').error.key, 'network')
  assert.equal(fieldFeedback(tree, 'confirmPassword').props.children, undefined)
  assert.equal(
    find(tree, (node) => node.props.id === 'password'),
    undefined,
  )
  assert.deepEqual(requests, ['password'])
})

test('password form starts expanded and cancel clears feedback without hiding controls', async (t) => {
  setup(t)
  auth = { status: 'ready' }
  let tree = render(AccountPage)
  assert.ok(find(tree, (node) => node.props.id === 'current-password'))
  assert.equal(
    find(tree, (node) => node.props.id === 'password-toggle'),
    undefined,
  )
  values.set('newPassword', 'new-password')
  values.set('confirmPassword', 'other-password')
  await submit(tree)
  tree = render(AccountPage)
  assert.equal(
    find(tree, (node) => node.props.id === 'confirm-new-password').props['aria-invalid'],
    true,
  )
  find(tree, (node) => node.props.id === 'password-cancel').props.onClick()
  tree = render(AccountPage)
  assert.ok(find(tree, (node) => node.props.id === 'current-password'))
  assert.equal(
    find(tree, (node) => node.props.id === 'confirm-new-password').props['aria-invalid'],
    false,
  )
  assert.deepEqual(requests, [])
})

test('successful password change keeps the existing sign-in redirect', async (t) => {
  setup(t)
  auth = { status: 'ready' }
  values.set('currentPassword', 'old-password')
  values.set('newPassword', 'new-password')
  values.set('confirmPassword', 'new-password')
  await submit(render(AccountPage))
  assert.deepEqual(requests, ['password'])
  assert.deepEqual(navigations, ['/login?passwordChanged=1'])
})

test('logout failure uses a notification and never marks the password field invalid', async (t) => {
  setup(t)
  auth = { status: 'ready' }
  failure = new RequestFailure('network')
  const tree = render(AccountPage)
  find(
    tree,
    (node) => node.props.onClick && node.props.busyLabel === 'Translated action',
  ).props.onClick()
  for (let i = 0; i < 20; i++) await Promise.resolve()
  const failed = render(AccountPage)
  assert.equal(notifications.find((item) => item.id === 'logout').error.key, 'network')
  assert.equal(
    find(failed, (node) => node.props.id === 'confirm-new-password').props['aria-invalid'],
    false,
  )
  assert.equal(
    find(failed, (node) => node.props.id === 'logout'),
    undefined,
  )
})

test('session recovery failure leaves login usable without an inline notice or retry action', async (t) => {
  setup(t)
  auth = { status: 'error', error: { kind: 'local', key: 'network' } }
  const tree = render(AuthPage, { mode: 'login' })
  assert.ok(find(tree, (node) => node.type === 'form'))
  assert.equal(
    find(tree, (node) => node.props.id === 'session'),
    undefined,
  )
  assert.equal(
    find(tree, (node) => node.props.children === '重试恢复'),
    undefined,
  )
  await submit(await enterPasswordStep())
  assert.deepEqual(requests, ['authenticate'])
})

test('protected route sends a failed recovery to login and preserves the return destination', (t) => {
  setup(t)
  auth = { status: 'error', error: { kind: 'local', key: 'network' } }
  const tree = render(Protected, { children: 'Protected account content' })
  assert.equal(tree.props.to, '/login?returnTo=%2Faccount')
  assert.equal(tree.props.replace, true)
})

test('protected routes wait for the user and resume the saved onboarding step', (t) => {
  setup(t)
  auth = { status: 'ready' }
  location = { pathname: '/membership', search: '?tab=current', hash: '#details' }
  assert.notEqual(render(Protected, { children: 'private' }), 'private')
  currentUser = { error: { kind: 'local', key: 'network' } }
  assert.equal(render(Protected, { children: 'private' }), null)
  currentUser = { user: { onboardingStep: 'IDENTITY' } }
  assert.equal(
    render(Protected, { children: 'private' }).props.to,
    '/welcome?step=identity&returnTo=%2Fmembership%3Ftab%3Dcurrent%23details',
  )
  currentUser.user.onboardingStep = 'BODY'
  assert.equal(
    render(Protected, { children: 'private' }).props.to,
    '/welcome?step=body&returnTo=%2Fmembership%3Ftab%3Dcurrent%23details',
  )
  assert.equal(render(Protected, { children: 'welcome', allowOnboarding: true }), 'welcome')
  currentUser.user.onboardingStep = 'COMPLETED'
  assert.equal(render(Protected, { children: 'private' }), 'private')
})

test('welcome recovery uses the logo transition until the session and user are ready', (t) => {
  setup(t)
  const previousDocument = globalThis.document
  globalThis.document = { documentElement: { hasAttribute: () => false } }
  try {
    auth = { status: 'loading' }
    assert.equal(render(Protected, { children: 'welcome', allowOnboarding: true }), null)
    assert.equal(navigationTransitions, 1)
    auth = { status: 'ready' }
    assert.equal(render(Protected, { children: 'welcome', allowOnboarding: true }), null)
    currentUser = { user: { onboardingStep: 'BODY' } }
    assert.equal(render(Protected, { children: 'welcome', allowOnboarding: true }), 'welcome')
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})

test('welcome recovery reuses an existing startup screen', (t) => {
  setup(t)
  const previousDocument = globalThis.document
  globalThis.document = { documentElement: { hasAttribute: () => true } }
  try {
    auth = { status: 'loading' }
    assert.equal(render(Protected, { children: 'welcome', allowOnboarding: true }), null)
    assert.equal(navigationTransitions, 0)
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})

for (const mode of ['login', 'register']) {
  test(`${mode} uses the expected destination after success`, async (t) => {
    setup(t)
    values.set('password', 'valid-password')
    values.set('confirmPassword', 'valid-password')
    await submit(await enterPasswordStep(mode))
    assert.deepEqual(navigations, [
      mode === 'register' ? '/welcome?step=identity&returnTo=%2Fhome' : '/home',
    ])
    auth = { status: 'ready' }
    assert.equal(render(AuthPage, { mode }).props.to, '/home')
  })
}

for (const [destination, expected] of [
  ['/membership?tab=current', '/membership?tab=current'],
  ['/', '/'],
  ['https://example.com', '/home'],
  ['//example.com', '/home'],
  ['/\\example.com', '/home'],
  ['/login', '/home'],
  ['/register?returnTo=/', '/home'],
  ['/home\n', '/home'],
]) {
  test(`authentication returns safely from ${JSON.stringify(destination)}`, async (t) => {
    setup(t)
    location.search = '?returnTo=' + encodeURIComponent(destination)
    await submit(await enterPasswordStep())
    assert.deepEqual(navigations, [expected])
    auth = { status: 'ready' }
    assert.equal(render(AuthPage, { mode: 'login' }).props.to, expected)
  })
}

test('authenticated home requires login, waits for restoration and opens once ready', (t) => {
  setup(t)
  const previousDocument = globalThis.document
  globalThis.document = { documentElement: { hasAttribute: () => false } }
  try {
    location = { pathname: '/home', search: '' }
    const props = { children: 'Account home' }
    assert.equal(render(Protected, props).props.to, '/login?returnTo=%2Fhome')
    auth = { status: 'loading' }
    assert.equal(render(Protected, props).props.to, undefined)
    auth = { status: 'ready' }
    currentUser = { user: { onboardingStep: 'COMPLETED' } }
    assert.equal(render(Protected, props), 'Account home')
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})

test('password changes show one localized success notification on the login page', (t) => {
  setup(t)
  location = { pathname: '/login', search: '?passwordChanged=1' }
  render(AuthPage, { mode: 'login' })
  render(AuthPage, { mode: 'login' })
  assert.equal(shown.length, 1)
  assert.equal(shown[0].id, 'password-changed')
  assert.equal(shown[0].tone, 'success')
  assert.equal(shown[0].title.props.ns, 'auth')
})

test('AI settings category restores from hash and participates in keyboard navigation', (t) => {
  setup(t)
  auth = { status: 'ready' }
  location.hash = '#ai'
  const tree = render(AccountPage)
  const tab = find(tree, (node) => node.props.id === 'tab-ai')
  assert.equal(tab.props['aria-selected'], true)
  assert.equal(find(tree, (node) => node.props.id === 'panel-ai').props.inert, false)
  const previousDocument = globalThis.document
  globalThis.document = {
    getElementById: () => ({
      focus() {},
    }),
  }
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  })
  tab.props.onKeyDown({
    key: 'Home',
    preventDefault() {},
  })
  assert.ok(navigations.length > 0)
})
