import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createReplyParser } from '../src/pages/training/replyMarkdownParser.ts'
import {
  replyChannel,
  replyKey,
  replyScope,
  setReplyOwner,
} from '../src/shared/jio/replyMessages.ts'

class FakeWorker {
  static instances = []
  sent = []
  terminated = false
  constructor() {
    FakeWorker.instances.push(this)
  }
  postMessage(request) {
    this.sent.push(request)
  }
  terminate() {
    this.terminated = true
  }
  result(result) {
    this.onmessage({ data: result })
  }
}
globalThis.Worker = FakeWorker
const { replyWorker } = await import('../src/pages/training/replyWorkerClient.ts')
const request = (revision, text = '内容', extra = {}) => ({
  type: 'parse',
  key: 'a',
  scope: replyScope(),
  revision,
  text,
  streaming: true,
  ...extra,
})

test('a busy Worker keeps only the latest snapshot per message, with independent subscribers', () => {
  setReplyOwner('worker-test')
  const seen = []
  const a = replyWorker('a', { result: (value) => seen.push(value), failed() {} })
  const b = replyWorker('b', { result: (value) => seen.push(value), failed() {} })
  const worker = FakeWorker.instances.at(-1)
  a.send(request(1))
  for (let i = 2; i <= 20; i++) a.send(request(i))
  b.send(request(1, '另一条', { key: 'b' }))
  assert.equal(worker.sent.length, 1)
  worker.result({ type: 'patch', key: 'a', scope: replyScope(), revision: 1 })
  assert.equal(worker.sent[1].revision, 20)
  worker.result({ type: 'patch', key: 'a', scope: replyScope(), revision: 20 })
  assert.equal(worker.sent[2].key, 'b')
  b.dispose()
  worker.result({ type: 'patch', key: 'b', scope: replyScope(), revision: 1 })
  assert.equal(seen.length, 2)
  a.dispose()
})

test('owner changes invalidate late results and old channel writers', () => {
  const channel = replyChannel(replyKey('task', 'message'))
  channel.publish('用户甲', 'STREAMING', true)
  let results = 0
  replyWorker('late', {
    result() {
      results++
    },
    failed() {},
  }).send(request(1, '旧', { key: 'late' }))
  const oldScope = replyScope(),
    worker = FakeWorker.instances.at(-1)
  setReplyOwner('new-owner')
  channel.publish('迟到', 'COMPLETE', true)
  worker.result({ type: 'patch', key: 'late', scope: oldScope, revision: 1 })
  assert.ok(worker.terminated)
  assert.equal(results, 0)
  assert.equal(channel.get(), undefined)
  assert.equal(replyChannel(replyKey('task', 'message')).get(), undefined)
})

test('message channels deduplicate, reject stale recovery and terminal regression, and isolate tasks', () => {
  const channel = replyChannel(replyKey('task', 'reply'))
  const other = replyChannel(replyKey('other', 'reply'))
  let changes = 0
  const unsubscribe = channel.subscribe(() => changes++)
  channel.publish('一二', 'STREAMING', true)
  channel.publish('一二', 'STREAMING', true)
  channel.publish('一', 'STREAMING')
  assert.equal(changes, 1)
  channel.publish('一二三', 'COMPLETE', true)
  channel.publish('迟到', 'STREAMING', true)
  assert.equal(channel.get().text, '一二三')
  assert.equal(other.get(), undefined)
  unsubscribe()
})

test('full-document parsing preserves later reference definitions and only patches changed semantic nodes', () => {
  const parser = createReplyParser()
  const text =
    '# 标题\n\n[来源][source]\n\n- 第一项\n- 第二项\n\n| 动作 | 组数 |\n| --- | --- |\n| 深蹲 | 3 |\n\n'
  const first = parser.parse(request(1, text))
  const next = parser.parse(request(2, text + '追加'))
  assert.ok(next.nodes.length < first.nodes.length / 2)
  const final = parser.parse(
    request(3, text + '追加\n\n[source]: https://example.com', { streaming: false }),
  )
  assert.ok(
    final.nodes.some((node) => node.tag === 'a' && node.props.href === 'https://example.com'),
  )
  assert.equal(final.baseRevision, 2)
  assert.ok(first.nodes.some((node) => node.tag === 'tr'))
  parser.drop('a')
  assert.equal(parser.parse(request(4, text)).baseRevision, 0)
})

test('long text chunks keep Chinese, combined accents, emoji and exact plain-text mapping', () => {
  const text = '中'.repeat(511) + '👨‍👩‍👧e\u0301' + '文'.repeat(20000)
  const patch = createReplyParser().parse(request(1, text))
  const texts = patch.texts.map((id) => patch.nodes.find((node) => node.id === id))
  assert.equal(texts.map((node) => node.value).join(''), text)
  assert.ok(texts.every((node) => node.value.length <= 512))
  for (const node of texts) {
    assert.equal(patch.plain.slice(node.start, node.end), node.value)
    assert.ok(!node.value.endsWith('\u200d'))
    assert.ok(!node.value.startsWith('\u0301'))
  }
})

test('growing lists and tables have bounded render groups and leave previous semantic revisions stable', () => {
  for (const [prefix, suffix] of [
    ['- 列表项目\n'.repeat(2000), '- 新增项目'],
    ['| 动作 | 组数 |\n| --- | --- |\n' + '| 深蹲 | 3 |\n'.repeat(1000), '| 划船 | 4 |\n'],
  ]) {
    const parser = createReplyParser(),
      before = parser.parse(request(1, prefix)),
      next = parser.parse(request(2, prefix + suffix))
    assert.ok(
      before.nodes
        .filter((node) => node.kind === 'group')
        .every((node) => node.children.length <= 64),
    )
    const map = new Map(before.nodes.map((node) => [node.id, node]))
    assert.ok(next.nodes.filter((node) => node.revision !== map.get(node.id)?.revision).length < 20)
  }
})

test('code keeps literal newlines and entities decode without a document global', () => {
  const patch = createReplyParser().parse(
    request(1, '```txt\n' + 'code\n'.repeat(400) + '```\n\n&amp; &copy;'),
  )
  assert.ok(
    patch.nodes
      .filter((node) => node.kind === 'text' && node.value.includes('code'))
      .every((node) => !node.chunked),
  )
  assert.ok(patch.plain.endsWith('& ©'))
})

test('image links take part in the same visible text mapping and never request an image', () => {
  const patch = createReplyParser().parse(
    request(1, '![动作](https://example.com/exercise.png)\n\n![](https://example.com/empty.png)'),
  )
  assert.equal(patch.plain, '动作\nhttps://example.com/empty.png')
  assert.ok(!patch.nodes.some((node) => node.tag === 'img'))
  assert.equal(patch.nodes.filter((node) => node.tag === 'a').length, 2)
})
