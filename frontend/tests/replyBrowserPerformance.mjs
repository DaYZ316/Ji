import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { build, preview } from 'vite'

const production = process.argv.includes('--production')
let server, out
let origin = process.env.REPLY_PROFILE_ORIGIN || 'http://127.0.0.1:5173'
if (production) {
  out = await mkdtemp(join(tmpdir(), 'ji-reply-build-'))
  await build({
    resolve: { alias: [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] },
    build: {
      outDir: out,
      emptyOutDir: true,
      rollupOptions: { input: 'tests/fixtures/replyBrowser.html' },
    },
  })
  server = await preview({
    build: { outDir: out },
    preview: { port: 0, strictPort: false, host: '127.0.0.1', proxy: {} },
  })
  origin = server.resolvedUrls.local[0].replace(/\/$/, '')
}
const profile = await mkdtemp(join(tmpdir(), 'ji-reply-chrome-'))
const chrome = spawn(
  process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
  ],
)
let stderr = ''
const endpoint = await new Promise((resolve, reject) => {
  chrome.on('error', reject)
  chrome.stderr.on('data', (data) => {
    stderr += data
    const match = stderr.match(/DevTools listening on (ws:\/\/\S+)/)
    if (match) resolve(match[1])
  })
})
const socket = new WebSocket(endpoint)
await once(socket, 'open')
let serial = 0
const pending = new Map()
let trace = []
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data)
  if (message.method === 'Tracing.dataCollected') trace.push(...message.params.value)
  if (!message.id) return
  const request = pending.get(message.id)
  if (!request) return
  pending.delete(message.id)
  if (message.error) request.reject(new Error(JSON.stringify(message.error)))
  else request.resolve(message.result)
}
const call = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = ++serial
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params, sessionId }))
  })
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
try {
  for (const [size, shape, cpu] of [
    [1000, 'paragraph', 1],
    [20000, 'markdown', 1],
    [20000, 'markdown', 4],
    [20000, 'paragraph', 4],
    [20000, 'list', 4],
    [20000, 'code', 4],
    [20000, 'table', 4],
  ]) {
    if (
      process.env.REPLY_PROFILE_CASE &&
      !process.env.REPLY_PROFILE_CASE.split(',').includes(`${shape}:${cpu}:${size}`)
    )
      continue
    const { targetId } = await call('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true })
    await call('Runtime.enable', {}, sessionId)
    await call('Emulation.setCPUThrottlingRate', { rate: cpu }, sessionId)
    await call(
      'Page.navigate',
      { url: origin + '/tests/fixtures/replyBrowser.html?size=' + size + '&shape=' + shape },
      sessionId,
    )
    const evaluate = async (expression, awaitPromise = false) => {
      const result = await call(
        'Runtime.evaluate',
        { expression, awaitPromise, returnByValue: true },
        sessionId,
      )
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
      return result.result.value
    }
    let ready = false
    for (let i = 0; i < 240; i++) {
      await wait(250)
      if (await evaluate('window.profileReady === true')) {
        ready = true
        break
      }
    }
    if (!ready)
      throw new Error(
        'Harness did not become ready: ' + (await evaluate('document.body.innerText')),
      )
    if (process.argv.includes('--trace')) {
      trace = []
      await call('Profiler.enable', {}, sessionId)
      await call('Profiler.start', {}, sessionId)
      await call('Tracing.start', {
        categories: 'devtools.timeline,v8,toplevel',
        transferMode: 'ReportEvents',
      })
    }
    const replay = evaluate('window.runReplay()', true)
    await evaluate('document.querySelector("textarea")?.focus()')
    for (let i = 0; i < 12; i++) {
      await wait(250)
      await evaluate('window.profileInput()')
      await call('Input.insertText', { text: '测' }, sessionId)
    }
    const result = await replay
    if (process.argv.includes('--trace')) {
      const { profile } = await call('Profiler.stop', {}, sessionId)
      result.cpuProfile = profile.nodes
        .filter((node) => node.hitCount)
        .sort((a, b) => b.hitCount - a.hitCount)
        .slice(0, 12)
        .map((node) => ({ hits: node.hitCount, ...node.callFrame }))
      await call('Tracing.end')
      await wait(500)
      const main = new Set(
        trace
          .filter((event) => event.name === 'thread_name' && event.args.name === 'CrRendererMain')
          .map((event) => event.pid + ':' + event.tid),
      )
      const times = new Map()
      for (const event of trace)
        if (event.dur && main.has(event.pid + ':' + event.tid)) {
          const before = times.get(event.name) || { total: 0, max: 0, count: 0 }
          before.total += event.dur / 1000
          before.max = Math.max(before.max, event.dur / 1000)
          before.count++
          times.set(event.name, before)
        }
      result.trace = [...times].sort((a, b) => b[1].total - a[1].total).slice(0, 12)
    }
    if (process.argv.includes('--trace'))
      result.slowCalls = trace
        .filter((event) => event.name === 'FunctionCall' && event.dur > 15000)
        .sort((a, b) => b.dur - a.dur)
        .slice(0, 8)
        .map((event) => ({ ms: event.dur / 1000, args: event.args }))
    console.log(JSON.stringify({ production, cpu, ...result }))
    assert.equal(result.workerErrors.length, 0, 'Worker must not silently fall back')
    assert.equal(result.finalMatches, true, 'final DOM must match the received Markdown')
    assert.equal(result.historyStable, true, 'history DOM must remain stable')
    assert.ok(result.frameP95 <= (cpu === 1 ? 25 : 1000 / 30 + 0.2), 'frame interval budget')
    if (cpu === 1) {
      assert.ok(result.maxReact <= 16, 'React render budget')
      assert.ok(result.maxWork <= 16, 'render through commit budget')
    }
    assert.equal(result.longTasks, 0, 'no repeated main-thread long tasks after warmup')
    if (size === 1000) {
      const scroll = await evaluate('window.checkScroll()', true)
      assert.equal(scroll, true, 'reading above the bottom must keep its scroll position')
      await call(
        'Emulation.setEmulatedMedia',
        { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
        sessionId,
      )
      const reduced = await evaluate('window.checkReduced()', true)
      assert.equal(reduced, true, 'reduced motion must show the latest source')
      await call('Emulation.setEmulatedMedia', { features: [] }, sessionId)
      const fallback = await evaluate('window.checkFailure()', true)
      assert.equal(
        fallback,
        true,
        'Worker failure must keep text readable and parse final Markdown',
      )
      const stopped = await evaluate('window.checkStop()', true)
      assert.equal(stopped, true, 'late streaming must not overwrite a stopped reply')
      console.log(JSON.stringify({ production, checks: { scroll, reduced, fallback, stopped } }))
    }
    await call('Target.closeTarget', { targetId })
  }
} finally {
  socket.close()
  chrome.kill()
  server?.httpServer.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  if (out) await rm(out, { recursive: true, force: true })
}
