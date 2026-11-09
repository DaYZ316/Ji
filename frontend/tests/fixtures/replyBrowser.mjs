/* global window, document, requestAnimationFrame, MutationObserver */
import { createElement as h, Profiler } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { JioChat } from '../../src/pages/training/JioChat.tsx'
import { JioContext } from '../../src/shared/jio/context.ts'
import { ToastContext } from '../../src/shared/ui/toast/toastContext.ts'
import { initializeI18n } from '../../src/shared/i18n/i18n.ts'
import zh from '../../src/shared/i18n/locales/zh-CN.ts'
import jio from '../../src/pages/training/locales/jio.zh-CN.ts'
import '../../src/styles/index.css'

const params = new URLSearchParams(window.location.search)
const workerErrors = []
const workers = []
const NativeWorker = window.Worker
window.Worker = class extends NativeWorker {
  constructor(...args) {
    super(...args)
    workers.push(this)
    this.addEventListener('error', (event) => workerErrors.push(event.message))
    this.addEventListener('message', (event) => {
      if (event.data.type === 'error') workerErrors.push(event.data)
    })
  }
}
const shape = params.get('shape') || 'markdown'
const size = Number(params.get('size') || 20000)
const section =
  '\n\n## 训练安排\n\n**控制动作**与`节奏`，保持充分恢复。\n\n- 第一组：深蹲 12 次\n- 第二组：划船 12 次\n\n| 动作 | 组数 | 次数 |\n| --- | --- | --- |\n| 深蹲 | 3 | 12 |\n| 划船 | 3 | 12 |\n\n```js\nconst sets = 3\n```\n\n> 稳定呼吸，循序渐进。'
const unit =
  shape === 'paragraph'
    ? '训练动作与恢复安排。'
    : shape === 'list'
      ? '- 训练动作与恢复安排。\n'
      : section
const initial =
  shape === 'code'
    ? '```js\n' + 'const sets = 3\n'.repeat(Math.ceil(size / 15)).slice(0, size)
    : shape === 'table'
      ? '| 动作 | 组数 | 次数 |\n| --- | --- | --- |\n' +
        '| 深蹲 | 3 | 12 |\n'.repeat(Math.ceil(size / 17))
      : unit.repeat(Math.ceil(size / unit.length)).slice(0, size)
let source = initial
const task = {
  id: 'profile',
  version: 1,
  type: 'AGENT',
  title: '性能回放',
  status: 'OPEN',
  displayState: 'GENERATING',
  processing: true,
  agent: true,
  trustLevel: 'CONFIRM',
  questions: [],
  draft: null,
  preview: null,
  workoutId: null,
  planId: null,
  artifactRevisionId: null,
  savedPlanId: null,
  canApply: false,
  errorCode: null,
}
const entry = (id, text, kind, i = 0) => ({
  id,
  operationId: 'turn',
  kind,
  createdAt: new Date(1794190000000 + i * 1000).toISOString(),
  content:
    kind === 'USER'
      ? text
      : { rationale: text, streamState: id === 'live' ? 'STREAMING' : 'COMPLETE' },
})
const histories = Array.from({ length: 20 }, (_, i) =>
  entry('history-' + i, '历史训练建议，注意恢复。'.repeat(24), i % 2 ? 'USER' : 'ASSISTANT', i),
)
// All network calls are controlled fixtures. Unexpected requests fail closed.
window.fetch = async (input) => {
  const url = String(typeof input === 'string' ? input : input.url)
  let body
  if (/\/tasks\/profile\/entries/.test(url))
    body = { items: [entry('live', source, 'ASSISTANT', 50), ...histories], totalPages: 1 }
  else if (/\/tasks\/profile\/tools/.test(url)) body = []
  else if (/\/tasks\/profile(?:\?|$)/.test(url)) body = task
  else if (/notices|notifications/.test(url)) body = { items: [], totalPages: 1 }
  else throw new Error('Unexpected fixture request: ' + url)
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}
await initializeI18n({ 'zh-CN': { common: zh, jio } })
const noop = () => {}
document.getElementById('root').style.cssText =
  'width:480px;height:800px;display:flex;flex-direction:column;margin:auto'
let measuring = false,
  added = 0,
  removed = 0,
  inputStarted = 0
const commits = [],
  commitWindows = [],
  workWindows = [],
  frames = [],
  longTasks = [],
  inputLatency = []
let lastFrame = 0
const raf = (now) => {
  if (measuring && lastFrame) frames.push(now - lastFrame)
  lastFrame = now
  requestAnimationFrame(raf)
}
requestAnimationFrame(raf)
new PerformanceObserver((list) => {
  if (measuring) longTasks.push(...list.getEntries().map((entry) => entry.duration))
}).observe({ type: 'longtask' })
const toast = { show: noop, showError: noop, dismiss: noop, clear: noop, update: noop }
createRoot(document.getElementById('root')).render(
  h(
    MemoryRouter,
    null,
    h(
      ToastContext.Provider,
      { value: toast },
      h(
        JioContext.Provider,
        { value: { getDraft: () => '', saveDraft: noop } },
        h(
          Profiler,
          {
            id: 'chat',
            onRender: (_, phase, duration, base, startTime, commitTime) => {
              if (measuring) {
                commits.push(duration)
                commitWindows.push(performance.now() - commitTime)
                workWindows.push(performance.now() - startTime)
              }
            },
          },
          h(JioChat, { id: 'profile', active: true, onTitle: noop }),
        ),
      ),
    ),
  ),
)
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
while (
  !document.querySelector('[data-kind="ASSISTANT"]') ||
  document.querySelector('[data-reply-pending]')
)
  await wait(50)
await document.fonts.ready
await wait(500)
const history = [...document.querySelectorAll('[data-kind]')]
  .slice(0, 20)
  .map((node) => node.innerHTML)
const observer = new MutationObserver((records) => {
  if (measuring)
    for (const record of records) {
      added += record.addedNodes.length
      removed += record.removedNodes.length
    }
})
observer.observe(document.getElementById('root'), { childList: true, subtree: true })
document.addEventListener('input', () => {
  const start = inputStarted
  requestAnimationFrame(() => {
    if (start) inputLatency.push(performance.now() - start)
  })
})
window.profileInput = () => {
  inputStarted = performance.now()
}
window.profileReady = true
let checkCursor = 100
const sendCheck = (text, state = 'STREAMING', id = 'checks') =>
  window.dispatchEvent(
    new CustomEvent('ji:jio-stream', {
      detail: {
        cursor: String(++checkCursor),
        kind: 'TEXT',
        taskId: 'profile',
        operationId: 'checks',
        data: {
          entryId: id,
          createdAt: new Date(1794190100000 + (id === 'checks-stop' ? 1000 : 0)).toISOString(),
          streamState: state,
          text,
        },
      },
    }),
  )
const checkBody = () => document.querySelector('ol>li[data-kind]:last-child')
window.checkScroll = async () => {
  const scroller = document.querySelector('ol:has(>li[data-kind])').parentElement
  scroller.scrollTop = 100
  await wait(80)
  const before = scroller.scrollTop
  sendCheck('检查恢复')
  await wait(300)
  return Math.abs(scroller.scrollTop - before) < 1
}
window.checkReduced = async () => {
  sendCheck('检查恢复，减少动态时同步最新文字')
  await wait(50)
  return checkBody().textContent === '检查恢复，减少动态时同步最新文字'
}
window.checkFailure = async () => {
  workers.at(-1).onerror({})
  sendCheck('异常期间**仍可阅读**')
  await wait(50)
  const readable = checkBody().textContent === '异常期间**仍可阅读**'
  sendCheck('**降级完成**', 'COMPLETE')
  await wait(250)
  return readable && checkBody().querySelector('strong')?.textContent === '降级完成'
}
window.checkStop = async () => {
  sendCheck('停止前收到的文字', 'STREAMING', 'checks-stop')
  sendCheck('停止前收到的文字，已中断', 'INTERRUPTED', 'checks-stop')
  sendCheck('迟到的流式快照', 'STREAMING', 'checks-stop')
  await wait(250)
  return (
    checkBody().textContent.startsWith('停止前收到的文字，已中断') &&
    !checkBody().textContent.includes('迟到')
  )
}
window.runReplay = async () => {
  measuring = true
  for (let i = 1; i <= 40; i++) {
    await wait(100)
    source +=
      shape === 'table'
        ? '| 新增文字，继续完成这段训练说明。 | 3 | 12 |\n'
        : (shape === 'list' ? '\n- ' : '') + '新增文字，继续完成这段训练说明。'
    window.dispatchEvent(
      new CustomEvent('ji:jio-stream', {
        detail: {
          cursor: String(i),
          kind: 'TEXT',
          taskId: 'profile',
          operationId: 'turn',
          data: {
            entryId: 'live',
            createdAt: new Date(1794190050000).toISOString(),
            streamState: 'STREAMING',
            text: source,
          },
        },
      }),
    )
  }
  window.dispatchEvent(
    new CustomEvent('ji:jio-stream', {
      detail: {
        cursor: '41',
        kind: 'TEXT',
        taskId: 'profile',
        operationId: 'turn',
        data: {
          entryId: 'live',
          createdAt: new Date(1794190050000).toISOString(),
          streamState: 'COMPLETE',
          text: source,
        },
      },
    }),
  )
  await wait(350)
  measuring = false
  const sorted = frames.toSorted((a, b) => a - b)
  const live =
    document.querySelector('[data-kind="ASSISTANT"]:last-of-type') ||
    document.querySelector('ol>li:last-child')
  const { createReplyParser } = await import('../../src/pages/training/replyMarkdownParser.ts')
  const expected = createReplyParser().parse({
    type: 'parse',
    key: 'verify',
    scope: 'verify',
    revision: 1,
    text: source,
    streaming: false,
  }).plain
  return {
    finalMatches: live?.textContent === expected,
    workerErrors,
    tables: document.querySelectorAll('table').length,
    shape,
    size,
    commits: commits.length,
    maxReact: Math.max(0, ...commits),
    maxCommit: Math.max(0, ...commitWindows),
    maxWork: Math.max(0, ...workWindows),
    frameP95: sorted[Math.floor(sorted.length * 0.95)],
    longTasks: longTasks.length,
    maxLongTask: Math.max(0, ...longTasks),
    added,
    removed,
    nodes: document.querySelectorAll('*').length,
    inputP95: inputLatency.toSorted((a, b) => a - b)[Math.floor(inputLatency.length * 0.95)],
    inputCount: inputLatency.length,
    historyStable: [...document.querySelectorAll('[data-kind]')]
      .slice(0, 20)
      .every((node, i) => node.innerHTML === history[i]),
  }
}
