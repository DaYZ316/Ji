import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createReplyScheduler } from './fixtures/replyScheduler.mjs'
import { createChatTextBatch, replaceChatEntry } from '../src/pages/training/chatTextBatch.ts'
import { expireTextRun, initialTextRun, updateTextRun } from './fixtures/replyTextRuns.mjs'

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default {reply:"reply",tableScroll:"tableScroll",glyph:"glyph"}',
      }
    return nextLoad(url, context)
  },
})
const { ReplyTree } = await import('../src/pages/training/ReplyTree.tsx')
const { ReplyDocument } = await import('../src/pages/training/replyDocument.ts')
const { createReplyParser } = await import('../src/pages/training/replyMarkdownParser.ts')

test('the production reply renders Markdown and final history without animation or unsafe HTML / URLs', () => {
  const text =
    '# 标题\n\n**重点**与`代码`\n\n- 第一项\n\n> 引用\n\n| 动作 | 组数 |\n| --- | --- |\n| 深蹲 | 3 |\n\n```js\nconst sets = 3\n```\n\n[危险](javascript:alert(1))\n\n<script>alert(1)</script>'
  const document = new ReplyDocument('test')
  document.apply(
    createReplyParser().parse({
      type: 'parse',
      key: 'test',
      scope: '',
      revision: 1,
      text,
      streaming: false,
    }),
  )
  const html = renderToStaticMarkup(
    createElement(ReplyTree, { document, roots: document.get().roots }),
  )
  for (const tag of ['h1', 'strong', 'code', 'ul', 'blockquote', 'table', 'pre'])
    assert.ok(html.includes('<' + tag))
  assert.ok(html.includes('const sets = 3'))
  assert.ok(!html.includes('<script') && !html.includes('href="javascript:'))
  assert.ok(!html.includes('class="glyph"'))
})

function fakeClock() {
  let now = 0,
    id = 0
  const timers = new Map()
  return {
    now: () => now,
    set(callback, delay) {
      const key = ++id
      timers.set(key, { at: now + delay, callback })
      return key
    },
    clear(key) {
      timers.delete(key)
    },
    count: () => timers.size,
    advance(next) {
      for (;;) {
        const first = [...timers].sort((a, b) => a[1].at - b[1].at)[0]
        if (!first || first[1].at > next) break
        now = first[1].at
        timers.delete(first[0])
        first[1].callback()
      }
      now = next
    },
  }
}

test('a persistent scheduler publishes the latest burst at most every 50ms / 100ms', () => {
  for (const initial of ['', '长'.repeat(8001)]) {
    const time = fakeClock(),
      received = []
    const scheduler = createReplyScheduler(
      initial,
      (text) => received.push({ text, at: time.now() }),
      time,
    )
    for (let i = 1; i <= 100; i++) {
      time.advance(i * 10)
      scheduler.push(initial + '字'.repeat(i))
      assert.ok(time.count() <= 1)
    }
    time.advance(1200)
    const interval = initial ? 100 : 50
    assert.ok(received.length <= 1000 / interval + 1)
    assert.equal(received.at(-1).text, initial + '字'.repeat(100))
    for (let i = 1; i < received.length; i++)
      assert.ok(received[i].at - received[i - 1].at >= interval)
    scheduler.push(received.at(-1).text)
    assert.equal(time.count(), 0)
    scheduler.dispose()
  }
})

test('terminal / stop / hidden flushes cancel pending work and authoritative replacements cannot regress later', () => {
  const time = fakeClock(),
    received = []
  const scheduler = createReplyScheduler('旧', (text) => received.push(text), time)
  scheduler.push('旧内容')
  scheduler.push('旧内容已完成', true)
  assert.deepEqual(received, ['旧内容已完成'])
  assert.equal(time.count(), 0)
  scheduler.push('服务端修正')
  assert.equal(received.at(-1), '服务端修正')
  scheduler.push('服务端修正后')
  scheduler.flush()
  assert.equal(received.at(-1), '服务端修正后')
  scheduler.push('服务端修正后取消')
  scheduler.dispose()
  time.advance(500)
  assert.equal(received.at(-1), '服务端修正后')
})

test('the historical batch-renderer fixture preserves its Unicode and bounded-node baseline', () => {
  let run = initialTextRun('训练👨', true)
  for (const [i, suffix] of ['\u200d👩', '\u200d👧', ' e', '\u0301', '，继续'].entries()) {
    run = updateTextRun(run, run.text + suffix, true, i * 10)
    assert.ok(run.chunks.length <= 4)
    assert.equal(
      run.text.slice(0, run.chunks[0].start) +
        run.chunks.map((c) => run.text.slice(c.start, c.end)).join(''),
      run.text,
    )
  }
  assert.equal(run.text, '训练👨\u200d👩\u200d👧 e\u0301，继续')
  assert.equal(expireTextRun(run, 1000).chunks.length, 0)
  assert.equal(updateTextRun(run, run.text, false, 1000).chunks.length, 0)
  assert.equal(initialTextRun('历史'.repeat(10000), false).chunks.length, 0)
  let long = initialTextRun('字'.repeat(20000), true)
  for (let i = 0; i < 20; i++) long = updateTextRun(long, long.text + '新增', true, i * 10)
  assert.ok(long.chunks.length <= 4)
  assert.equal(long.text.length, 20040)
})

test('TEXT batches retain event barriers, terminal snapshots and entry identities', async () => {
  const received = [],
    batch = createChatTextBatch((event) => received.push(event))
  const text = (value, streamState = 'STREAMING') => ({
    kind: 'TEXT',
    data: { entryId: 'a', text: value, streamState },
  })
  batch.push(text('一'))
  batch.push(text('一二'))
  batch.push(text('一二三'))
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.deepEqual(
    received.map((event) => event.data.text),
    ['一二三'],
  )
  batch.push(text('四'))
  batch.push({ kind: 'TOOLS', data: {} })
  batch.push(text('五'))
  batch.push(text('完整', 'COMPLETE'))
  batch.push(text('旧'))
  batch.push({ kind: 'RESET', data: {} })
  assert.deepEqual(
    received.map((event) => event.kind),
    ['TEXT', 'TEXT', 'TOOLS', 'TEXT', 'TEXT', 'TEXT', 'RESET'],
  )
  batch.push(text('迟到'))
  batch.dispose()
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(received.at(-1).kind, 'RESET')
  const older = { id: 'older', createdAt: '1', kind: 'USER', content: '旧消息' }
  const reply = {
    id: 'reply',
    createdAt: '2',
    kind: 'ASSISTANT',
    content: { rationale: '一', streamState: 'STREAMING' },
  }
  const entries = [reply, older]
  const updated = replaceChatEntry(entries, {
    ...reply,
    content: { rationale: '一二', streamState: 'STREAMING' },
  })
  assert.equal(updated[1], older)
  assert.equal(replaceChatEntry(updated, updated[0]), updated)
  assert.deepEqual(
    replaceChatEntry(updated, { ...reply, id: 'new', createdAt: '3' }).map((e) => e.id),
    ['new', 'reply', 'older'],
  )
})
