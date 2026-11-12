import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'
import { replyChannel, replyKey, setReplyOwner } from '../src/shared/jio/replyMessages.ts'
import { createChatTextBatch } from '../src/pages/training/chatTextBatch.ts'

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return { format: 'module', shortCircuit: true, source: 'export default {}' }
    if (url.endsWith('/toastContext.ts'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const useToast = () => ({showError() {}})',
      }
    return nextLoad(url, context)
  },
})
let slots = [],
  cursor = 0,
  cleanups = []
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
    useSyncExternalStore: (_, get) => get(),
    useEffect: (effect) => {
      const cleanup = effect()
      if (cleanup) cleanups.push(cleanup)
    },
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
  },
})
const preferences = await import('../src/shared/jio/outputPreferences.ts')
const { JioProcess } = await import('../src/pages/training/JioProcess.tsx')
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
  const body = channel.getText()
  channel.publish('', 'STREAMING', true, {
    revision: 3,
    reasoning: { ...reasoning, text: '先核对历史' },
  })
  assert.equal(channel.getText(), body)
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
  const delivered = []
  const batch = createChatTextBatch((event) => delivered.push(event))
  batch.push({
    kind: 'TEXT',
    data: { entryId: 'entry', streamState: 'STREAMING', revision: 3, reasoning },
  })
  batch.push({
    kind: 'TEXT',
    data: { entryId: 'entry', streamState: 'STREAMING', revision: 2, reasoning },
  })
  batch.flush()
  assert.equal(delivered[0].data.revision, 3)
  batch.dispose()
})

test('saved output preferences send only output and ignore late responses after account changes', async () => {
  globalThis.document = { hidden: false }
  globalThis.window = { addEventListener() {}, removeEventListener() {} }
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
