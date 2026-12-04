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
      t: (select) =>
        select({
          reasoningActive: '正在思考',
          reasoningComplete: '思考已完成',
          reasoningInterrupted: '思考已中断',
          reasoningSummary: '思考摘要',
        }),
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

test('process defaults, completion, history and manual choices follow independent preferences', () => {
  for (const expandReasoning of [false, true])
    for (const autoCollapse of [false, true]) {
      slots = []
      output({ expandReasoning, expandTools: false, autoCollapse })
      assert.equal(
        render({ running: true, expand: expandReasoning }).props['aria-expanded'],
        expandReasoning,
      )
      assert.equal(
        render({ running: false, expand: expandReasoning }).props['aria-expanded'],
        expandReasoning && !autoCollapse,
      )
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

test('JioReasoning settles streaming reasoning once following content arrives while preserving interruptions', () => {
  const renderReasoning = (props) => {
    slots = []
    cursor = 0
    return JioReasoning({
      reasoning: { text: '正在分析训练记录', kind: 'THINKING', state: 'STREAMING' },
      ...props,
    })
  }
  const activeTree = renderReasoning({ settled: false })
  assert.equal(activeTree.props.running, true)
  const settledTree = renderReasoning({ settled: true })
  assert.equal(settledTree.props.running, false)
  assert.ok(JSON.stringify(settledTree.props.title).includes('思考已完成'))
  const interruptedTree = renderReasoning({ settled: true, interrupted: true })
  assert.equal(interruptedTree.props.running, false)
  assert.ok(JSON.stringify(interruptedTree.props.title).includes('思考已中断'))
})
