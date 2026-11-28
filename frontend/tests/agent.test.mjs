import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'
import {
  agentNavigationTarget,
  cancelAgentNavigation,
  canPromptAgentNavigation,
  isAgentOrigin,
  performAgentNavigation,
  registerAgentOrigin,
} from '../src/shared/jio/agentOrigins.ts'

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return { format: 'module', shortCircuit: true, source: 'export default {}' }
    return nextLoad(url, context)
  },
})
let slots = [],
  cursor = 0
mock.module('react', {
  namedExports: {
    ...React,
    useState(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index)) slots[index] = initial
      return [
        slots[index],
        (next) => {
          slots[index] = typeof next === 'function' ? next(slots[index]) : next
        },
      ]
    },
    useRef(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index)) slots[index] = { current: initial }
      return slots[index]
    },
    useEffect() {},
    useLayoutEffect() {},
  },
})
mock.module('react-i18next', {
  namedExports: {
    useTranslation: () => ({
      t: (select) =>
        select({
          questionRecommended: '推荐',
          questionOther: '其他',
          questionCustom: '自定义',
          questionSubmit: '发送回答',
          questionHint: '可直接回复',
        }),
    }),
  },
})
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    requestJson() {},
    requestEvents() {},
  },
})
const { AgentQuestions } = await import('../src/pages/training/AgentQuestions.tsx')
const { agentToolFailureOutcome, readAgentQuestions, readAgentToolOutcome } =
  await import('../src/pages/training/jioApi.ts')

function find(node, predicate) {
  if (!React.isValidElement(node)) return
  if (predicate(node)) return node
  for (const child of React.Children.toArray(node.props.children)) {
    const result = find(child, predicate)
    if (result) return result
  }
}

test('question choices keep recommendation optional, preserve custom input and submit explicit answers once', async () => {
  slots = []
  const requests = []
  let finish
  const props = {
    task: { version: 3 },
    current: true,
    disabled: false,
    questions: [
      { id: 'time', text: '练多久？', options: ['20分钟', '40分钟'], recommendedOption: '20分钟' },
    ],
    run: (...args) => {
      requests.push(args)
      return new Promise((resolve) => {
        finish = resolve
      })
    },
  }
  const render = (changes = {}) => {
    cursor = 0
    return AgentQuestions({ ...props, ...changes })
  }
  const submit = () => find(render(), (n) => n.props.type === 'submit')
  const choose = (index) => {
    const options = find(render(), (n) => n.type === 'fieldset').props.children[1].props.children
    const buttons = React.Children.toArray(options)
    find(buttons[index], (n) => n.props['aria-pressed'] !== undefined).props.onClick()
  }
  assert.equal(submit().props.disabled, true)
  render().props.onSubmit({
    preventDefault() {},
  })
  assert.equal(requests.length, 0)
  choose(2)
  find(render(), (n) => n.type === 'input').props.onChange({ target: { value: '35分钟' } })
  choose(0)
  choose(2)
  assert.equal(find(render(), (n) => n.type === 'input').props.value, '35分钟')
  assert.equal(submit().props.disabled, false)
  render().props.onSubmit({
    preventDefault() {},
  })
  render().props.onSubmit({
    preventDefault() {},
  })
  assert.equal(requests.length, 1)
  assert.equal(requests[0][2].message, '练多久？\n35分钟')
  assert.equal(requests[0][2].pendingConfirmation, undefined)
  finish(undefined)
  await Promise.resolve()
  assert.equal(find(render(), (n) => n.type === 'input').props.value, '35分钟')
  render({ current: false }).props.onSubmit({
    preventDefault() {},
  })
  assert.equal(requests.length, 1)
  assert.equal(find(render({ current: false }), (n) => n.type === 'fieldset').props.disabled, true)
  assert.equal(readAgentQuestions({ questions: props.questions })?.length, 1)
  assert.equal(
    readAgentQuestions({ questions: [{ ...props.questions[0], recommendedOption: '未知选项' }] }),
    undefined,
  )
})

test('questions without a recommendation render choices without a badge or an automatic answer', () => {
  const question = { id: 'time', text: '练多久？', options: ['20分钟', '40分钟'] }
  for (const extra of [{}, { recommendedOption: null }]) {
    slots = []
    cursor = 0
    const questions = [{ ...question, ...extra }]
    assert.deepEqual(readAgentQuestions({ questions }), questions)
    const tree = AgentQuestions({
      questions,
      task: { version: 3 },
      current: true,
      disabled: false,
      run: async () => assert.fail('an unanswered question must not submit'),
    })
    assert.equal(
      find(tree, (n) => n.type === 'span' && n.props.children === '推荐'),
      undefined,
    )
    assert.equal(
      find(tree, (n) => n.props['aria-pressed'] === true),
      undefined,
    )
    assert.equal(
      find(tree, (n) => n.type === 'span' && n.props.children === '20分钟') != null,
      true,
    )
    assert.equal(find(tree, (n) => n.props.type === 'submit').props.disabled, true)
    tree.props.onSubmit({
      preventDefault() {},
    })
  }
  for (const recommendedOption of ['', '未知选项', 20]) {
    assert.equal(readAgentQuestions({ questions: [{ ...question, recommendedOption }] }), undefined)
  }
})

test('tool failures expose only safe outcomes and choose one terminal prompt', () => {
  const task = (processing = false, displayState) => ({
    processing,
    lastTurnOperationId: 'turn',
    displayState,
  })
  const tool = (name, state, outcome, createdAt, id = name) => ({
    name,
    state,
    operationId: 'turn',
    createdAt,
    id,
    result: outcome ? { status: 'FAILED', outcome } : { status: 'SUCCEEDED' },
  })
  assert.equal(
    readAgentToolOutcome({ status: 'ERROR', code: 'AI_TOOL_VALIDATION_FAILED' }),
    undefined,
  )
  assert.equal(
    readAgentToolOutcome({ status: 'FAILED', outcome: 'AI_TOOL_REPAIR_LIMIT' }),
    undefined,
  )
  assert.equal(
    agentToolFailureOutcome([tool('profile_get', 'FAILED', 'STEP_INCOMPLETE', '1')], task()),
    undefined,
  )
  assert.equal(
    agentToolFailureOutcome([tool('ask_user', 'FAILED', 'QUESTION_UNAVAILABLE', '1')], task()),
    'QUESTION_UNAVAILABLE',
  )
  assert.equal(
    agentToolFailureOutcome(
      [
        tool('ask_user', 'SUCCEEDED', undefined, '2', 'ask-2'),
        tool('ask_user', 'FAILED', 'QUESTION_UNAVAILABLE', '1'),
      ],
      task(),
    ),
    undefined,
  )
  assert.equal(
    agentToolFailureOutcome([tool('profile_update', 'FAILED', 'WRITE_INCOMPLETE', '1')], task()),
    'WRITE_INCOMPLETE',
  )
  assert.equal(
    agentToolFailureOutcome(
      [
        tool('profile_update', 'SUCCEEDED', undefined, '2', 'write-2'),
        tool('profile_update', 'FAILED', 'WRITE_INCOMPLETE', '1'),
      ],
      task(),
    ),
    undefined,
  )
  assert.equal(
    agentToolFailureOutcome(
      [
        tool('navigate', 'FAILED', 'REPAIR_STOPPED', '2', 'repair'),
        tool('profile_update', 'FAILED', 'WRITE_INCOMPLETE', '1'),
      ],
      task(),
    ),
    'REPAIR_STOPPED',
  )
  assert.equal(
    agentToolFailureOutcome([tool('ask_user', 'FAILED', 'QUESTION_UNAVAILABLE', '1')], task(true)),
    undefined,
  )
  for (const displayState of ['WAITING', 'STOPPED', 'GENERATING']) {
    assert.equal(
      agentToolFailureOutcome(
        [tool('profile_update', 'FAILED', 'WRITE_INCOMPLETE', '1')],
        task(false, displayState),
      ),
      undefined,
    )
  }
})

test('restored history cannot navigate without an in-memory originating request', () => {
  let opened = 0
  assert.equal(isAgentOrigin('restored'), false)
  assert.equal(
    performAgentNavigation('restored', 'old-call', true, true, () => {
      opened++
      return true
    }),
    undefined,
  )
  assert.equal(opened, 0)
})
test('only an active visible initiating page executes a navigation, exactly once', () => {
  registerAgentOrigin('active-turn')
  let opened = 0
  const open = () => {
    opened++
    return true
  }
  assert.equal(performAgentNavigation('active-turn', 'active-call', false, true, open), undefined)
  assert.equal(performAgentNavigation('active-turn', 'active-call', true, false, open), undefined)
  assert.equal(performAgentNavigation('active-turn', 'active-call', true, true, open), 'SUCCEEDED')
  assert.equal(performAgentNavigation('active-turn', 'active-call', true, true, open), undefined)
  assert.equal(opened, 1)
})
test('unsaved-content cancellation and navigation failure produce truthful results without replay', () => {
  registerAgentOrigin('cancel-turn')
  assert.equal(
    performAgentNavigation('cancel-turn', 'cancel-call', true, true, () => false),
    'CANCELLED',
  )
  assert.equal(
    performAgentNavigation('cancel-turn', 'cancel-call', true, true, () => true),
    undefined,
  )
  assert.equal(
    performAgentNavigation('cancel-turn', 'failed-call', true, true, () => {
      throw new Error('router failed')
    }),
    'UNAVAILABLE',
  )
})
test('navigation prompts only on active visible originating pages and cancellation stops replay', () => {
  registerAgentOrigin('prompt-turn')
  assert.equal(canPromptAgentNavigation('restored-turn', 'prompt-call', true, true), false)
  assert.equal(canPromptAgentNavigation('prompt-turn', 'prompt-call', false, true), false)
  assert.equal(canPromptAgentNavigation('prompt-turn', 'prompt-call', true, false), false)
  assert.equal(canPromptAgentNavigation('prompt-turn', 'prompt-call', true, true), true)
  assert.equal(cancelAgentNavigation('prompt-turn', 'prompt-call'), 'CANCELLED')
  assert.equal(cancelAgentNavigation('prompt-turn', 'prompt-call'), undefined)
  assert.equal(canPromptAgentNavigation('prompt-turn', 'prompt-call', true, true), false)
  assert.equal(
    performAgentNavigation('prompt-turn', 'prompt-call', true, true, () => true),
    undefined,
  )
})
test('navigation target mapping distinguishes plan reading, plan editing, weekly schedule and exercises', () => {
  assert.equal(agentNavigationTarget('/training/plans/123/read'), 'plan')
  assert.equal(agentNavigationTarget('/training/plans/123'), 'planEdit')
  assert.equal(agentNavigationTarget('/training#schedule'), 'weeklySchedule')
  assert.equal(agentNavigationTarget('/training'), 'training')
  assert.equal(agentNavigationTarget('/exercises/abc'), 'exercise')
  assert.equal(agentNavigationTarget('/exercises'), 'exercises')
  assert.equal(agentNavigationTarget('/account#ai'), 'aiSettings')
  assert.equal(agentNavigationTarget('/unknown'), 'page')
})
