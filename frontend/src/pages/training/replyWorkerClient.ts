import { replyScope, subscribeReplyScope } from '@/shared/jio/replyMessages'
import type { ParseReply, ReplyWorkerResult } from './replyProtocol'

type Endpoint = { result: (result: ReplyWorkerResult) => void; failed: () => void }
const endpoints = new Map<string, Endpoint>()
const pending = new Map<string, ParseReply>()
let worker: Worker | undefined
let busy: string | undefined

function dispatch() {
  if (!worker || busy) return
  const next =
    [...pending.values()].find((request) => request.streaming) ?? pending.values().next().value
  if (!next) return
  pending.delete(next.key)
  busy = next.key
  try {
    worker.postMessage(next)
  } catch {
    fail()
  }
}
function fail() {
  worker?.terminate()
  worker = undefined
  busy = undefined
  pending.clear()
  endpoints.forEach((endpoint) => endpoint.failed())
}
subscribeReplyScope(() => {
  fail()
  endpoints.clear()
})

export function replyWorker(key: string, endpoint: Endpoint) {
  endpoints.set(key, endpoint)
  if (!worker && typeof Worker !== 'undefined') {
    try {
      const created = new Worker(new URL('./replyMarkdown.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker = created
      created.onmessage = (event: MessageEvent<ReplyWorkerResult>) => {
        if (worker !== created) return
        const result = event.data
        busy = undefined
        if (result.scope === replyScope()) endpoints.get(result.key)?.result(result)
        dispatch()
      }
      created.onerror = created.onmessageerror = () => {
        if (worker === created) fail()
      }
    } catch {
      queueMicrotask(fail)
    }
  }
  return {
    send(request: ParseReply) {
      if (!worker) {
        endpoint.failed()
        return
      }
      pending.set(key, request)
      dispatch()
    },
    dispose() {
      endpoints.delete(key)
      pending.delete(key)
      worker?.postMessage({ type: 'drop', key })
    },
  }
}
