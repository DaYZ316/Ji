import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLivePainter } from '../src/pages/training/livePainter.ts'

// Minimal DOM surface used by the painter; no browser or animation engine is simulated.
class TextHost {
  data = ''
  children = []
  style = new Map()
  parent = undefined
  ownerDocument = {
    createTextNode: (text) => new TextHost(text),
    createElement: () => new TextHost(),
  }
  constructor(text = '') {
    this.data = text
  }
  get textContent() {
    return this.children.length
      ? this.children.map((child) => child.textContent).join('')
      : this.data
  }
  set textContent(text) {
    this.data = text
    this.replaceChildren()
    this.data = text
  }
  appendData(text) {
    this.data += text
  }
  append(node) {
    node.remove()
    node.parent = this
    this.children.push(node)
  }
  replaceChildren(...nodes) {
    this.children.forEach((node) => {
      node.parent = undefined
    })
    this.children = []
    this.data = ''
    nodes.forEach((node) => this.append(node))
  }
  remove() {
    if (!this.parent) return
    this.parent.children.splice(this.parent.children.indexOf(this), 1)
    this.parent = undefined
  }
}
function fixture() {
  let id = 0,
    now = 0
  const queue = new Map()
  const host = new TextHost()
  const document = host.ownerDocument
  const createElement = document.createElement
  document.createElement = () => {
    const node = createElement()
    node.style.setProperty = (key, value) => node.style.set(key, value)
    return node
  }
  const painter = createLivePainter(host, {
    characterClass: 'character',
    frames: {
      request(callback) {
        queue.set(++id, callback)
        return id
      },
      cancel(frame) {
        queue.delete(frame)
      },
    },
  })
  const tick = (ms = 16) => {
    now += ms
    const pending = [...queue.values()]
    queue.clear()
    pending.forEach((callback) => callback(now))
  }
  const drain = () => {
    let remaining = 20000
    while (queue.size && remaining-- > 0) tick()
    assert.ok(remaining > 0, 'painter must become idle')
  }
  return { host, painter, tick, drain, size: () => queue.size, now: () => now }
}
const opacity = (node) => Number(node.style.get('--reply-character-opacity'))

test('characters enter at 25ms intervals and fade independently for 200ms', () => {
  const { host, painter, tick, drain } = fixture()
  painter.push('你好')
  assert.equal(host.textContent, '')
  tick(0)
  assert.equal(host.textContent, '你')
  assert.equal(opacity(host.children[1]), 0)
  tick(24)
  assert.equal(host.textContent, '你')
  assert.ok(opacity(host.children[1]) > 0)
  tick(1)
  assert.equal(host.textContent, '你好')
  assert.equal(opacity(host.children[2]), 0)
  assert.ok(opacity(host.children[1]) > opacity(host.children[2]))
  tick(175)
  assert.equal(host.children[0].textContent, '你')
  drain()
  assert.equal(host.textContent, '你好')
  assert.equal(host.children.length, 1)
})

test('completion waits for both the pending characters and the last fade', () => {
  const { host, painter, tick, drain } = fixture()
  let completed = 0
  painter.push('自然播放完毕')
  painter.finish(() => completed++)
  tick()
  assert.equal(completed, 0)
  assert.notEqual(host.textContent, '自然播放完毕')
  drain()
  assert.equal(completed, 1)
  assert.equal(host.textContent, '自然播放完毕')
  tick(1000)
  assert.equal(completed, 1)
})

test('large bursts accelerate smoothly and keep only a bounded fading tail', () => {
  const { host, painter, tick, size, now } = fixture()
  const text = '逐字显现'.repeat(300)
  painter.push(text)
  let previous = '',
    maxNodes = 0
  while (size()) {
    tick()
    assert.ok(host.textContent.startsWith(previous))
    previous = host.textContent
    maxNodes = Math.max(maxNodes, host.children.length)
  }
  assert.equal(host.textContent, text)
  assert.ok(now() < text.length * 25)
  assert.ok(maxNodes <= 32, 'settled characters must be merged into the Text node')
  assert.equal(host.children.length, 1)
})

test('idle time and stalled frames do not release a backdated opaque burst', () => {
  const { host, painter, tick, drain } = fixture()
  painter.push('已有')
  drain()
  tick(5000)
  painter.push('已有后续文字')
  tick()
  assert.equal(host.textContent, '已有后')
  assert.equal(opacity(host.children[1]), 0)
  tick(1000)
  assert.equal(host.textContent, '已有后续')
  assert.equal(opacity(host.children.at(-1)), 0)
  drain()
  assert.equal(host.textContent, '已有后续文字')
})

test('snapshots, revisions and cross-chunk combining / ZWJ graphemes do not duplicate text', () => {
  const { host, painter, tick, drain } = fixture()
  painter.push('已有快照', true)
  assert.equal(host.textContent, '已有快照')
  painter.push('已有快照\n新内容')
  tick()
  drain()
  assert.equal(host.textContent, '已有快照\n新内容')
  painter.push('e')
  drain()
  painter.push('e\u0301👨')
  drain()
  painter.push('e\u0301👨‍👩‍👧‍👦👍🏽')
  drain()
  assert.equal(host.textContent, 'e\u0301👨‍👩‍👧‍👦👍🏽')
  painter.push('最终')
  drain()
  assert.equal(host.textContent, '最终')
  painter.push('终')
  drain()
  assert.equal(host.textContent, '终')
})

test('flush and dynamically reduced motion cancel fades and finish the latest target', () => {
  const { host, painter, tick, size } = fixture()
  painter.push('一'.repeat(50))
  let completed = 0
  painter.finish(() => completed++)
  tick()
  painter.setReduced(true)
  assert.equal(host.textContent, '一'.repeat(50))
  assert.equal(host.children.length, 1)
  assert.equal(size(), 0)
  assert.equal(completed, 1)
  painter.push('直接显示')
  assert.equal(host.textContent, '直接显示')
  painter.setReduced(false)
  painter.push('直接显示新增')
  tick()
  painter.flush()
  assert.equal(host.textContent, '直接显示新增')
  assert.equal(size(), 0)
})

test('new content invalidates a completion callback and dispose removes all pending work', () => {
  const { host, painter, tick, drain, size } = fixture()
  let stale = 0,
    current = 0
  painter.push('旧文本')
  painter.finish(() => stale++)
  tick()
  painter.push('修订后的文本')
  painter.finish(() => current++)
  drain()
  assert.equal(stale, 0)
  assert.equal(current, 1)
  painter.push('修订后的文本还有尾字')
  painter.finish(() => stale++)
  painter.dispose()
  assert.equal(size(), 0)
  assert.equal(host.children.length, 0)
  painter.push('迟到内容')
  painter.finish(() => stale++)
  tick()
  assert.equal(stale, 0)
})
