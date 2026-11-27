import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
  namedExports: {
    useTranslation: () => ({ t: (selector) => selector(locale) }),
    initReactI18next: { type: '3rdParty', init: () => {} },
  },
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

const fixture = readFileSync(new URL('./fixtures/markdown-reading.md', import.meta.url), 'utf8')
const textOf = (html) => html.replace(/<[^>]*>/g, '')

test('reading fixture preserves semantic emphasis, superscript, subscript and literal escapes', () => {
  const html = render(fixture)
  assert.match(html, /<strong>粗体<\/strong>/)
  assert.match(html, /<em>斜体<\/em>/)
  assert.match(html, /<em><strong>粗斜体<\/strong><\/em>/)
  assert.match(html, /<del>删除线<\/del>/)
  assert.match(html, /x<sup>2<\/sup>/)
  assert.match(html, /H<sub>2<\/sub>O/)
  assert.ok(textOf(html).includes('^不是上标^、~不是下标~'))
  for (let level = 1; level <= 6; level++) assert.ok(html.includes('<h' + level))
  assert.match(html, /<ol start="3">/)
  assert.match(html, /class="taskItem"/)
  assert.match(html, /type="checkbox" disabled="" checked=""/)
  for (const align of ['left', 'center', 'right'])
    assert.ok(html.includes('data-align="' + align + '"'))
})

test('safe HTML collapses by default, renders its Markdown body and never activates code examples', () => {
  const html = render(fixture)
  assert.match(html, /<details class="details">\s*<summary>可折叠内容<\/summary>/)
  assert.ok(html.includes('<strong>折叠体粗体</strong>'))
  assert.match(html, /<mark>标记<\/mark>/)
  assert.match(html, /<kbd>Enter<\/kbd>/)
  assert.ok(!html.includes('<details open'))
  assert.ok(!html.includes('onclick='))
  assert.ok(html.includes('&lt;details&gt;&lt;summary&gt;代码中的标签不激活'))
  assert.equal((html.match(/<details /g) ?? []).length, 1)
  assert.ok(html.includes('<math'))
  assert.ok(!html.includes('katex-error'))
})

test('links, footnotes and backreferences retain safe attributes and use message-local anchors', () => {
  const html = renderToStaticMarkup(
    createElement(
      'div',
      null,
      createElement(JioMarkdown, { text: fixture }),
      createElement(JioMarkdown, { text: fixture }),
    ),
  )
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(new Set(ids).size, ids.length)
  const targets = [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1])
  assert.ok(targets.length >= 8)
  for (const target of targets) assert.ok(ids.includes(target), target)
  assert.ok(html.includes('data-footnote-ref="true"'))
  assert.ok(html.includes('data-footnote-backref="true"'))
  assert.ok(html.includes('脚注'))
  assert.ok(html.includes('返回正文'))
  assert.ok(!html.includes('Footnotes'))
  assert.ok(html.includes('title="参考资料"'))
  assert.ok(html.includes('rel="noopener noreferrer"'))
})

test(
  'actual code plugin emits Ji syntax tokens, preserves copy text and handles unknown languages',
  { timeout: 10000 },
  async () => {
    const { codeHighlighter } = await import('../src/pages/training/markdownCode.ts')
    const source = '// 注释\nconst sum = (a, b) => "text" + 3;'
    await new Promise((resolve) => {
      const result = codeHighlighter.highlight(
        { code: source, language: 'javascript', themes: codeHighlighter.getThemes() },
        resolve,
      )
      if (result) resolve(result)
    })
    copies.length = 0
    const html = render('```javascript\n' + source + '\n```')
    for (const token of ['keyword', 'comment', 'string', 'number'])
      assert.ok(html.includes('data-syntax="' + token + '"'), token)
    assert.ok(copies.includes(source))
    assert.ok(!html.includes('style='))
    const unknown = render('```not-a-language\n<img onerror="alert(1)">\n```')
    assert.ok(unknown.includes('&lt;img onerror='))
    assert.ok(!unknown.includes('<img'))
    assert.ok(render('    plain code').includes('纯文本'))
  },
)

test('reading fixture survives streaming, terminal rendering and unsafe raw attributes', () => {
  for (const streaming of [false, true]) {
    const html = render(fixture, streaming)
    const semantic = html.replace(/<\/?span\b[^>]*>/g, '')
    assert.ok(semantic.includes('<strong>粗体</strong>'))
    assert.ok(semantic.includes('<strong>折叠体粗体</strong>'))
    assert.ok(html.includes('class="katex'))
    assert.ok(!html.includes('aria-busy="true"'))
    assert.ok(!html.includes('ji-pending-'))
  }
  const html = render(
    '<details id="evil" style="color:red" open><summary onclick="bad()">标题</summary>\n正文\n</details>\n\n<iframe src="https://example.com"></iframe>\n\n<sup style="color:red">2</sup>',
  )
  assert.ok(!html.includes('id="evil"'))
  assert.ok(!html.includes('style='))
  assert.ok(!html.includes('<iframe'))
  assert.ok(!html.includes('onclick='))
  assert.ok(html.includes('<sup>2</sup>'))
})
