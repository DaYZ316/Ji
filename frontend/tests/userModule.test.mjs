import usersFeedback from '../src/pages/users/locales/feedback.zh-CN.ts'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'
import { ApiError, describeError, RequestFailure } from '../src/shared/api/errors.ts'
import account from '../src/pages/account/locales/zh-CN.ts'
import users from '../src/pages/users/locales/zh-CN.ts'
import exercises from '../src/pages/exercises/locales/zh-CN.ts'
import common from '../src/shared/i18n/locales/zh-CN.ts'
import training from '../src/pages/training/locales/zh-CN.ts'

let slots = []
let cursor = 0
let effects = []
let requests = []
let notifications = []
let shown = []
let busy = []
let nicknames = []
let failure
let deferred
let languagePersistence
let appliedLanguages = []
let auth = { status: 'ready' }
if (!globalThis.window) globalThis.window = new EventTarget()
const initial = {
  nickname: null,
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
}
mock.module('../src/shared/i18n/i18n.ts', {
  namedExports: {
    getLocale: () => 'zh-CN',
    setLocale: async (locale, persist) => appliedLanguages.push({ locale, persist }),
    bindLocalePersistence: (save) => {
      languagePersistence = save
      return () => {
        languagePersistence = undefined
      }
    },
    i18n: { t: (select) => select(common) },
  },
})
const user = {
  id: 'user-id',
  username: 'test_user',
  nickname: null,
  status: 'ACTIVE',
  role: 'USER',
  createdAt: '2026-10-26T00:00:00Z',
  latestStatusChange: null,
}
let detail
const editHoverRef = { current: null }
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
    // The profile workspace has completed its entrance before editing is available.
    useContext: () => true,
    useState(initialValue) {
      const index = cursor++
      if (!Object.hasOwn(slots, index))
        slots[index] = typeof initialValue === 'function' ? initialValue() : initialValue
      return [
        slots[index],
        (value) => {
          slots[index] = typeof value === 'function' ? value(slots[index]) : value
        },
      ]
    },
    useRef(initialValue) {
      const index = cursor++
      if (!Object.hasOwn(slots, index)) slots[index] = { current: initialValue }
      return slots[index]
    },
    useCallback: (callback) => callback,
    useEffect(create, deps) {
      const index = cursor++
      const previous = slots[index]
      if (previous && deps.every((value, i) => value === previous.deps[i])) return
      effects.push(() => {
        previous?.cleanup?.()
        slots[index] = { deps, cleanup: create() }
      })
    },
  },
})
mock.module('react-i18next', {
  namedExports: {
    useTranslation: (namespace) => ({
      t: (select, values = {}) =>
        select({ account, users, exercises, common, training }[namespace]).replace(
          /\{\{(\w+)\}\}/g,
          (_, key) => values[key],
        ),
    }),
  },
})
mock.module('react-router', {
  namedExports: {
    Link: 'a',
    NavLink: 'a',
    Route: 'div',
    Routes: 'div',
    useParams: () => ({ id: 'user-id' }),
    useLocation: () => ({ pathname: '/account' }),
    useNavigate: () => () => {},
    useNavigationType: () => 'PUSH',
  },
})
mock.module('../src/shared/auth/useAuth.ts', { namedExports: { useAuth: () => auth } })
mock.module('../src/shared/lib/preferences.ts', {
  namedExports: { usePreferences: () => ({ theme: 'light' }) },
})
mock.module('../src/shared/layout/useCircleHover.ts', {
  namedExports: { useCircleHover: () => ({ ref: editHoverRef }) },
})
mock.module('../src/shared/auth/currentUser.ts', {
  namedExports: {
    CurrentUser: React.createContext({}),
    useCurrentUser: () => ({ user, updateNickname: (value) => nicknames.push(value) }),
  },
})
mock.module('../src/shared/ui/toast/toastContext.ts', {
  namedExports: {
    useToast: () => ({
      dismiss() {},
      show: (value) => shown.push(value),
    }),
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: { useErrorNotification: (id, error) => notifications.push({ id, error }) },
})
mock.module('../src/shared/ui/startup/useStartupTask.ts', {
  namedExports: {
    useStartupTask() {},
  },
})
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError,
    describeError,
    requestJson: async (path, options = {}) => {
      requests.push({ path, ...options })
      if (options.method) {
        if (deferred) return deferred
        if (failure) throw failure
        return path.includes('/admin/')
          ? { ...detail, user: { ...detail.user, status: JSON.parse(options.body).status } }
          : { ...JSON.parse(options.body), updatedAt: '2026-10-26T01:00:00Z' }
      }
      if (path === '/api/v1/users/me') return user
      if (path.includes('/admin/users/')) return detail
      if (path.includes('/admin/users?'))
        return { items: [], totalElements: 0, totalPages: 0, page: 0, size: 10 }
      return initial
    },
  },
})
const { ProfileEditor } = await import('../src/pages/account/ProfileEditor.tsx')
const { UserDetailPage } = await import('../src/pages/users/UserDetailPage.tsx')
const { UsersPage } = await import('../src/pages/users/UsersPage.tsx')
const { CurrentUserProvider } = await import('../src/app/providers/CurrentUserProvider.tsx')
const { saveProfile } = await import('../src/pages/account/api.ts')
const { getUsers } = await import('../src/pages/users/api.ts')

function reset() {
  editHoverRef.current = null
  for (const slot of slots) slot?.cleanup?.()
  slots = []
  cursor = 0
  effects = []
  requests = []
  notifications = []
  shown = []
  busy = []
  nicknames = []
  failure = undefined
  deferred = undefined
  user.locale = null
  appliedLanguages = []
  auth = { status: 'ready' }
  detail = { user: { ...user }, membership: { tier: 'FREE', status: 'NONE', expiresAt: null } }
  globalThis.document = { documentElement: { style: { overflow: '' } } }
}

function render(component, props = {}) {
  cursor = 0
  notifications = []
  const tree = component(props)
  const dialog = byId(tree, 'profile-editor')
  if (dialog && !dialog.props.ref.current)
    dialog.props.ref.current = {
      open: false,
      showModal() {
        this.open = true
      },
      close() {
        this.open = false
      },
    }
  return tree
}

async function flush() {
  for (const effect of effects.splice(0)) effect()
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

function find(node, predicate) {
  if (!React.isValidElement(node)) return undefined
  if (predicate(node)) return node
  for (const child of React.Children.toArray(node.props.children)) {
    const found = find(child, predicate)
    if (found) return found
  }
}

function fieldFeedback(tree, name) {
  const node = find(
    tree,
    (element) => element.type.name === 'FieldFeedback' && element.props.name === name,
  )
  return node ? node.type(node.props) : null
}

const byId = (tree, id) => find(tree, (node) => node.props.id === id)

function inner(component, name) {
  return find(component(), (node) => node.type.name === name).type
}

const profileProps = {
  disabled: false,
  onBusyChange: (value) => busy.push(value),
  accountSummary: null,
  onReadyChange() {},
}

async function profile(edit = true) {
  render(ProfileEditor, profileProps)
  await flush()
  if (edit) {
    byId(render(ProfileEditor, profileProps), 'profile-edit').props.onClick()
  }
  return render(ProfileEditor, profileProps)
}

async function submit(tree) {
  find(tree, (node) => node.type === 'form').props.onSubmit({
    preventDefault() {},
  })
  await flush()
}

test('profile submits only editable fields, preserves optional nulls and updates the nickname context', async () => {
  reset()
  let tree = await profile()
  byId(tree, 'profile-nickname').props.onChange({ target: { value: '新昵称' } })
  tree = render(ProfileEditor, profileProps)
  byId(tree, 'profile-heightCm').props.onValueChange('180.5')
  await submit(render(ProfileEditor, profileProps))
  assert.deepEqual(JSON.parse(requests.at(-1).body), {
    nickname: '新昵称',
    email: null,
    gender: null,
    birthDate: null,
    heightCm: 180.5,
    weightKg: null,
    trainingGoal: null,
    trainingExperience: null,
    trainingLocation: null,
    trainingLimitations: null,
  })
  assert.deepEqual(nicknames, ['新昵称'])
  assert.deepEqual(busy, [true, false])
  assert.equal(shown[0].tone, 'success')
  tree = render(ProfileEditor, profileProps)
  await flush()
  assert.equal(byId(tree, 'profile-editor').props.ref.current.open, false)
  assert.equal(byId(tree, 'profile-edit').props['aria-expanded'], false)
  const height = find(
    tree,
    (node) => node.type.name === 'MeasurementReading' && node.props.unit === 'cm',
  )
  assert.equal(height.props.value, 180.5)
  await saveProfile({ ...initial, nickname: null, role: 'ADMIN' })
  assert.equal(JSON.parse(requests.at(-1).body).role, undefined)
  assert.equal(JSON.parse(requests.at(-1).body).updatedAt, undefined)
})

test('profile failure retains entered values, maps field feedback and cancel restores the saved draft', async () => {
  reset()
  let tree = await profile()
  byId(tree, 'profile-nickname').props.onChange({ target: { value: '保留输入' } })
  failure = new ApiError(400, { fields: { nickname: '昵称无效' } })
  await submit(render(ProfileEditor, profileProps))
  tree = render(ProfileEditor, profileProps)
  assert.equal(byId(tree, 'profile-nickname').props.value, '保留输入')
  assert.equal(byId(tree, 'profile-nickname').props['aria-describedby'], 'field-error-nickname')
  assert.equal(fieldFeedback(tree, 'nickname').props.children.props.error.message, '昵称无效')
  failure = new RequestFailure('network')
  await submit(tree)
  tree = render(ProfileEditor, profileProps)
  assert.equal(notifications.at(-1).error.key, 'network')
  assert.equal(byId(tree, 'profile-nickname').props.value, '保留输入')
  byId(tree, 'profile-cancel').props.onClick()
  tree = render(ProfileEditor, profileProps)
  await flush()
  assert.equal(byId(tree, 'profile-editor').props.ref.current.open, false)
  byId(tree, 'profile-edit').props.onClick()
  assert.equal(byId(render(ProfileEditor, profileProps), 'profile-nickname').props.value, '')
  assert.equal(requests.filter((request) => request.method).length, 2)
})

test('profile displays unfilled measurements as zero with tapes and restores focus after editing', async () => {
  reset()
  let tree = await profile(false)
  assert.equal(byId(tree, 'profile-editor').props.ref.current.open, false)
  let unsetReadings = 0
  let zeroReadings = 0
  let zeroTapes = 0
  find(tree, (node) => {
    if (node.type === 'dd' && find(node, (child) => child.props.children === account.profile.unset))
      unsetReadings++
    if (node.props.className === 'figure' && node.props.children === '0') zeroReadings++
    if (node.type.name === 'MeasureTape' && node.props.value === 0) zeroTapes++
    return false
  })
  assert.equal(unsetReadings, 7)
  assert.equal(zeroReadings, 2)
  assert.equal(zeroTapes, 2)
  let editorFocus = 0
  let buttonFocus = 0
  byId(tree, 'profile-edit').props.ref.current = { focus: () => buttonFocus++ }
  byId(tree, 'profile-edit').props.onClick()
  tree = render(ProfileEditor, profileProps)
  byId(tree, 'profile-nickname').props.ref.current = { focus: () => editorFocus++ }
  await flush()
  assert.equal(editorFocus, 1)
  assert.equal(byId(tree, 'profile-editor').props.ref.current.open, true)
  assert.equal(globalThis.document.documentElement.style.overflow, 'hidden')
  assert.equal(byId(tree, 'profile-edit').props['aria-expanded'], true)
  byId(tree, 'profile-cancel').props.onClick()
  render(ProfileEditor, profileProps)
  await flush()
  assert.equal(buttonFocus, 1)
  assert.equal(byId(tree, 'profile-editor').props.ref.current.open, false)
  assert.equal(globalThis.document.documentElement.style.overflow, '')
  assert.equal(requests.filter((request) => request.method).length, 0)
})

test('profile rejects duplicate submission and aborts a pending save on unmount', async () => {
  reset()
  let finish
  deferred = new Promise((resolve) => {
    finish = resolve
  })
  const tree = await profile()
  const form = find(tree, (node) => node.type === 'form')
  form.props.onSubmit({
    preventDefault() {},
  })
  form.props.onSubmit({
    preventDefault() {},
  })
  assert.equal(requests.filter((request) => request.method).length, 1)
  const signal = requests.at(-1).signal
  for (const slot of slots) slot?.cleanup?.()
  assert.equal(signal.aborted, true)
  finish(initial)
  await flush()
  assert.deepEqual(nicknames, [])
  assert.deepEqual(shown, [])
})

test('administrator confirmation shows the account, keeps failed reasons and submits once', async () => {
  reset()
  const Detail = inner(UserDetailPage, 'Detail')
  render(Detail, { id: 'user-id' })
  await flush()
  let tree = render(Detail, { id: 'user-id' })
  find(tree, (node) => node.type?.name === 'Button').props.onClick()
  tree = render(Detail, { id: 'user-id' })
  byId(tree, 'status-reason').props.onChange({ target: { value: '  测试原因  ' } })
  failure = new ApiError(400, { fields: { reason: '请填写原因' } })
  await submit(render(Detail, { id: 'user-id' }))
  tree = render(Detail, { id: 'user-id' })
  assert.equal(byId(tree, 'status-reason').props.value, '  测试原因  ')
  assert.equal(fieldFeedback(tree, 'reason').props.children.props.error.message, '请填写原因')
  failure = undefined
  let finish
  deferred = new Promise((resolve) => {
    finish = resolve
  })
  const form = find(tree, (node) => node.type === 'form')
  form.props.onSubmit({
    preventDefault() {},
  })
  form.props.onSubmit({
    preventDefault() {},
  })
  assert.equal(requests.filter((request) => request.method).length, 2)
  assert.deepEqual(JSON.parse(requests.at(-1).body), { status: 'DISABLED', reason: '测试原因' })
  finish({ ...detail, user: { ...user, status: 'DISABLED' } })
  await flush()
  assert.equal(
    find(render(Detail, { id: 'user-id' }), (node) => node.type === 'form'),
    undefined,
  )
  assert.equal(shown.at(-1).title.props.ns, 'usersFeedback')
  assert.equal(
    shown.at(-1).title.props.children((select) => select(usersFeedback)),
    '账号已停用',
  )
  reset()
  detail.user.role = 'ADMIN'
  render(Detail, { id: 'user-id' })
  await flush()
  assert.equal(
    find(render(Detail, { id: 'user-id' }), (node) => node.type?.name === 'Button'),
    undefined,
  )
})

test('status filtering resets pagination and the API preserves the selected filter', async () => {
  reset()
  const Users = inner(UsersPage, 'Users')
  let tree = render(Users)
  const results = find(tree, (node) => node.type.name === 'Results')
  results.props.setPage(3)
  tree = render(Users)
  byId(tree, 'user-status').props.onChange({ target: { value: 'DISABLED' } })
  tree = render(Users)
  const filtered = find(tree, (node) => node.type.name === 'Results')
  assert.equal(filtered.props.page, 0)
  assert.equal(filtered.props.status, 'DISABLED')
  await getUsers('test_user', 0, 'DISABLED')
  const params = new URL(requests.at(-1).path, 'http://localhost').searchParams
  assert.equal(params.get('status'), 'DISABLED')
  assert.equal(params.get('query'), 'test_user')
})

test('current-user nickname updates are immediate and stale callbacks cannot overwrite a new session', async () => {
  reset()
  render(CurrentUserProvider, { children: null })
  await flush()
  let tree = render(CurrentUserProvider, { children: null })
  const oldUpdate = tree.props.value.updateNickname
  oldUpdate('即时昵称')
  tree = render(CurrentUserProvider, { children: null })
  assert.equal(tree.props.value.user.nickname, '即时昵称')
  auth = { status: 'ready' }
  render(CurrentUserProvider, { children: null })
  await flush()
  oldUpdate('过期结果')
  tree = render(CurrentUserProvider, { children: null })
  assert.equal(tree.props.value.user.nickname, null)
})

test('account language wins on hydration and rapid changes save in order', async () => {
  reset()
  user.locale = 'en-US'
  render(CurrentUserProvider, { children: null })
  await flush()
  render(CurrentUserProvider, { children: null })
  await flush()
  assert.deepEqual(appliedLanguages, [{ locale: 'en', persist: false }])
  languagePersistence('en')
  languagePersistence('zh-CN')
  await flush()
  assert.deepEqual(
    requests
      .filter((request) => request.path.endsWith('/language'))
      .map((request) => JSON.parse(request.body).locale),
    ['en-US', 'zh-CN'],
  )
})
