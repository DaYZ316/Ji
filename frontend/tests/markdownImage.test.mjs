import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'
import locale from '../src/pages/training/locales/jio.zh-CN.ts'

registerHooks({
  load(url, context, next) {
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, {get: (_, key) => key})',
      }
    return next(url, context)
  },
})

let slots = [],
  cursor = 0
mock.module('react', {
  exports: {
    ...React,
    useRef: () => ({ current: null }),
    useState(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index)) slots[index] = initial
      return [
        slots[index],
        (value) => {
          slots[index] = value
        },
      ]
    },
  },
})
mock.module('react-i18next', {
  exports: {
    useTranslation: () => ({ t: (select) => select(locale) }),
    initReactI18next: { type: '3rdParty', init: () => {} },
  },
})
mock.module('../src/pages/training/JioCopyButton.tsx', { exports: { JioCopyButton: () => null } })
const { MarkdownImage } = await import('../src/pages/training/JioMarkdown.tsx')
const render = (props) => {
  cursor = 0
  return MarkdownImage(props)
}

test('image errors show accessible alternate text and a replacement URL recovers independently', () => {
  slots = []
  const props = { src: '/missing.png', alt: '动作示意', title: '示例' }
  const image = render(props).props.children[0].props.children
  assert.equal(image.type, 'img')
  assert.equal(image.props.loading, 'lazy')
  assert.equal(image.props.referrerPolicy, 'no-referrer')
  assert.equal(image.props.title, '示例')
  image.props.onError()
  const fallback = render(props)
  assert.equal(fallback.type, 'span')
  assert.equal(fallback.props.role, 'img')
  assert.equal(fallback.props['aria-label'], '图片未能加载：动作示意')
  const next = render({ ...props, src: '/new.png' })
  assert.equal(next.props.children[0].props.children.type, 'img')
  image.props.onError()
  assert.equal(render({ ...props, src: '/new.png' }).props.children[0].props.children.type, 'img')
})

test('a missing or blocked image source has a localized fallback without a broken img element', () => {
  slots = []
  const view = render({ src: '', alt: '' })
  assert.equal(view.type, 'span')
  assert.equal(view.props['aria-label'], '图片未能加载：图片')
})
