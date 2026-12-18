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

const { buildChatBlocks } = await import('../src/pages/training/chatTurns.ts')

const makeTool = (overrides = {}) => ({
  id: 'tool-1',
  operationId: 'op-1',
  assistantEntryId: 'a1',
  name: 'workout_history',
  state: 'SUCCEEDED',
  arguments: {},
  preview: null,
  result: { status: 'SUCCEEDED' },
  revision: 1,
  createdAt: '2026-12-05T00:00:02Z',
  ...overrides,
})

test('buildChatBlocks groups multi-step execution into one chronological turn with deduplicated navigation and single footer', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '帮我调整训练计划',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: {
        rationale: '我先查一下你最近的训练记录。',
        streamState: 'COMPLETE',
        reasoning: {
          text: '需要先读取训练历史',
          kind: 'THINKING',
          state: 'COMPLETE',
          durationMs: 2000,
        },
      },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:03Z',
      content: {
        rationale: '',
        streamState: 'COMPLETE',
        reasoning: {
          text: '继续修改计划并创建跳转',
          kind: 'THINKING',
          state: 'COMPLETE',
          durationMs: 3000,
        },
      },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:05Z',
      content: {
        rationale: '已经为你调整好下周计划。',
        streamState: 'COMPLETE',
      },
    },
  ]

  // Tools arrive newest-first from backend/session state.
  const tools = [
    makeTool({
      id: 't-nav-2',
      assistantEntryId: 'a2',
      name: 'navigate',
      state: 'SUCCEEDED',
      result: {
        status: 'SUCCEEDED',
        data: { destination: '/training/plans/p1/read', label: '查看最新计划' },
      },
    }),
    makeTool({ id: 't2', assistantEntryId: 'a2', name: 'plan_update', state: 'SUCCEEDED' }),
    makeTool({
      id: 't-nav-1',
      assistantEntryId: 'a1',
      name: 'navigate',
      state: 'SUCCEEDED',
      result: {
        status: 'SUCCEEDED',
        data: { destination: '/training/plans/p1/read', label: '旧按钮' },
      },
    }),
    makeTool({ id: 't1', assistantEntryId: 'a1', name: 'workout_history', state: 'SUCCEEDED' }),
  ]

  const blocks = buildChatBlocks(entries, tools, {
    processing: false,
    activeOperationId: null,
    stoppedOperationId: null,
  })

  assert.equal(blocks.length, 2)
  assert.equal(blocks[0].kind, 'user')
  const turn = blocks[1]
  assert.equal(turn.kind, 'turn')
  assert.deepEqual(
    turn.steps.map((s) => s.kind),
    ['thought', 'narration', 'tools', 'thought', 'tools'],
  )
  assert.equal(turn.steps[1].text, '我先查一下你最近的训练记录。')
  assert.equal(turn.finalReply?.text, '已经为你调整好下周计划。')
  assert.equal(turn.footerEntry?.id, 'a3')
  assert.equal(turn.footerText, '已经为你调整好下周计划。')
  assert.equal(turn.navTools.length, 1)
  assert.equal(turn.navTools[0].id, 't-nav-2')
  assert.equal(turn.showWorkingPlaceholder, false)
})

test('buildChatBlocks merges consecutive silent tool steps into a single tool group', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '查数据',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: { rationale: '', streamState: 'COMPLETE' },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:02Z',
      content: { rationale: '', streamState: 'COMPLETE' },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:03Z',
      content: { rationale: '汇总完成。', streamState: 'COMPLETE' },
    },
  ]
  const tools = [
    makeTool({ id: 't2', assistantEntryId: 'a2', name: 'plan_list', state: 'SUCCEEDED' }),
    makeTool({ id: 't1', assistantEntryId: 'a1', name: 'profile_get', state: 'SUCCEEDED' }),
  ]

  const blocks = buildChatBlocks(entries, tools, {
    processing: false,
    activeOperationId: null,
    stoppedOperationId: null,
  })
  const turn = blocks[1]
  assert.equal(turn.steps.length, 1)
  assert.equal(turn.steps[0].kind, 'tools')
  assert.deepEqual(
    turn.steps[0].tools.map((t) => t.id),
    ['t1', 't2'],
  )
})

test('buildChatBlocks inserts virtual active turn on submit and detects idle gap after completed tools', () => {
  const pendingOnly = buildChatBlocks(
    [
      {
        id: 'u1',
        operationId: 'op-1',
        kind: 'USER',
        content: '你好',
        createdAt: '2026-12-05T00:00:00Z',
      },
    ],
    [],
    { processing: true, activeOperationId: 'op-1', stoppedOperationId: null },
  )
  assert.equal(pendingOnly.length, 2)
  assert.equal(pendingOnly[1].running, true)
  assert.equal(pendingOnly[1].showWorkingPlaceholder, true)
  assert.equal(pendingOnly[1].hasCompletedTools, false)

  const afterToolDone = buildChatBlocks(
    [
      {
        id: 'u1',
        operationId: 'op-1',
        kind: 'USER',
        content: '你好',
        createdAt: '2026-12-05T00:00:00Z',
      },
      {
        id: 'a1',
        operationId: 'op-1',
        kind: 'ASSISTANT',
        createdAt: '2026-12-05T00:00:01Z',
        content: { rationale: '', streamState: 'COMPLETE' },
      },
    ],
    [makeTool({ id: 't1', assistantEntryId: 'a1', state: 'SUCCEEDED' })],
    { processing: true, activeOperationId: 'op-1', stoppedOperationId: null },
  )
  assert.equal(afterToolDone[1].showWorkingPlaceholder, true)
  assert.equal(afterToolDone[1].hasCompletedTools, true)
  assert.equal(afterToolDone[1].footerEntry, undefined)

  const whileStreamingText = buildChatBlocks(
    [
      {
        id: 'u1',
        operationId: 'op-1',
        kind: 'USER',
        content: '你好',
        createdAt: '2026-12-05T00:00:00Z',
      },
      {
        id: 'a1',
        operationId: 'op-1',
        kind: 'ASSISTANT',
        createdAt: '2026-12-05T00:00:01Z',
        content: { rationale: '正在输出...', streamState: 'STREAMING' },
      },
    ],
    [],
    { processing: true, activeOperationId: 'op-1', stoppedOperationId: null },
  )
  assert.equal(whileStreamingText[1].showWorkingPlaceholder, false)
  assert.equal(whileStreamingText[1].footerEntry, undefined)
})

test('buildChatBlocks handles leading assistant pages, stops, and errors cleanly', () => {
  const blocks = buildChatBlocks(
    [
      {
        id: 'a-old',
        operationId: 'op-old',
        kind: 'ASSISTANT',
        createdAt: '2026-12-04T00:00:00Z',
        content: { rationale: '半截回复', streamState: 'INTERRUPTED' },
      },
      {
        id: 'err-1',
        operationId: 'op-old',
        kind: 'ERROR',
        createdAt: '2026-12-04T00:00:01Z',
        content: { message: 'failed' },
      },
    ],
    [],
    { processing: false, activeOperationId: null, stoppedOperationId: 'op-old' },
  )
  assert.equal(blocks.length, 1)
  assert.equal(blocks[0].kind, 'turn')
  assert.equal(blocks[0].finalReply?.text, '半截回复')
  assert.equal(blocks[0].steps[0].kind, 'error')
  assert.equal(blocks[0].wrapProcess, false)
  assert.equal(blocks[0].processSummary.stepCount, 0)
})

test('buildChatBlocks wraps completed multi-step turns and computes summary excluding notices/errors', () => {
  const multiEntries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '帮我安排训练',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: {
        rationale: '先看下动作库和计划',
        streamState: 'COMPLETE',
        reasoning: { text: '分析目标', kind: 'THINKING', state: 'COMPLETE', durationMs: 2500 },
      },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:08Z',
      content: { rationale: '已完成。', streamState: 'COMPLETE' },
    },
    {
      id: 'stop-1',
      operationId: 'op-1',
      kind: 'TOOL',
      createdAt: '2026-12-05T00:00:09Z',
      content: { code: 'STOPPED', message: '已停止本轮，已完成的修改保留' },
    },
  ]
  const multiTools = [
    makeTool({
      id: 't2',
      assistantEntryId: 'a1',
      name: 'plan_create',
      state: 'FAILED',
      createdAt: '2026-12-05T00:00:06Z',
    }),
    makeTool({
      id: 't1',
      assistantEntryId: 'a1',
      name: 'exercise_search',
      state: 'SUCCEEDED',
      createdAt: '2026-12-05T00:00:03Z',
    }),
  ]

  const completedTurn = buildChatBlocks(multiEntries, multiTools, {
    processing: false,
    activeOperationId: null,
    stoppedOperationId: 'op-1',
  })[1]
  assert.equal(completedTurn.wrapProcess, true)
  assert.deepEqual(completedTurn.processSummary, {
    stepCount: 3,
    thoughtCount: 1,
    toolCount: 2,
    completedToolCount: 1,
    failedToolCount: 1,
    recoveredToolCount: 0,
    durationMs: 8000,
  })

  const runningTurn = buildChatBlocks(multiEntries, multiTools, {
    processing: true,
    activeOperationId: 'op-1',
    stoppedOperationId: null,
  })[1]
  assert.equal(runningTurn.wrapProcess, false)

  const singleThoughtTurn = buildChatBlocks(
    [
      {
        id: 'a-single',
        operationId: 'op-single',
        kind: 'ASSISTANT',
        createdAt: '2026-12-05T00:01:00Z',
        content: {
          rationale: '直接答复。',
          streamState: 'COMPLETE',
          reasoning: { text: '简短思考', kind: 'THINKING', state: 'COMPLETE', durationMs: 1500 },
        },
      },
    ],
    [],
    { processing: false, activeOperationId: null, stoppedOperationId: null },
  )[0]
  assert.equal(singleThoughtTurn.processSummary.stepCount, 1)
  assert.equal(singleThoughtTurn.wrapProcess, false)
})

test('buildChatBlocks marks cross-step retried failures as recovered and excludes them from unresolved failures', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '把周三改成有氧 + 器械核心',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: {
        rationale: '我把周三改成「有氧 + 器械核心」。',
        streamState: 'COMPLETE',
        reasoning: {
          text: '准备修改周三计划',
          kind: 'THINKING',
          state: 'COMPLETE',
          durationMs: 2000,
        },
      },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:05Z',
      content: {
        rationale: '刚才漏了计划名称，我重新提交一次。',
        streamState: 'COMPLETE',
        reasoning: {
          text: '补上计划名称重试',
          kind: 'THINKING',
          state: 'COMPLETE',
          durationMs: 1500,
        },
      },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:10Z',
      content: { rationale: '已经改好了。', streamState: 'COMPLETE' },
    },
  ]
  const tools = [
    makeTool({
      id: 't-ok',
      assistantEntryId: 'a2',
      name: 'plan_update',
      state: 'SUCCEEDED',
      arguments: { name: '健身房有氧 + 器械核心', exerciseCount: 3 },
      result: { status: 'SUCCEEDED', data: { name: '健身房有氧 + 器械核心' } },
      createdAt: '2026-12-05T00:00:07Z',
    }),
    makeTool({
      id: 't-fail',
      assistantEntryId: 'a1',
      name: 'plan_update',
      state: 'FAILED',
      arguments: { exerciseCount: 3 },
      result: { status: 'FAILED', message: '计划名称不能为空' },
      createdAt: '2026-12-05T00:00:03Z',
    }),
  ]

  const turn = buildChatBlocks(entries, tools, {
    processing: false,
    activeOperationId: null,
    stoppedOperationId: null,
  })[1]
  assert.equal(turn.wrapProcess, true)
  assert.deepEqual(turn.processSummary, {
    stepCount: 6,
    thoughtCount: 2,
    toolCount: 2,
    completedToolCount: 1,
    failedToolCount: 0,
    recoveredToolCount: 1,
    durationMs: 9000,
  })
  const toolSteps = turn.steps.filter((s) => s.kind === 'tools')
  assert.equal(toolSteps.length, 2)
  assert.deepEqual(toolSteps[0].recoveredToolIds, ['t-fail'])
  assert.deepEqual(toolSteps[1].recoveredToolIds, [])
})

test('buildChatBlocks chains multiple retries and keeps unrecovered chains unresolved', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '改计划',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: { rationale: '尝试1', streamState: 'COMPLETE' },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:02Z',
      content: { rationale: '尝试2', streamState: 'COMPLETE' },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:03Z',
      content: { rationale: '尝试3', streamState: 'COMPLETE' },
    },
    {
      id: 'a4',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:04Z',
      content: { rationale: '完成', streamState: 'COMPLETE' },
    },
  ]
  const resolvedChain = [
    makeTool({ id: 't3', assistantEntryId: 'a3', name: 'plan_update', state: 'SUCCEEDED' }),
    makeTool({ id: 't2', assistantEntryId: 'a2', name: 'plan_update', state: 'FAILED' }),
    makeTool({ id: 't1', assistantEntryId: 'a1', name: 'plan_update', state: 'FAILED' }),
  ]
  const resolvedTurn = buildChatBlocks(entries, resolvedChain, {
    processing: false,
    activeOperationId: null,
    stoppedOperationId: null,
  })[1]
  assert.equal(resolvedTurn.processSummary.failedToolCount, 0)
  assert.equal(resolvedTurn.processSummary.recoveredToolCount, 2)
  assert.equal(resolvedTurn.processSummary.completedToolCount, 1)

  const unresolvedTurn = buildChatBlocks(
    entries.slice(0, 3),
    [
      makeTool({ id: 't2', assistantEntryId: 'a2', name: 'plan_update', state: 'FAILED' }),
      makeTool({ id: 't1', assistantEntryId: 'a1', name: 'plan_update', state: 'FAILED' }),
    ],
    { processing: false, activeOperationId: null, stoppedOperationId: null },
  )[1]
  assert.equal(unresolvedTurn.processSummary.failedToolCount, 2)
  assert.equal(unresolvedTurn.processSummary.recoveredToolCount, 0)
  assert.equal(unresolvedTurn.processSummary.completedToolCount, 0)
})

test('buildChatBlocks resolves silent consecutive retries merged into one tool group', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '改计划',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: { rationale: '', streamState: 'COMPLETE' },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:02Z',
      content: { rationale: '', streamState: 'COMPLETE' },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:03Z',
      content: { rationale: '完成了。', streamState: 'COMPLETE' },
    },
  ]
  const tools = [
    makeTool({ id: 't2', assistantEntryId: 'a2', name: 'plan_update', state: 'SUCCEEDED' }),
    makeTool({ id: 't1', assistantEntryId: 'a1', name: 'plan_update', state: 'FAILED' }),
  ]
  const turn = buildChatBlocks(entries, tools, {
    processing: false,
    activeOperationId: null,
    stoppedOperationId: null,
  })[1]
  assert.equal(turn.steps.length, 1)
  assert.equal(turn.steps[0].kind, 'tools')
  assert.deepEqual(turn.steps[0].recoveredToolIds, ['t1'])
  assert.equal(turn.processSummary.failedToolCount, 0)
  assert.equal(turn.processSummary.recoveredToolCount, 1)
  assert.equal(turn.processSummary.completedToolCount, 1)
})

test('buildChatBlocks does not recover across same-batch parallel calls and prefers matching soft target', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '处理两个计划',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: { rationale: '批量执行', streamState: 'COMPLETE' },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:03Z',
      content: { rationale: '补一个', streamState: 'COMPLETE' },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:05Z',
      content: { rationale: '结束', streamState: 'COMPLETE' },
    },
  ]
  // Same-batch [failA, succeedB] must not resolve failA.
  const sameBatchTurn = buildChatBlocks(
    [entries[0], entries[1], entries[3]],
    [
      makeTool({
        id: 't2',
        assistantEntryId: 'a1',
        name: 'plan_update',
        state: 'SUCCEEDED',
        arguments: { name: '有氧' },
      }),
      makeTool({
        id: 't1',
        assistantEntryId: 'a1',
        name: 'plan_update',
        state: 'FAILED',
        arguments: { name: '胸背' },
      }),
    ],
    { processing: false, activeOperationId: null, stoppedOperationId: null },
  )[1]
  assert.equal(sameBatchTurn.processSummary.failedToolCount, 1)
  assert.equal(sameBatchTurn.processSummary.recoveredToolCount, 0)

  // Parallel dual failures followed by single retry matching '有氧' resolves only '有氧'.
  const partialBatchTurn = buildChatBlocks(
    entries,
    [
      makeTool({
        id: 't3',
        assistantEntryId: 'a2',
        name: 'plan_update',
        state: 'SUCCEEDED',
        arguments: { name: '有氧' },
      }),
      makeTool({
        id: 't2',
        assistantEntryId: 'a1',
        name: 'plan_update',
        state: 'FAILED',
        arguments: { name: '有氧' },
      }),
      makeTool({
        id: 't1',
        assistantEntryId: 'a1',
        name: 'plan_update',
        state: 'FAILED',
        arguments: { name: '胸背' },
      }),
    ],
    { processing: false, activeOperationId: null, stoppedOperationId: null },
  )[1]
  assert.equal(partialBatchTurn.processSummary.failedToolCount, 1)
  assert.equal(partialBatchTurn.processSummary.recoveredToolCount, 1)
  const firstTools = partialBatchTurn.steps.find((s) => s.kind === 'tools')
  assert.deepEqual(firstTools.recoveredToolIds, ['t2'])
})

test('buildChatBlocks enforces strict field scope on profile_update and ignores INVALIDATED in counts', () => {
  const entries = [
    {
      id: 'u1',
      operationId: 'op-1',
      kind: 'USER',
      content: '更新资料',
      createdAt: '2026-12-05T00:00:00Z',
    },
    {
      id: 'a1',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:01Z',
      content: { rationale: '步1', streamState: 'COMPLETE' },
    },
    {
      id: 'a2',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:02Z',
      content: { rationale: '步2', streamState: 'COMPLETE' },
    },
    {
      id: 'a3',
      operationId: 'op-1',
      kind: 'ASSISTANT',
      createdAt: '2026-12-05T00:00:03Z',
      content: { rationale: '完成', streamState: 'COMPLETE' },
    },
  ]

  // Different known fields must not resolve each other.
  const mismatchTurn = buildChatBlocks(
    entries,
    [
      makeTool({
        id: 't2',
        assistantEntryId: 'a2',
        name: 'profile_update',
        state: 'SUCCEEDED',
        arguments: { field: 'heightCm' },
      }),
      makeTool({
        id: 't1',
        assistantEntryId: 'a1',
        name: 'profile_update',
        state: 'FAILED',
        arguments: { field: 'weightKg' },
      }),
    ],
    { processing: false, activeOperationId: null, stoppedOperationId: null },
  )[1]
  assert.equal(mismatchTurn.processSummary.failedToolCount, 1)
  assert.equal(mismatchTurn.processSummary.recoveredToolCount, 0)

  // Invalid/typo field on failure is wildcard and can be recovered by valid field update.
  const typoRecoveredTurn = buildChatBlocks(
    entries,
    [
      makeTool({
        id: 't2',
        assistantEntryId: 'a2',
        name: 'profile_update',
        state: 'SUCCEEDED',
        arguments: { field: 'weightKg' },
      }),
      makeTool({
        id: 't1',
        assistantEntryId: 'a1',
        name: 'profile_update',
        state: 'FAILED',
        arguments: { field: 'weight' },
      }),
    ],
    { processing: false, activeOperationId: null, stoppedOperationId: null },
  )[1]
  assert.equal(typoRecoveredTurn.processSummary.failedToolCount, 0)
  assert.equal(typoRecoveredTurn.processSummary.recoveredToolCount, 1)

  // INVALIDATED tool does not inflate completedToolCount or failedToolCount.
  const invalidatedTurn = buildChatBlocks(
    [entries[0], entries[1], entries[3]],
    [makeTool({ id: 't1', assistantEntryId: 'a1', name: 'plan_update', state: 'INVALIDATED' })],
    { processing: false, activeOperationId: null, stoppedOperationId: 'op-1' },
  )[1]
  assert.equal(invalidatedTurn.processSummary.toolCount, 1)
  assert.equal(invalidatedTurn.processSummary.completedToolCount, 0)
  assert.equal(invalidatedTurn.processSummary.failedToolCount, 0)
  assert.equal(invalidatedTurn.processSummary.recoveredToolCount, 0)
})
