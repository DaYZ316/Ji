import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import commonZh from '../src/shared/i18n/locales/zh-CN.ts'
import commonEn from '../src/shared/i18n/locales/en.ts'
import { ApiError, errorDedupeKey, errorTone } from '../src/shared/api/errors.ts'
import { createToastStore } from '../src/shared/ui/toast/toastStore.ts'

let previous
let effect
let api
let language = 'zh-CN'
const resources = { 'zh-CN': commonZh, en: commonEn }
mock.module('react', {
  namedExports: {
    ...React,
    useRef: () => previous,
    useEffect: (callback) => {
      effect = callback
    },
    useContext: () => api,
  },
})
mock.module('react-i18next', {
  namedExports: { useTranslation: () => ({ t: (selector) => selector(resources[language]) }) },
})
mock.module('../src/shared/i18n/i18n.ts', { namedExports: { getLocale: () => language } })
const { useErrorNotification } = await import('../src/shared/ui/toast/useErrorNotification.ts')
const { ErrorText } = await import('../src/shared/ui/ErrorText.tsx')

function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const store = createToastStore()
  store.start()
  previous = { current: undefined }
  language = 'zh-CN'
  const shown = []
  api = {
    ...store,
    showError: (options) => {
      shown.push(options)
      return store.show({
        id: options.id,
        dedupeKey: errorDedupeKey(options.error, options.context),
        title: options.error,
        tone: errorTone(options.error),
      })
    },
  }
  t.after(() => store.clear())
  return { store, shown }
}

function render(error) {
  useErrorNotification('session', error)
  effect()
}

test('capacity errors keep a bounded retry delay without becoming unknown outcomes', () => {
  const error = new ApiError(
    429,
    { code: 'AI_STREAM_LIMIT', detail: '稍后重连' },
    'zh-CN',
    false,
    5,
  )
  assert.equal(error.retryAfterSeconds, 5)
  assert.equal(
    errorTone({ kind: 'server', message: error.message, locale: 'zh-CN', code: error.code }),
    'error',
  )
  assert.equal(new ApiError(503, {}, 'zh-CN', false, -1).retryAfterSeconds, 0)
  assert.equal(new ApiError(503, {}, 'zh-CN', false, 999).retryAfterSeconds, 300)
})

test('one recovery failure notifies once across rerenders, StrictMode effects and language changes', (t) => {
  const { shown } = setup(t)
  const error = { kind: 'local', key: 'network' }
  render(undefined)
  render(error)
  effect()
  render(error)
  language = 'en'
  render(error)
  assert.equal(shown.length, 1)
  assert.equal(shown[0].error, error)
})

test('empty error states stay quiet; clearing a failure dismisses it and a new attempt notifies again', (t) => {
  const { store, shown } = setup(t)
  render(undefined)
  render(undefined)
  assert.equal(shown.length, 0)
  render({ kind: 'local', key: 'unavailable' })
  render(undefined)
  assert.equal(store.getSnapshot()[0].open, false)
  render({ kind: 'local', key: 'unavailable' })
  assert.equal(shown.length, 2)
  assert.equal(store.getSnapshot().length, 1)
  assert.equal(store.getSnapshot()[0].open, true)
})

test('expired errors stay dismissed across rerenders without a page details action', (t) => {
  const { store, shown } = setup(t)
  const error = { kind: 'server', message: 'Original server message', locale: 'en' }
  render(error)
  t.mock.timers.tick(8000)
  t.mock.timers.tick(120)
  assert.equal(store.getSnapshot().length, 0)
  render(error)
  assert.equal(shown.length, 1)
  assert.equal(store.getSnapshot().length, 0)
})

test('local errors follow the current language and server text retains its response language', () => {
  const local = { kind: 'local', key: 'passwordMismatch' }
  language = 'zh-CN'
  assert.match(
    renderToStaticMarkup(React.createElement(ErrorText, { error: local })),
    /两次|不一致/,
  )
  language = 'en'
  assert.match(
    renderToStaticMarkup(React.createElement(ErrorText, { error: local })),
    /Passwords don’t match/,
  )
  assert.equal(
    renderToStaticMarkup(
      React.createElement(ErrorText, {
        error: { kind: 'server', message: '服务端原文', locale: 'zh-CN' },
      }),
    ),
    '<span lang="zh-CN">服务端原文</span>',
  )
})

test('changing language does not reset an existing warning countdown', (t) => {
  const { store, shown } = setup(t)
  const error = { kind: 'local', key: 'unknownOutcome' }
  render(error)
  assert.equal(store.getSnapshot()[0].tone, 'warning')
  t.mock.timers.tick(4000)
  language = 'en'
  render(error)
  assert.equal(shown.length, 1)
  t.mock.timers.tick(4000)
  t.mock.timers.tick(120)
  assert.equal(store.getSnapshot().length, 0)
})

test('same errors from distinct callers deduplicate via errorDedupeKey', (t) => {
  const { store } = setup(t)
  const timeoutError = { kind: 'local', key: 'timeout' }
  api.showError({ id: 'nutrition:daily', error: timeoutError })
  api.showError({ id: 'nutrition:profile', error: timeoutError })
  api.showError({ id: 'nutrition:templates', error: timeoutError })
  assert.equal(store.getSnapshot().length, 1)

  // Different error keys or server messages are not merged together.
  assert.notEqual(
    errorDedupeKey({ kind: 'local', key: 'timeout' }),
    errorDedupeKey({ kind: 'local', key: 'network' }),
  )
  assert.notEqual(
    errorDedupeKey({ kind: 'local', key: 'unknownOutcome' }),
    errorDedupeKey({ kind: 'local', key: 'unknownOutcome' }, 'save'),
  )
  assert.equal(
    errorDedupeKey({ kind: 'server', message: '参数错误', locale: 'zh-CN', code: 'INVALID' }),
    errorDedupeKey({ kind: 'server', message: ' 参数错误 ', locale: 'zh-CN', code: 'OTHER' }),
  )
  assert.notEqual(
    errorDedupeKey({ kind: 'server', message: '用户名无效', locale: 'zh-CN', code: 'INVALID' }),
    errorDedupeKey({ kind: 'server', message: '密码无效', locale: 'zh-CN', code: 'INVALID' }),
  )
  assert.equal(
    errorDedupeKey({ kind: 'local', key: 'minLength', values: { min: 8, field: 'password' } }),
    errorDedupeKey({ kind: 'local', key: 'minLength', values: { field: 'password', min: 8 } }),
  )
})
