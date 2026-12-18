import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError: class extends Error {},
    describeError: () => ({ kind: 'local', key: 'unavailable' }),
    getAuthState: () => ({ status: 'ready' }),
    subscribeAuth: () => () => {},
    requestJson: async () => ({}),
    requestBlob: async () => new Blob(),
    requestEvents: async () => {},
  },
})
mock.module('../src/shared/training/weeklySchedule.ts', {
  namedExports: { dispatchWeeklyScheduleUpdated() {} },
})
mock.module('../src/shared/jio/aiChannels.ts', {
  namedExports: { AI_CHANNELS_REFRESH_EVENT: 'ji:channels', announceAiChannelsRefresh() {} },
})
mock.module('../src/shared/jio/context.ts', {
  namedExports: { useJio: () => ({}) },
})
mock.module('../src/shared/ui/toast/toastContext.ts', {
  namedExports: { useToast: () => ({ show() {}, showError() {} }) },
})

const { chatSessionReducer } = await import('../src/pages/training/useChatSession.ts')
const { readNavigationPayload, readStreamEvent } = await import('../src/pages/training/jioApi.ts')

const makeTask = (overrides = {}) => ({
  id: 'task-1',
  version: 1,
  type: 'AGENT',
  title: '新对话',
  status: 'OPEN',
  displayState: 'GENERATING',
  workoutId: null,
  planId: null,
  parentTaskId: null,
  savedPlanId: null,
  artifactRevisionId: null,
  draft: null,
  preview: null,
  questions: [],
  rationale: '',
  processing: true,
  canApply: false,
  operationId: 'op-1',
  lastTurnOperationId: 'op-1',
  errorCode: null,
  updatedAt: '2026-12-05T00:00:00Z',
  trustLevel: 'TRUSTED',
  agent: true,
  titlePending: true,
  ...overrides,
})

test('chatSessionReducer recovers snapshot, clamps olderPage after resubmit, and streams deltas', () => {
  let state = chatSessionReducer(undefined, { type: 'reset' })
  assert.equal(state.loaded, false)

  state = chatSessionReducer(state, {
    type: 'older_loaded',
    entries: [
      {
        id: 'old-1',
        operationId: 'op-0',
        kind: 'USER',
        content: '很早的问题',
        createdAt: '2026-12-04T00:00:00Z',
      },
    ],
    page: 2,
    totalPages: 4,
  })
  assert.equal(state.olderPage, 2)

  // Resubmitting truncates history so totalPages shrinks to 1 -> olderPage clamps to 0.
  state = chatSessionReducer(state, {
    type: 'snapshot',
    task: makeTask(),
    entries: [
      {
        id: 'u1',
        operationId: 'op-1',
        kind: 'USER',
        content: '最新请求',
        createdAt: '2026-12-05T00:00:00Z',
      },
    ],
    totalPages: 1,
    tools: [],
  })
  assert.equal(state.loaded, true)
  assert.equal(state.olderPage, 0)

  state = chatSessionReducer(state, {
    type: 'message_start',
    entryId: 'a1',
    operationId: 'op-1',
    createdAt: '2026-12-05T00:00:01Z',
  })
  state = chatSessionReducer(state, {
    type: 'delta_batch',
    text: new Map([['a1', '你好']]),
    reasoning: new Map([['a1', { delta: '分析', kind: 'THINKING' }]]),
    now: 10_000,
  })
  assert.equal(state.entries.find((e) => e.id === 'a1').content.reasoning.startedAtMs, 10_000)
  state = chatSessionReducer(state, { type: 'reasoning_done', entryId: 'a1', now: 14_200 })
  assert.equal(state.entries.find((e) => e.id === 'a1').content.reasoning.durationMs, 4200)
  state = chatSessionReducer(state, {
    type: 'message_done',
    entryId: 'a1',
    text: '你好，训练安排如下',
    state: 'COMPLETE',
    now: 15_000,
  })

  const assistant = state.entries.find((e) => e.id === 'a1')
  assert.equal(assistant.content.rationale, '你好，训练安排如下')
  assert.equal(assistant.content.reasoning.state, 'COMPLETE')
  assert.equal(assistant.content.reasoning.durationMs, 4200)

  // Reconnect snapshot preserves client-recorded timing for active/recent entry.
  state = chatSessionReducer(state, {
    type: 'snapshot',
    task: makeTask(),
    entries: [
      {
        id: 'a1',
        operationId: 'op-1',
        kind: 'ASSISTANT',
        createdAt: '2026-12-05T00:00:01Z',
        content: {
          rationale: '你好，训练安排如下',
          streamState: 'COMPLETE',
          reasoning: { text: '分析', kind: 'THINKING', state: 'COMPLETE' },
        },
      },
    ],
    totalPages: 1,
    tools: [],
  })
  assert.equal(state.entries.find((e) => e.id === 'a1').content.reasoning.durationMs, 4200)

  state = chatSessionReducer(state, {
    type: 'title_updated',
    title: '力量训练规划',
    titlePending: false,
  })
  assert.equal(state.task.title, '力量训练规划')
  assert.equal(state.task.titlePending, false)

  state = chatSessionReducer(state, {
    type: 'turn_finished',
    displayState: 'ANSWERED',
    version: 3,
    updatedAt: '2026-12-05T00:00:10Z',
  })
  assert.equal(state.task.processing, false)
  assert.equal(state.task.version, 3)
  assert.equal(state.task.displayState, 'ANSWERED')
})

test('chatSessionReducer discards empty interrupted entries and ignores mismatched navigate tools', () => {
  let state = chatSessionReducer(undefined, { type: 'reset' })
  state = chatSessionReducer(state, {
    type: 'snapshot',
    task: makeTask(),
    entries: [],
    totalPages: 1,
    tools: [],
  })
  state = chatSessionReducer(state, {
    type: 'message_start',
    entryId: 'empty-1',
    operationId: 'op-1',
    createdAt: '2026-12-05T00:00:01Z',
  })
  state = chatSessionReducer(state, {
    type: 'message_done',
    entryId: 'empty-1',
    text: '',
    state: 'DISCARDED',
  })
  assert.equal(state.entries.length, 0)

  const navTool = {
    id: 'tool-nav',
    operationId: 'op-1',
    assistantEntryId: 'a1',
    name: 'navigate',
    state: 'SUCCEEDED',
    arguments: { page: 'PLAN', id: 'plan-1', label: '打开训练计划' },
    result: {
      status: 'SUCCEEDED',
      data: {
        destination: '/training/plans/plan-1/read',
        target: 'PLAN',
        label: '打开训练计划',
        resourceId: 'plan-1',
      },
    },
    revision: 1,
    createdAt: '2026-12-05T00:00:02Z',
  }
  assert.deepEqual(readNavigationPayload(navTool), {
    destination: '/training/plans/plan-1/read',
    target: 'PLAN',
    label: '打开训练计划',
    resourceId: 'plan-1',
  })
  assert.equal(readNavigationPayload({ ...navTool, name: 'plan_create' }), undefined)
  assert.equal(readNavigationPayload({ ...navTool, state: 'FAILED' }), undefined)

  const parsedError = readStreamEvent('turn_error', {
    operationId: 'op-1',
    code: 'AI_UPSTREAM_FAILED',
    message: '模型响应异常',
    version: 4,
    updatedAt: '2026-12-05T00:00:05Z',
  })
  assert.equal(parsedError?.type, 'turn_error')
  assert.equal(parsedError?.data.version, 4)
})

test('chatSessionReducer syncs version from title/tool events and ignores stale snapshots', () => {
  let state = chatSessionReducer(undefined, { type: 'reset' })
  state = chatSessionReducer(state, {
    type: 'snapshot',
    task: makeTask({ version: 2 }),
    entries: [],
    totalPages: 1,
    tools: [],
  })

  const parsedTitle = readStreamEvent('title_updated', {
    taskId: 'task-1',
    title: '力量规划',
    titlePending: false,
    version: 3,
  })
  assert.equal(parsedTitle?.data.version, 3)

  state = chatSessionReducer(state, {
    type: 'title_updated',
    title: '力量规划',
    titlePending: false,
    version: 3,
  })
  assert.equal(state.task.version, 3)

  const parsedTool = readStreamEvent('tool_done', {
    tool: {
      id: 'tool-1',
      operationId: 'op-1',
      name: 'plan_create',
      state: 'SUCCEEDED',
      preview: null,
      result: null,
      revision: 1,
      createdAt: '2026-12-05T00:00:03Z',
    },
    version: 5,
    updatedAt: '2026-12-05T00:00:03Z',
  })
  assert.equal(parsedTool?.data.version, 5)
  assert.equal(parsedTool?.data.updatedAt, '2026-12-05T00:00:03Z')

  state = chatSessionReducer(state, {
    type: 'tool_upsert',
    tool: parsedTool.data.tool,
    version: parsedTool.data.version,
    updatedAt: parsedTool.data.updatedAt,
  })
  assert.equal(state.task.version, 5)
  assert.equal(state.task.updatedAt, '2026-12-05T00:00:03Z')

  // An older REST or pre-submit snapshot must not roll back a newer task version.
  state = chatSessionReducer(state, {
    type: 'snapshot',
    task: makeTask({ version: 4, title: '旧标题' }),
    entries: [],
    totalPages: 1,
    tools: [],
  })
  assert.equal(state.task.version, 5)
  assert.equal(state.task.title, '力量规划')
})
