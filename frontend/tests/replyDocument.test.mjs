import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { setReplyOwner } from '../src/shared/jio/replyMessages.ts'
import { createReplyParser } from '../src/pages/training/replyMarkdownParser.ts'

let now = 0,
  serial = 0
const frames = new Map()
mock.method(performance, 'now', () => now)
globalThis.requestAnimationFrame = (fn) => {
  const id = ++serial
  frames.set(id, fn)
  return id
}
globalThis.cancelAnimationFrame = (id) => frames.delete(id)
class FakeWorker {
  static last
  sent = []
  constructor() {
    FakeWorker.last = this
  }
  postMessage(value) {
    this.sent.push(value)
  }
  terminate() {}
  deliver(value) {
    this.onmessage({ data: value })
  }
}
globalThis.Worker = FakeWorker
const { ReplyDocument } = await import('../src/pages/training/replyDocument.ts')
const descendants = (doc, id) => {
  const node = doc.node(id)
  return [node, ...node.children.flatMap((child) => descendants(doc, child))]
}
const advance = (end) => {
  while (now < end) {
    now += 16
    const batch = [...frames.values()]
    frames.clear()
    batch.forEach((fn) => fn(now))
  }
}
class Span {
  firstChild = {
    nodeType: 3,
    data: '',
    get length() {
      return this.data.length
    },
    appendData(value) {
      this.data += value
    },
    deleteData(start, count) {
      this.data = this.data.slice(0, start) + this.data.slice(start + count)
    },
  }
}
function setup() {
  setReplyOwner('document-' + ++serial)
  const doc = new ReplyDocument('reply'),
    lease = {}
  doc.retain(lease, true)
  const worker = FakeWorker.last,
    parser = createReplyParser()
  const update = (revision, text, state = 'STREAMING') => {
    doc.update({ revision, text, state })
    return worker.sent.findLast((item) => item.type === 'parse')
  }
  const finish = (request) => worker.deliver(parser.parse(request))
  return { doc, lease, worker, parser, update, finish }
}

test('one document clock paints multiple text leaves, preserves DOM, and cancels on hidden / reduced motion', () => {
  const { doc, lease, update, finish } = setup()
  finish(update(1, '**开头**正文'))
  const text = doc
    .get()
    .roots.flatMap((id) => descendants(doc, id))
    .find((node) => node.value === '正文')
  const span = new Span(),
    unbind = doc.bindText(text.id, span),
    original = span.firstChild
  finish(update(2, '**开头**正文' + '字'.repeat(60)))
  assert.ok(frames.size <= 1)
  advance(now + 48)
  assert.ok(span.firstChild.data.length > 2 && span.firstChild.data.length < 62)
  doc.setMode(lease, false)
  assert.equal(span.firstChild.data, '正文' + '字'.repeat(60))
  assert.equal(span.firstChild, original)
  assert.equal(frames.size, 0)
  unbind()
  doc.release(lease)
})

test('terminal barriers stage late deltas without painting them and keep final text without a full reset', () => {
  const { doc, lease, worker, parser, update, finish } = setup()
  finish(update(1, '初始'))
  const stale = update(2, '中间')
  update(3, '最终正文', 'INTERRUPTED')
  worker.deliver(parser.parse(stale))
  assert.equal(doc.get().fallback, '最终正文')
  const terminal = worker.sent.findLast((item) => item.revision === 3)
  worker.deliver(parser.parse(terminal))
  assert.ok(!worker.sent.some((item) => item.reset))
  assert.equal(doc.get().pending, false)
  const leaf = doc
    .get()
    .roots.flatMap((id) => descendants(doc, id))
    .find((node) => node.kind === 'text')
  assert.equal(doc.shown(leaf), '最终正文')
  doc.release(lease)
  assert.equal(frames.size, 0)
})

test('unchanged nodes preserve identity and subscribers stay quiet; disposal ignores in-flight work', () => {
  const { doc, lease, update, finish, worker, parser } = setup()
  finish(update(1, '# 历史\n\n正在输出'))
  const root = doc.get().roots[0],
    before = doc.node(root)
  let changes = 0
  const off = doc.subscribeNode(root, () => changes++)
  finish(update(2, '# 历史\n\n正在输出，继续'))
  assert.equal(doc.node(root), before)
  assert.equal(changes, 0)
  const request = update(3, '# 历史\n\n最后')
  off()
  doc.release(lease)
  worker.deliver(parser.parse(request))
  assert.equal(doc.node(root), before)
})

test('Worker errors keep live text readable and run a single final Markdown fallback', async () => {
  const { doc, lease, update, worker } = setup()
  update(1, '**未完成**')
  worker.onerror()
  assert.equal(doc.get().fallback, '**未完成**')
  doc.update({ revision: 2, text: '**完成**', state: 'COMPLETE' })
  for (let i = 0; i < 50 && doc.get().fallback !== undefined; i++)
    await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(doc.get().fallback, undefined)
  assert.ok(
    doc
      .get()
      .roots.flatMap((id) => descendants(doc, id))
      .some((node) => node.tag === 'strong'),
  )
  doc.release(lease)
})

test('hidden views immediately expose the latest unparsed suffix and StrictMode remount resets its lease', () => {
  const { doc, lease, update, finish } = setup()
  finish(update(1, '已显示'))
  const pending = update(2, '已显示，尚未解析的最新文字')
  doc.setMode(lease, false)
  assert.equal(doc.get().tail, '，尚未解析的最新文字')
  assert.equal(frames.size, 0)
  doc.release(lease)
  finish(pending)
  doc.retain(lease, false)
  finish(update(1, '重新挂载', 'COMPLETE'))
  assert.equal(doc.get().pending, false)
  doc.release(lease)
})

test('a missing delta requests one full reset and reuses unchanged rendered objects', () => {
  const { doc, lease, update, finish, worker, parser } = setup()
  finish(update(1, '# 历史\n\n正文'))
  const root = doc.node(doc.get().roots[0])
  const ignored = update(2, '# 历史\n\n正文新增')
  parser.parse(ignored)
  const next = update(3, '# 历史\n\n正文新增内容')
  worker.deliver(parser.parse(next))
  const reset = worker.sent.at(-1)
  assert.equal(reset.reset, true)
  finish(reset)
  assert.equal(doc.node(doc.get().roots[0]), root)
  assert.equal(doc.get().pending, false)
  doc.release(lease)
})

test.after(() => mock.restoreAll())
