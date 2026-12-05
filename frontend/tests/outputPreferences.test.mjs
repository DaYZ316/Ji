import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'

registerHooks({
  load(url, context, nextLoad) {
    const { pathname } = new URL(url)
    if (pathname.endsWith('.module.css'))
      return { format: 'module', shortCircuit: true, source: 'export default {}' }
    if (pathname.endsWith('/toastContext.ts'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const useToast = () => ({showError() {}})',
      }
    if (
      ['/JioMarkdown.tsx', '/ArrowIcon.tsx', '/Button.tsx', '/LocalizedText.tsx'].some((suffix) =>
        pathname.endsWith(suffix),
      )
    ) {
      const name = pathname.slice(pathname.lastIndexOf('/') + 1, -4)
      return {
        format: 'module',
        shortCircuit: true,
        source: `export function ${name}(props) { return props?.children ?? null }`,
      }
    }
    return nextLoad(url, context)
  },
})
let slots = [],
  cursor = 0,
  cleanups = []
const changed = (old, dependencies) =>
  !old || !dependencies || dependencies.some((value, index) => old.dependencies[index] !== value)
function runEffect(effect, dependencies) {
  const index = cursor++
  const old = slots[index]
  if (changed(old, dependencies)) {
    old?.cleanup?.()
    const cleanup = effect()
    slots[index] = { cleanup, dependencies }
    if (cleanup) cleanups.push(cleanup)
  }
}
mock.module('react', {
  namedExports: {
    ...React,
    useState(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index))
        slots[index] = typeof initial === 'function' ? initial() : initial
      return [
        slots[index],
        (value) => {
          slots[index] = typeof value === 'function' ? value(slots[index]) : value
        },
      ]
    },
    useId: () => 'process-content',
    useRef(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index)) slots[index] = { current: initial }
      return slots[index]
    },
    useMemo(compute, dependencies) {
      const index = cursor++
      const old = slots[index]
      if (changed(old, dependencies)) slots[index] = { value: compute(), dependencies }
      return slots[index].value
    },
    useCallback(fn, dependencies) {
      const index = cursor++
      const old = slots[index]
      if (changed(old, dependencies)) slots[index] = { fn, dependencies }
      return slots[index].fn
    },
    useSyncExternalStore: (_, get) => get(),
    useEffect: runEffect,
    useLayoutEffect: runEffect,
  },
})
mock.module('react-i18next', {
  namedExports: {
    useTranslation: () => ({
      t: (select, options) => {
        const value = select({
          reasoningActive: '正在思考',
          reasoningActiveDuration: '正在思考 · {{duration}}',
          reasoningComplete: '思考已完成',
          reasoningProcess: '思考过程',
          reasoningDurationSeconds: '已思考 {{seconds}} 秒',
          reasoningDurationMinutes: '已思考 {{minutes}} 分 {{seconds}} 秒',
          reasoningInterrupted: '思考已中断',
          reasoningSummary: '思考摘要',
          turnTimingSeconds: '{{seconds}} 秒',
          turnTimingMinutes: '{{minutes}} 分钟 {{seconds}} 秒',
        })
        if (!options || typeof value !== 'string') return value
        return value.replace(/\{\{(\w+)\}\}/g, (_, key) => String(options[key] ?? ''))
      },
    }),
  },
})
mock.module('react-router', {
  namedExports: {
    Link: (props) => props.children ?? null,
    useNavigate: () => () => {},
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: {
    useErrorNotification() {},
  },
})
let requests = []
let respond = async () => ({
  trustLevel: 'TRUSTED',
  version: 0,
  output: { expandReasoning: false, expandTools: false, autoCollapse: true },
})
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    describeError: (error) => error,
    requestJson: async (path, options) => {
      requests.push({ path, ...options })
      return respond(path, options)
    },
    requestEvents: async () => {},
  },
})
const preferences = await import('../src/shared/jio/outputPreferences.ts')
const { JioProcess } = await import('../src/pages/training/JioProcess.tsx')
const { JioReasoning } = await import('../src/pages/training/JioReasoning.tsx')

function render(props) {
  cursor = 0
  return JioProcess({ title: '思考', children: '实际内容', ...props }).props.children[0]
}

function output(value) {
  preferences.acceptAgentPreferences({ trustLevel: 'TRUSTED', version: 100, output: value })
}

test('process defaults, completion, history and manual choices follow independent preferences for both variants', () => {
  for (const variant of ['thought', 'card']) {
    for (const expandValue of [false, true])
      for (const autoCollapse of [false, true]) {
        slots = []
        output({ expandReasoning: expandValue, expandTools: expandValue, autoCollapse })
        assert.equal(
          render({ variant, running: true, expand: expandValue }).props['aria-expanded'],
          expandValue,
        )
        assert.equal(
          render({ variant, running: false, expand: expandValue }).props['aria-expanded'],
          expandValue && !autoCollapse,
        )
      }
  }
  slots = []
  output({ expandReasoning: false, expandTools: false, autoCollapse: true })
  render({ running: true, expand: false }).props.onClick()
  assert.equal(render({ running: false, expand: false }).props['aria-expanded'], true)
  render({ running: false, expand: false }).props.onClick()
  assert.equal(render({ running: true, expand: true }).props['aria-expanded'], false)
  slots = []
  output({ expandReasoning: true, expandTools: true, autoCollapse: false })
  assert.equal(render({ running: false, expand: true }).props['aria-expanded'], false)
  slots = []
  assert.equal(
    render({ running: false, expand: true, historical: false }).props['aria-expanded'],
    true,
  )
})

test('saved output preferences send only output and ignore late responses after account changes', async () => {
  globalThis.document = { hidden: false }
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
  }
  preferences.useAgentPreferencesSession('first')
  await new Promise((resolve) => setImmediate(resolve))
  requests = []
  respond = async (_, options) => {
    const body = JSON.parse(options.body)
    return { trustLevel: 'TRUSTED', version: body.version + 1, output: body.output }
  }
  const next = { expandReasoning: true, expandTools: false, autoCollapse: false }
  await preferences.saveOutputPreferences(next, 5, new AbortController().signal)
  const body = JSON.parse(requests[0].body)
  assert.equal(body.version, 5)
  assert.ok(body.operationId)
  assert.equal(body.trustLevel, undefined)
  assert.deepEqual(preferences.useOutputPreferences(), next)
  let finish
  respond = () =>
    new Promise((resolve) => {
      finish = resolve
    })
  const pending = preferences.refreshAgentPreferences(new AbortController().signal)
  const finishOld = finish
  cleanups.forEach((cleanup) => cleanup())
  cleanups = []
  respond = async () => ({ trustLevel: 'TRUSTED', version: 0, output: preferences.defaultOutput })
  preferences.useAgentPreferencesSession('second')
  finishOld({ trustLevel: 'TRUSTED', version: 99, output: next })
  await pending
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(preferences.useOutputPreferences(), preferences.defaultOutput)
  cleanups.forEach((cleanup) => cleanup())
  cleanups = []
  assert.deepEqual(preferences.useOutputPreferences(), preferences.defaultOutput)
})

test('JioReasoning settles streaming reasoning once following content arrives and formats duration/history/interrupted titles', () => {
  const renderReasoning = (props, reasoningOverrides = {}) => {
    slots = []
    cursor = 0
    return JioReasoning({
      reasoning: {
        text: '正在分析训练记录',
        kind: 'THINKING',
        state: 'STREAMING',
        ...reasoningOverrides,
      },
      ...props,
    })
  }
  const activeTree = renderReasoning({ settled: false })
  assert.equal(activeTree.props.running, true)
  assert.equal(activeTree.props.variant, 'thought')
  assert.equal(activeTree.props.title, '正在思考')

  const timedComplete = renderReasoning({ settled: true }, { durationMs: 4200 })
  assert.equal(timedComplete.props.running, false)
  assert.equal(timedComplete.props.title, '已思考 4 秒')

  const historicalTree = renderReasoning({ settled: true })
  assert.equal(historicalTree.props.running, false)
  assert.equal(historicalTree.props.title, '思考过程')

  const interruptedTree = renderReasoning({ settled: true, interrupted: true })
  assert.equal(interruptedTree.props.running, false)
  assert.equal(interruptedTree.props.title, '思考已中断')
})

test('JioProcess turn variant and defaultOpen respect history, autoCollapse, and manual toggles', () => {
  slots = []
  output({ expandReasoning: false, expandTools: false, autoCollapse: true })
  assert.equal(
    render({ variant: 'turn', running: false, expand: true, historical: true }).props[
      'aria-expanded'
    ],
    false,
  )
  render({ variant: 'turn', running: false, expand: true, historical: true }).props.onClick()
  assert.equal(
    render({ variant: 'turn', running: false, expand: true, historical: true }).props[
      'aria-expanded'
    ],
    true,
  )

  slots = []
  output({ expandReasoning: true, expandTools: true, autoCollapse: true })
  assert.equal(
    render({ variant: 'turn', running: false, expand: true, historical: false }).props[
      'aria-expanded'
    ],
    false,
  )

  slots = []
  output({ expandReasoning: true, expandTools: true, autoCollapse: false })
  assert.equal(
    render({ variant: 'turn', running: false, expand: true, historical: false }).props[
      'aria-expanded'
    ],
    true,
  )

  slots = []
  output({ expandReasoning: false, expandTools: false, autoCollapse: true })
  assert.equal(
    render({ variant: 'card', running: false, expand: false, historical: true, defaultOpen: true })
      .props['aria-expanded'],
    true,
  )
  render({
    variant: 'card',
    running: false,
    expand: false,
    historical: true,
    defaultOpen: true,
  }).props.onClick()
  assert.equal(
    render({ variant: 'card', running: false, expand: false, historical: true, defaultOpen: true })
      .props['aria-expanded'],
    false,
  )
})
