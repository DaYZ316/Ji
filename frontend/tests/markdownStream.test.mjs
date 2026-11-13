import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createMarkdownBuffer, prepareMarkdown } from '../src/pages/training/markdownStream.ts'

const kinds = (result) => [...result.pending.values()].map(({ kind, inline }) => [kind, inline])

test('each formula waits for its actual delimiter, independent of the reply ending', () => {
  for (const [open, close, inline] of [
    ['$', '$', true],
    ['$$', '$$', false],
    ['\\(', '\\)', true],
    ['\\[', '\\]', false],
  ]) {
    const partial = prepareMarkdown(open + 'x^2', true)
    assert.deepEqual(kinds(partial), [['math', inline]])
    assert.ok(!partial.text.includes('x^2'))
    const complete = prepareMarkdown(open + 'x^2' + close + '\n后续正文仍在生成', true)
    assert.equal(complete.pending.size, 0)
    assert.ok(complete.text.includes('x^2'))
  }
})

test('tables wait through complete rows until a blank line, next block or terminal reply', () => {
  const table = '| 动作 | 组数 |\n| --- | ---: |\n| 深蹲 | 3 |\n'
  assert.deepEqual(kinds(prepareMarkdown(table, true)), [['table', false]])
  assert.deepEqual(kinds(prepareMarkdown('| 动作 |', true)), [['table', false]])
  for (const suffix of ['\n继续说明', '接下来是休息安排\n']) {
    const result = prepareMarkdown(table + suffix, true)
    assert.equal(result.pending.size, 0)
    assert.equal(result.text, table + suffix)
  }
  assert.equal(prepareMarkdown(table, false).text, table)
})

test('fenced code cannot be completed by a shorter fence or by Markdown remend', () => {
  const source = '````ts\nconst formula = "$x$"\n```\n'
  assert.deepEqual(kinds(prepareMarkdown(source, true)), [['code', false]])
  assert.deepEqual(kinds(prepareMarkdown(source + '````', true)), [['code', false]])
  assert.equal(prepareMarkdown(source + '````\n', true).text, source + '````\n')
  const tilde = '~~~text\n\\[x\\]\n~~~\n'
  assert.equal(prepareMarkdown(tilde, true).text, tilde)
})

test('inline code, escaped delimiters and ordinary currency are kept literal', () => {
  const source = '`$x$`、``\\(x\\)``、\\$20，以及 $5 和 $10'
  const result = prepareMarkdown(source, true)
  assert.equal(result.pending.size, 0)
  assert.equal(result.text, source.replace(' $5 ', ' \\$5 ').replace(' $10', ' \\$10'))
})

test('nested list and quote structure placeholders retain their container', () => {
  const table = '- | 动作 | 组数 |\n  | --- | --- |\n  | 深蹲 | 3 |\n'
  const pending = prepareMarkdown(table, true)
  assert.deepEqual(kinds(pending), [['table', false]])
  assert.ok(pending.text.startsWith('- ```ji-pending\n  '))
  const quote = '> ```ts\n> const x = 1\n'
  assert.ok(prepareMarkdown(quote, true).text.startsWith('> ```ji-pending\n> '))
  const math = prepareMarkdown('> \\[\n> x^2\n> \\]\n', true)
  assert.equal(math.pending.size, 0)
  assert.ok(math.text.includes('> $$\n> x^2\n> $$'))
})

test('stopping or finishing drops every skeleton and preserves incomplete source as code', () => {
  for (const source of [
    '说明 $x +',
    '$$\nx +',
    '\\[x +',
    '```ts\nconst x =',
    '| 动作 |\n| --- |\n| 深蹲',
  ]) {
    const result = prepareMarkdown(source, false)
    assert.equal(result.pending.size, 0)
    assert.ok(!result.text.includes('ji-pending-'))
    assert.ok(
      result.text.includes(
        source.includes('const') ? 'const x =' : source.includes('深蹲') ? '深蹲' : 'x +',
      ),
    )
  }
})

test('incremental cache matches fresh scanning across structure boundaries and source revisions', () => {
  const prepare = createMarkdownBuffer()
  const source =
    '建议\n\n- 热身五分钟\n\n| 动作 | 组数 |\n| --- | --- |\n| 深蹲 | 3 |\n\n\\[x^2\\]\n\n```text\n内容\n\n仍在同一代码块\n```\n\n收尾'
  for (let end = 1; end <= source.length; end++) {
    const text = source.slice(0, end)
    assert.deepEqual(prepare(text, true), prepareMarkdown(text, true))
  }
  assert.deepEqual(prepare(source, false), prepareMarkdown(source, false))
  assert.deepEqual(prepare('持久化修订 $x$', false), prepareMarkdown('持久化修订 $x$', false))
})

test('long replies retain stable prefixes while the active structure is waiting', () => {
  const prepare = createMarkdownBuffer()
  const prefix = '训练建议段落\n\n'.repeat(2000)
  prepare(prefix, true)
  for (const tail of ['$$x', '$$x^2', '$$x^2$$\n\n结束']) {
    assert.deepEqual(prepare(prefix + tail, true), prepareMarkdown(prefix + tail, true))
  }
})

test('safe HTML boundaries preserve nested Markdown while fenced and inline HTML examples remain literal', () => {
  const source = '<details><summary>标题</summary>\n**内容**\n</details>'
  const prepared = prepareMarkdown(source, false)
  assert.ok(prepared.text.includes('</summary>\n\n'))
  assert.ok(prepared.text.includes('**内容**'))
  const code = '```html\n' + source + '\n```\n'
  assert.equal(prepareMarkdown(code, true).text, code)
  const inline = '`<details><summary>标题</summary></details>`'
  assert.equal(prepareMarkdown(inline, false).text, inline)
})

test('reading fixture incremental cache matches a fresh scan through every character and stop boundary', () => {
  const source = readFileSync(new URL('./fixtures/markdown-reading.md', import.meta.url), 'utf8')
  const prepare = createMarkdownBuffer()
  for (let end = 1; end <= source.length; end++) {
    const partial = source.slice(0, end)
    assert.deepEqual(prepare(partial, true), prepareMarkdown(partial, true), 'offset ' + end)
    if (partial.endsWith('\n')) assert.equal(prepareMarkdown(partial, false).pending.size, 0)
  }
  assert.deepEqual(prepare(source, false), prepareMarkdown(source, false))
})
