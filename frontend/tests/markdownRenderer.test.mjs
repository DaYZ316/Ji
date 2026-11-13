import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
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
mock.module('react-i18next', {
  namedExports: { useTranslation: () => ({ t: (selector) => selector(locale) }) },
})
const copies = []
mock.module('../src/pages/training/JioCopyButton.tsx', {
  namedExports: {
    JioCopyButton({ text }) {
      copies.push(text)
      return null
    },
  },
})
const { JioMarkdown } = await import('../src/pages/training/JioMarkdown.tsx')
const render = (text, streaming = false) =>
  renderToStaticMarkup(createElement(JioMarkdown, { text, streaming }))

test('unfinished structures render a loading surface rather than partial markup', () => {
  for (const source of [
    '| 动作 |\n| --- |\n| 深蹲 |\n',
    '$$\nx^2',
    '```ts\nconst x = 1',
    '正文 $x^2',
  ]) {
    const html = render(source, true)
    assert.ok(html.includes('aria-busy="true"'))
    assert.ok(!html.includes('ji-pending-'))
    assert.ok(!html.includes('<table'))
    assert.ok(!html.includes('class="katex'))
  }
})

test('completed tables, code and four formula forms render before the reply ends', () => {
  const table = render('| 动作 |\n| --- |\n| 深蹲 |\n\n后续内容', true)
  assert.ok(table.includes('<table'))
  assert.ok(table.replace(/<[^>]*>/g, '').includes('深蹲'))
  assert.ok(!table.includes('aria-busy="true"'))
  copies.length = 0
  const code = render('```ts\nconst x = "$a$"\n```\n', true)
  assert.ok(code.includes('<pre'))
  assert.ok(!code.includes('class="katex'))
  assert.ok(copies.includes('const x = "$a$"'))
  for (const source of ['$x^2$', '$$\nx^2\n$$', String.raw`\(x^2\)`, String.raw`\[x^2\]`]) {
    const html = render(source, true)
    assert.ok(html.includes('class="katex'))
    assert.ok(html.includes('<math'))
    assert.ok(!html.includes('aria-busy="true"'))
  }
})

test('terminal incomplete and invalid formulas preserve readable content without loading forever', () => {
  for (const source of ['$$\nx^2', '```ts\nconst x = 1', String.raw`$\notARealCommand{x}$`]) {
    const html = render(source)
    assert.ok(!html.includes('aria-busy="true"'))
    assert.ok(
      html.includes(
        source.includes('const')
          ? 'const x'
          : source.includes('notAReal')
            ? 'notARealCommand'
            : 'x',
      ),
    )
  }
})

test('raw HTML, active protocols and data images are not activated', () => {
  const html = render(
    '<button onclick="alert(1)">按钮</button>\n\n[危险](javascript:alert%281%29)\n\n![图像](data:image/svg+xml,test)\n\n[依据](https://example.com/source)',
  )
  assert.ok(!html.includes('<button'))
  // Raw HTML is displayed as inert text; escaped attributes never become markup.
  assert.ok(html.includes('&lt;button onclick=&quot;alert(1)&quot;&gt;'))
  assert.ok(!html.includes('href="javascript:'))
  assert.ok(!html.includes('src="data:'))
  assert.ok(html.includes('href="https://example.com/source"'))
  assert.ok(html.includes('rel="noopener noreferrer"'))
})

test('currency remains text while numeric math still renders', () => {
  assert.ok(!render('价格是 $5 和 $10').includes('class="katex'))
  assert.ok(render('$2 x$').includes('class="katex'))
})
