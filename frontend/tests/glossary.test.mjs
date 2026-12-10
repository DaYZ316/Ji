import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import jioLocale from '../src/pages/training/locales/jio.zh-CN.ts'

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
    useTranslation: () => ({ t: (selector) => selector(jioLocale) }),
    initReactI18next: { type: '3rdParty', init: () => {} },
  },
})

mock.module('../src/pages/training/JioCopyButton.tsx', {
  namedExports: {
    JioCopyButton: () => null,
  },
})

const { GLOSSARY_TERM_IDS, tokenizeGlossaryTerms } =
  await import('../src/shared/ui/glossary/terms.ts')
const { createExerciseNameMatcher } = await import('../src/shared/ui/glossary/exerciseMatcher.ts')
const { ExerciseIndexContext } = await import('../src/shared/ui/glossary/ExerciseIndexContext.ts')
const { GlossaryText } = await import('../src/shared/ui/glossary/GlossaryText.tsx')
const { JioMarkdown } = await import('../src/pages/training/JioMarkdown.tsx')

test('tokenizeGlossaryTerms matches all 11 terms with longest-match precedence', () => {
  const cases = [
    ['目标 RPE 8，保留 RIR 2', ['rpe', 'rir']],
    ['最高估算 1RM 与 Epley e1RM 趋势', ['e1rm', 'e1rm']],
    ['28 天自适应 TDEE 与 EMA 趋势体重', ['tdee', 'ema']],
    ['刷新 PR 与 PRs 纪录', ['pr', 'pr']],
    ['计算 BMI 与基础代谢率（BMR）', ['bmi', 'bmr', 'bmr']],
    ['第 4 周减载周与 Deload 安排', ['deload', 'deload']],
    ['每周 10–20 有效组与有效总容量', ['effectiveVolume', 'effectiveVolume']],
    ['下周渐进超负荷与渐进负荷建议', ['progressiveOverload', 'progressiveOverload']],
  ]

  const covered = new Set()
  for (const [sample, expectedTerms] of cases) {
    const matched = tokenizeGlossaryTerms(sample)
      .filter((segment) => segment.type === 'term')
      .map((segment) => {
        covered.add(segment.term)
        return segment.term
      })
    assert.deepEqual(matched, expectedTerms, `failed on: ${sample}`)
  }

  for (const id of GLOSSARY_TERM_IDS) {
    assert.ok(covered.has(id), `missing coverage for ${id}`)
  }

  assert.deepEqual(tokenizeGlossaryTerms('按自适应 TDEE 校准 EMA 趋势体重'), [
    { type: 'text', value: '按' },
    { type: 'term', term: 'tdee', value: '自适应 TDEE' },
    { type: 'text', value: ' 校准 ' },
    { type: 'term', term: 'ema', value: 'EMA 趋势体重' },
  ])
})

test('tokenizeGlossaryTerms avoids false positives on surrounding words and casing', () => {
  for (const text of [
    'EMAIL SCHEMA PREMIUM PRINT FORM LOGIN',
    'pr ema bmi bmr tdee rpe rir',
    'my_PR_1 RPE2 101RM v1RM',
    'RPE_8 TDEE100',
  ]) {
    const tokens = tokenizeGlossaryTerms(text)
    assert.deepEqual(tokens, [{ type: 'text', value: text }], `unexpected match in: ${text}`)
  }

  assert.deepEqual(
    tokenizeGlossaryTerms('RPE/RIR')
      .filter((segment) => segment.type === 'term')
      .map((segment) => segment.term),
    ['rpe', 'rir'],
  )
})

test('GlossaryText renders accessible italic trigger buttons in SSR', () => {
  const html = renderToStaticMarkup(
    createElement(GlossaryText, { text: '第 3 组 RPE 9.5，当前估算 1RM 上升' }),
  )
  assert.ok(
    html.includes('data-glossary-term="rpe"') &&
      html.includes('aria-haspopup="dialog"') &&
      html.includes('aria-expanded="false"'),
  )
  assert.ok(html.includes('data-glossary-term="e1rm"'))
  assert.ok(html.includes('第 3 组 '))
  assert.ok(html.includes(' 9.5，当前'))
})

test('JioMarkdown converts prose/table terms while skipping code, links, and KaTeX math', () => {
  const markdown = [
    '建议本组 **RPE 8**，对应 RIR 2；也可参考 TDEE 与 BMI。',
    '',
    '| 指标 | 说明 |',
    '| --- | --- |',
    '| 减载周 | 降低有效容量并观察渐进超负荷 |',
    '',
    '行内代码 `RPE 9` 与公式 $RPE = 10 - RIR$ 以及 [TDEE 链接](https://example.com/TDEE) 不应转换。',
    '',
    '```ts',
    'const label = "RPE BMR 1RM"',
    '```',
  ].join('\n')

  const html = renderToStaticMarkup(createElement(JioMarkdown, { text: markdown }))
  assert.ok(html.includes('data-glossary-term="rpe"'))
  assert.ok(html.includes('data-glossary-term="rir"'))
  assert.ok(html.includes('data-glossary-term="tdee"'))
  assert.ok(html.includes('data-glossary-term="bmi"'))
  assert.ok(html.includes('data-glossary-term="deload"'))
  assert.ok(html.includes('data-glossary-term="effectiveVolume"'))
  assert.ok(html.includes('data-glossary-term="progressiveOverload"'))

  // Code blocks, inline code, links, and KaTeX must not wrap terms inside glossary buttons.
  assert.match(html, /<code>RPE 9<\/code>/)
  assert.match(html, /<a[^>]*href="https:\/\/example\.com\/TDEE"[^>]*>.*?TDEE 链接<\/a>/)
  assert.ok(!html.includes('data-glossary-term="bmr"'))
  assert.ok(!html.includes('data-glossary-term="e1rm"'))
  assert.ok(html.includes('class="katex'))
})

test('createExerciseNameMatcher enforces longest-match, priority, min-length, and word boundaries', () => {
  const matcher = createExerciseNameMatcher([
    {
      id: 'bench-medium',
      origin: 'SYSTEM',
      names: ['杠铃平板卧推（中握距）', 'Barbell Bench Press - Medium Grip'],
      aliases: ['卧推'],
    },
    {
      id: 'bench-base',
      origin: 'SYSTEM',
      names: ['杠铃卧推', 'Barbell Bench Press'],
      aliases: ['扁', 'XY'],
    },
    {
      id: 'clean-official',
      origin: 'SYSTEM',
      names: ['高翻', 'Clean'],
      aliases: [],
    },
    {
      id: 'situp-official',
      origin: 'SYSTEM',
      names: ['仰卧起坐', 'Sit-Up'],
      aliases: [],
    },
    {
      id: 'custom-curl',
      origin: 'CUSTOM',
      names: ['哑铃弯举'],
      aliases: ['杠铃卧推'],
    },
  ])

  // Chinese longest match + primary name precedence over another exercise alias
  assert.deepEqual(matcher.tokenize('今天做杠铃平板卧推（中握距）和杠铃卧推 4 组'), [
    { type: 'text', value: '今天做' },
    { type: 'exercise', exerciseId: 'bench-medium', value: '杠铃平板卧推（中握距）' },
    { type: 'text', value: '和' },
    { type: 'exercise', exerciseId: 'bench-base', value: '杠铃卧推' },
    { type: 'text', value: ' 4 组' },
  ])

  // Multi-word / hyphenated English names match case-insensitively with ASCII boundaries
  assert.deepEqual(
    matcher.tokenize('Try barbell bench press - medium grip, sit-up, and MyBarbell Bench PressX'),
    [
      { type: 'text', value: 'Try ' },
      { type: 'exercise', exerciseId: 'bench-medium', value: 'barbell bench press - medium grip' },
      { type: 'text', value: ', ' },
      { type: 'exercise', exerciseId: 'situp-official', value: 'sit-up' },
      { type: 'text', value: ', and MyBarbell Bench PressX' },
    ],
  )

  // Single-word pure-ASCII names require capitalization to prevent lowercase prose false positives
  assert.deepEqual(matcher.tokenize('Keep clean form before Clean sets'), [
    { type: 'text', value: 'Keep clean form before ' },
    { type: 'exercise', exerciseId: 'clean-official', value: 'Clean' },
    { type: 'text', value: ' sets' },
  ])

  // Short 1-char CJK and <=2-char ASCII aliases are ignored
  assert.deepEqual(matcher.tokenize('扁 XY'), [{ type: 'text', value: '扁 XY' }])
})

test('GlossaryText and JioMarkdown render exercise triggers alongside glossary terms while skipping code/links/math', () => {
  const matcher = createExerciseNameMatcher([
    {
      id: 'squat-id',
      origin: 'SYSTEM',
      names: ['杠铃深蹲', 'Barbell Squat'],
      aliases: [],
    },
  ])

  const inlineHtml = renderToStaticMarkup(
    createElement(
      ExerciseIndexContext.Provider,
      { value: matcher },
      createElement(GlossaryText, {
        text: '主项杠铃深蹲 RPE 8，推算估算 1RM',
        exercises: true,
      }),
    ),
  )
  assert.ok(inlineHtml.includes('data-exercise-term="squat-id"'))
  assert.ok(inlineHtml.includes('data-glossary-term="rpe"'))
  assert.ok(inlineHtml.includes('data-glossary-term="e1rm"'))

  const markdown = [
    '今日安排 **杠铃深蹲**（RPE 8）。',
    '',
    '| 动作 | 强度 |',
    '| --- | --- |',
    '| Barbell Squat | RIR 2 |',
    '',
    '行内代码 `杠铃深蹲`、公式 $Barbell Squat$ 与 [杠铃深蹲链接](https://example.com/squat) 不应转换。',
  ].join('\n')

  const mdHtml = renderToStaticMarkup(
    createElement(JioMarkdown, { text: markdown, exerciseMatcher: matcher }),
  )
  assert.ok(mdHtml.includes('data-exercise-term="squat-id"'))
  assert.ok(mdHtml.includes('data-glossary-term="rpe"'))
  assert.ok(mdHtml.includes('data-glossary-term="rir"'))
  assert.match(mdHtml, /<code>杠铃深蹲<\/code>/)
  assert.match(mdHtml, /<a[^>]*href="https:\/\/example\.com\/squat"[^>]*>.*?杠铃深蹲链接<\/a>/)
})
