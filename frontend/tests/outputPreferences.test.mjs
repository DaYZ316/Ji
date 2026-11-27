import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'
import { replyChannel, replyKey, setReplyOwner } from '../src/shared/jio/replyMessages.ts'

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
      [
        '/JioMarkdown.tsx',
        '/ArrowIcon.tsx',
        '/Button.tsx',
        '/LocalizedText.tsx',
        '/JioArtifact.tsx',
        '/JioAdvice.tsx',
        '/AgentQuestions.tsx',
        '/PlanEditor.tsx',
      ].some((suffix) => pathname.endsWith(suffix))
    ) {
      const name = pathname.slice(pathname.lastIndexOf('/') + 1, -4)
      return {
        format: 'module',
        shortCircuit: true,
        source: `export function ${name}(props) { return props?.children ?? null }`,
      }
    }
    if (pathname.endsWith('/JioWeeklyPlanPreview.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'export function JioWeeklyPlanPreview() { return null }\nexport function JioWeeklyScheduleSnapshot() { return null }',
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
          toolGroup: '工具已调用',
          toolProgress: '工具进度',
          toolUnknown: '未知工具',
          toolContinue: '继续',
          toolNames: { profile_get: '读取档案' },
          toolStates: { NEW: '执行中', SUCCEEDED: '已完成', WAITING: '待确认', CLIENT: '待确认' },
          toolFailure: {},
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
  trustLevel: 'CONFIRM',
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
const { AgentToolPanel } = await import('../src/pages/training/AgentToolPanel.tsx')

function render(props) {
  cursor = 0
  return JioProcess({ title: '思考', children: '实际内容', ...props }).props.children[0]
}

function output(value) {
  preferences.acceptAgentPreferences({ trustLevel: 'CONFIRM', version: 100, output: value })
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

test('reasoning growth and stale replay use source revisions even with an empty answer', () => {
  setReplyOwner('reasoning-owner')
  const channel = replyChannel(replyKey('task', 'entry'))
  const reasoning = { text: '先核对', kind: 'SUMMARY', state: 'STREAMING' }
  channel.publish('', 'STREAMING', true, { revision: 2, reasoning })
  channel.publish('', 'STREAMING', true, {
    revision: 3,
    reasoning: { ...reasoning, text: '先核对历史' },
  })
  channel.publish('', 'STREAMING', false, { revision: 1, reasoning })
  assert.equal(channel.get().reasoning.text, '先核对历史')
  channel.publish('答案', 'COMPLETE', false, {
    revision: 4,
    reasoning: { ...reasoning, text: '先核对历史', state: 'COMPLETE' },
  })
  channel.publish('', 'STREAMING', true, { revision: 3, reasoning })
  assert.equal(channel.get().text, '答案')
  setReplyOwner('other-owner')
  assert.equal(channel.get(), undefined)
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
  respond = async () => ({ trustLevel: 'CONFIRM', version: 0, output: preferences.defaultOutput })
  preferences.useAgentPreferencesSession('second')
  finishOld({ trustLevel: 'CONFIRM', version: 99, output: next })
  await pending
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(preferences.useOutputPreferences(), preferences.defaultOutput)
  cleanups.forEach((cleanup) => cleanup())
  cleanups = []
  assert.deepEqual(preferences.useOutputPreferences(), preferences.defaultOutput)
})

function find(node, predicate) {
  if (!React.isValidElement(node)) return
  if (predicate(node)) return node
  for (const child of React.Children.toArray(node.props.children)) {
    const result = find(child, predicate)
    if (result) return result
  }
}

function createWindowBus() {
  const listeners = new Map()
  return {
    addEventListener(type, fn) {
      let set = listeners.get(type)
      if (!set) {
        set = new Set()
        listeners.set(type, set)
      }
      set.add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    dispatchEvent(event) {
      listeners.get(event.type)?.forEach((fn) => fn(event))
    },
  }
}

test('replyChannel keeps terminal or longer streaming reasoning from regressing', () => {
  setReplyOwner('reasoning-guard-owner')
  const channel = replyChannel(replyKey('task', 'entry-guard'))
  channel.publish('', 'STREAMING', true, {
    reasoning: { text: '第一步排查问题', kind: 'THINKING', state: 'STREAMING' },
  })
  channel.publish('', 'STREAMING', false, {
    reasoning: { text: '第一步', kind: 'THINKING', state: 'STREAMING' },
  })
  assert.equal(channel.get().reasoning.text, '第一步排查问题')
  channel.publish('', 'STREAMING', true, {
    reasoning: { text: '第一步排查问题', kind: 'THINKING', state: 'COMPLETE' },
  })
  channel.publish('', 'STREAMING', true, {
    reasoning: { text: '第一步排查问题，继续', kind: 'THINKING', state: 'STREAMING' },
  })
  assert.equal(channel.get().reasoning.state, 'COMPLETE')
  assert.equal(channel.get().reasoning.text, '第一步排查问题')
  setReplyOwner('')
})

test('JioReasoning settles streaming reasoning once following content arrives while preserving interruptions', () => {
  setReplyOwner('reasoning-render-owner')
  const renderReasoning = (props) => {
    slots = []
    cursor = 0
    return JioReasoning({
      taskId: 'task-1',
      entryId: 'entry-1',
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
  setReplyOwner('')
})

test('AgentToolPanel reloads tools on TOOLS stream events without a version bump and clears running when settled', async () => {
  const bus = createWindowBus()
  globalThis.document = {
    hidden: false,
    visibilityState: 'visible',
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.window = bus
  slots = []
  cleanups = []
  requests = []
  let serverTools = [
    {
      id: 'tool-1',
      operationId: 'op-1',
      assistantEntryId: 'entry-1',
      name: 'profile_get',
      state: 'NEW',
      arguments: '{}',
      revision: 0,
      createdAt: '2026-11-27T00:00:00Z',
    },
  ]
  respond = async () => serverTools
  let rendered
  const task = {
    id: 'task-1',
    version: 1,
    processing: true,
    lastTurnOperationId: 'op-1',
    status: 'OPEN',
    displayState: 'GENERATING',
    agent: true,
    questions: [],
  }
  const renderPanel = (settled = false) => {
    cursor = 0
    return AgentToolPanel({
      task,
      active: true,
      disabled: false,
      run: async () => undefined,
      children: (renderTools) => {
        rendered = renderTools('entry-1', undefined, settled)
        return rendered
      },
    })
  }
  renderPanel(false)
  await new Promise((resolve) => setImmediate(resolve))
  renderPanel(false)
  assert.equal(requests.length, 1)
  assert.equal(find(rendered, (n) => n.type === JioProcess).props.running, true)
  assert.equal(find(rendered, (n) => n.type === 'strong').props['data-running-text'], true)

  // Once a later entry settles this step, old NEW tools no longer highlight even before fetch finishes.
  renderPanel(true)
  assert.equal(find(rendered, (n) => n.type === JioProcess).props.running, false)
  assert.equal(find(rendered, (n) => n.type === 'strong').props['data-running-text'], undefined)

  // A TOOLS SSE event refreshes /tools even when task.version stays unchanged.
  serverTools = [{ ...serverTools[0], state: 'SUCCEEDED' }]
  bus.dispatchEvent(
    new CustomEvent('ji:jio-stream', {
      detail: { kind: 'TOOLS', taskId: 'task-1', cursor: '1', operationId: 'op-1', data: {} },
    }),
  )
  await new Promise((resolve) => setTimeout(resolve, 160))
  await new Promise((resolve) => setImmediate(resolve))
  renderPanel(false)
  assert.equal(requests.length, 2)
  assert.equal(find(rendered, (n) => n.type === JioProcess).props.running, false)
  assert.equal(find(rendered, (n) => n.type === 'strong').props['data-running-text'], undefined)
  slots.forEach((slot) => slot?.cleanup?.())
  slots = []
  cleanups = []
})
