import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import commonZh from '../src/shared/i18n/locales/zh-CN.ts'
import commonEn from '../src/shared/i18n/locales/en.ts'
import { createToastStore } from '../src/shared/ui/toast/toastStore.ts'

let previous
let effect
let api
let language = 'zh-CN'
const resources = { 'zh-CN': commonZh, en: commonEn }
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('ErrorNotice.module.css'))
      return { format: 'module', shortCircuit: true, source: 'export default { notice: "notice" }' }
    return nextLoad(url, context)
  },
})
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
const { ErrorNotice } = await import('../src/shared/ui/toast/ErrorNotice.tsx')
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
        title: options.title,
        description: options.error,
        tone: 'error',
      })
    },
  }
  t.after(() => store.clear())
  return { store, shown }
}

function render(error) {
  useErrorNotification('session', error, 'session')
  effect()
}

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

test('view details reopens the saved error after expiry without issuing a request', (t) => {
  const { store, shown } = setup(t)
  const error = { kind: 'server', message: 'Original server message', locale: 'en' }
  render(error)
  t.mock.timers.tick(8000)
  t.mock.timers.tick(120)
  assert.equal(store.getSnapshot().length, 0)
  const notice = ErrorNotice({ id: 'session', error, title: 'session' })
  const button = notice.props.children[1]
  assert.equal(button.props.type, 'button')
  assert.equal(button.props.children, '查看详情')
  button.props.onClick()
  assert.equal(shown.length, 2)
  assert.equal(shown[1].error, error)
  assert.equal(store.getSnapshot()[0].open, true)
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
    /passwords do not match/,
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
