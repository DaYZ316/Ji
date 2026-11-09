// Controlled Node replay, not a browser frame-rate or real-model benchmark.
// Historical batching comparison; the current Worker path uses replyBrowserPerformance.mjs.
import { execFileSync } from 'node:child_process'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remend from 'remend'
import ts from 'typescript'
import { createReplyScheduler } from './fixtures/replyScheduler.mjs'
import { initialTextRun, updateTextRun } from './fixtures/replyTextRuns.mjs'
import { replyTextPlugin } from './fixtures/replyTextPlugin.mjs'

const baseline = execFileSync(
  'git',
  ['show', '69c2158:frontend/src/pages/training/useStreamingReply.ts'],
  { encoding: 'utf8' },
)
const compiled = ts.transpileModule(
  baseline.replace(/^import .*\n/, '').replace('export function', 'function'),
  {
    compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
  },
).outputText

function clock() {
  let now = 0,
    id = 0
  const timers = new Map()
  return {
    now: () => now,
    set(fn, delay) {
      const key = ++id
      timers.set(key, { at: now + delay, fn })
      return key
    },
    clear(key) {
      timers.delete(key)
    },
    advance(next, after = () => {}) {
      for (;;) {
        const first = [...timers].sort((a, b) => a[1].at - b[1].at)[0]
        if (!first || first[1].at > next) break
        now = first[1].at
        timers.delete(first[0])
        first[1].fn()
        after()
      }
      now = next
    },
  }
}

function oldTrace(initial) {
  const time = clock(),
    slots = [],
    effects = [],
    trace = []
  let cursor = 0,
    dirty = false,
    target = initial
  const useState = (value) => {
    const i = cursor++
    if (!Object.hasOwn(slots, i)) slots[i] = value
    return [
      slots[i],
      (next) => {
        if (next !== slots[i]) {
          slots[i] = next
          dirty = true
        }
      },
    ]
  }
  const useRef = (value) => {
    const i = cursor++
    return (slots[i] ??= { current: value })
  }
  const useEffect = (create, deps) => {
    const i = cursor++,
      old = slots[i]
    if (!old || deps.some((value, index) => value !== old.deps[index])) {
      old?.cleanup?.()
      const effect = { create, deps }
      slots[i] = effect
      effects.push(effect)
    }
  }
  const motion = { matches: false, addEventListener() {}, removeEventListener() {} }
  const hook = new Function(
    'useState',
    'useRef',
    'useEffect',
    'window',
    'document',
    'performance',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    compiled + '; return useStreamingReply',
  )(
    useState,
    useRef,
    useEffect,
    { matchMedia: () => motion },
    { hidden: false, addEventListener() {}, removeEventListener() {} },
    { now: time.now },
    (fn) => time.set(() => fn(time.now()), 1000 / 60),
    time.clear,
  )
  const render = () => {
    dirty = false
    cursor = 0
    trace.push(hook(target, true, true, false))
    for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  }
  render()
  trace.length = 0
  for (let i = 1; i <= 10; i++) {
    time.advance(i * 100, () => {
      if (dirty) render()
    })
    target = initial + '新增文字'.repeat(i * 10)
    render()
  }
  time.advance(1800, () => {
    if (dirty) render()
  })
  slots.forEach((slot) => slot?.cleanup?.())
  return trace
}

function newTrace(initial) {
  const time = clock(),
    trace = []
  const scheduler = createReplyScheduler(initial, (text) => trace.push(text), time)
  for (let i = 1; i <= 10; i++) {
    time.advance(i * 100)
    scheduler.push(initial + '新增文字'.repeat(i * 10))
  }
  time.advance(1800)
  scheduler.dispose()
  return trace
}

const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
function measure(initial, trace, modern) {
  const runs = new Map()
  let node = 0,
    frame = 0,
    peak = 0
  const components = {
    span: ({ children }) => {
      if (typeof children !== 'string') return createElement('span', null, children)
      if (!modern) {
        const tail = Array.from(segmenter.segment(children)).slice(-64)
        return createElement(
          Fragment,
          null,
          createElement(
            'span',
            { key: 'prefix' },
            children.slice(0, tail[0]?.index ?? children.length),
          ),
          ...tail.map((part) => createElement('span', { key: part.index }, part.segment)),
        )
      }
      const id = node++,
        before = runs.get(id)
      const run = before
        ? updateTextRun(before, children, true, frame * 50)
        : initialTextRun(children, true)
      runs.set(id, run)
      if (!run.chunks.length) return children
      return createElement(
        Fragment,
        null,
        createElement('span', { key: 'prefix' }, children.slice(0, run.chunks[0].start)),
        ...run.chunks.map((chunk) =>
          createElement('span', { key: chunk.start }, children.slice(chunk.start, chunk.end)),
        ),
      )
    },
  }
  const render = (text) => {
    node = 0
    return renderToStaticMarkup(
      createElement(
        Markdown,
        {
          remarkPlugins: [remarkGfm],
          rehypePlugins: [replyTextPlugin],
          components,
          skipHtml: true,
        },
        remend(text, { linkMode: 'text-only', katex: false }),
      ),
    )
  }
  render(initial)
  const start = performance.now()
  for (const text of trace) {
    const html = render(text)
    frame++
    peak = Math.max(peak, (html.match(/<span\b/g) ?? []).length)
  }
  return {
    updates: trace.length,
    markdownAndSsrMs: Math.round(performance.now() - start),
    peakSpans: peak,
  }
}

for (const length of [1000, 20000]) {
  const intro =
    '# 训练建议\n\n- **热身**：活动肩部\n- 正式训练\n\n| 动作 | 组数 |\n| --- | --- |\n| 深蹲 | 3 |\n\n```js\nconst sets = 3\n```\n\n'
  const initial =
    intro +
    '这是连续的中文训练说明。'.repeat(Math.ceil(length / 12)).slice(0, length - intro.length)
  const samples = Array.from({ length: 5 }, () => ({
    baseline: measure(initial, oldTrace(initial), false),
    optimized: measure(initial, newTrace(initial), true),
  }))
  const median = (key) => ({
    ...samples[0][key],
    markdownAndSsrMs: samples
      .map((sample) => sample[key].markdownAndSsrMs)
      .sort((a, b) => a - b)[2],
  })
  console.log(
    JSON.stringify({
      length: initial.length,
      baseline: median('baseline'),
      optimized: median('optimized'),
    }),
  )
}
