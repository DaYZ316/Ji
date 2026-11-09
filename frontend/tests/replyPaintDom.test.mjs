import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'

let writingContext,
  writing = true,
  cursor = 0,
  slots = [],
  effects = [],
  stateWrites = 0,
  now = 0,
  nextId = 0,
  progress = 0
const frames = new Map()
mock.method(performance, 'now', () => now)
globalThis.requestAnimationFrame = (callback) => {
  const id = ++nextId
  frames.set(id, callback)
  return id
}
globalThis.cancelAnimationFrame = (id) => frames.delete(id)
globalThis.Node = { TEXT_NODE: 3 }
mock.module('react', {
  namedExports: {
    ...React,
    useContext: (context) =>
      context === writingContext
        ? writing
        : () => {
            progress++
          },
    useState: (initial) => {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = typeof initial === 'function' ? initial() : initial
      return [
        slots[i],
        () => {
          stateWrites++
        },
      ]
    },
    useRef: (initial) => {
      const i = cursor++
      return (slots[i] ??= { current: initial })
    },
    useLayoutEffect: (create, deps) => {
      const i = cursor++,
        before = slots[i]
      if (!before || deps.some((item, index) => item !== before.deps[index])) {
        before?.cleanup?.()
        const effect = { create, deps }
        slots[i] = effect
        effects.push(effect)
      }
    },
  },
})
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default {incoming:"incoming"}',
      }
    return nextLoad(url, context)
  },
})
const { ReplyWriting } = await import('../src/pages/training/replyTextPlugin.ts')
writingContext = ReplyWriting
const { JioReplyText } = await import('../src/pages/training/JioReplyText.tsx')

class Span {
  dataset = {}
  firstChild = null
  constructor(text = '') {
    this.textContent = text
  }
  get textContent() {
    return this.firstChild?.nodeValue ?? ''
  }
  set textContent(value) {
    this.firstChild = value
      ? {
          nodeType: 3,
          nodeValue: value,
          appendData(value) {
            this.nodeValue += value
          },
          deleteData(start, count) {
            this.nodeValue = this.nodeValue.slice(0, start) + this.nodeValue.slice(start + count)
          },
        }
      : null
  }
}
const nodes = []
function render(text) {
  const child = JioReplyText.type({ text })
  if (typeof child === 'string') return child
  cursor = 0
  const fragment = child.type(child.props)
  React.Children.toArray(fragment.props.children).forEach((span, index) => {
    nodes[index] ??= new Span(span.props.children ?? '')
    span.props.ref.current = nodes[index]
  })
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return nodes.map((node) => node.textContent).join('')
}
function advance(end) {
  while (now < end) {
    now += 16
    const pending = [...frames]
    frames.clear()
    for (const [, callback] of pending) callback(now)
  }
}
const unmount = () => slots.forEach((slot) => slot?.cleanup?.())

test('the actual leaf paints between prop commits using two stable spans and no React state updates', () => {
  render('开头')
  const prefixNode = nodes[0].firstChild
  render('开头' + '字'.repeat(15))
  advance(48)
  const midway = nodes.map((node) => node.textContent).join('')
  assert.ok(midway.length > 2 && midway.length < 17)
  render('开头' + '字'.repeat(30))
  advance(350)
  assert.equal(nodes.map((node) => node.textContent).join(''), '开头' + '字'.repeat(30))
  assert.equal(nodes[0].firstChild, prefixNode)
  assert.equal(nodes.length, 2)
  assert.equal(stateWrites, 0)
  assert.ok(progress > 6)
  render('开头' + '字'.repeat(40))
  writing = false
  assert.equal(render('已完成'), '已完成')
  unmount()
  assert.equal(frames.size, 0)
})

test.after(() => {
  unmount()
  mock.restoreAll()
})
