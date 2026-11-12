import type { LiveEvent } from './jioApi'

export type LiveReply = {
  entryId: string
  operationId: string
  createdAt: string
  text: string
  state: string
  version: number
}
const replies = new Map<string, LiveReply>()
const listeners = new Map<string, Set<() => void>>()
const metadata = new Set<() => void>()

function notify(entryId: string) {
  listeners.get(entryId)?.forEach((listener) => listener())
}
function notifyMeta() {
  metadata.forEach((listener) => listener())
}
function write(entryId: string, reply: LiveReply, before?: LiveReply) {
  replies.set(entryId, reply)
  notify(entryId)
  if (!before || before.text.length === 0 || before.state !== reply.state) notifyMeta()
}
function missing(entryId: string): LiveReply {
  return {
    entryId,
    operationId: '',
    createdAt: new Date().toISOString(),
    text: '',
    state: 'STREAMING',
    version: 0,
  }
}

export function applyLive(event: LiveEvent) {
  if (event.type === 'idle' || event.type === 'reasoning') return
  const before = replies.get(event.entryId)
  if (event.type === 'entry') {
    write(event.entryId, {
      entryId: event.entryId,
      operationId: event.operationId,
      createdAt: event.createdAt,
      text: before?.text ?? '',
      state: 'STREAMING',
      version: (before?.version ?? 0) + 1,
    })
    return
  }
  if (event.type === 'append') {
    if (!before || before.state !== 'STREAMING') return
    write(
      event.entryId,
      {
        ...before,
        text: before.text + event.text,
        version: before.version + 1,
      },
      before,
    )
    return
  }
  const current = before ?? missing(event.entryId)
  write(
    event.entryId,
    {
      ...current,
      text: event.text,
      state: event.state,
      version: current.version + 1,
    },
    before,
  )
}

export function liveReplies() {
  return [...replies.values()].sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) || left.entryId.localeCompare(right.entryId),
  )
}
export function readLive(entryId: string) {
  return replies.get(entryId)
}
export function subscribeLive(entryId: string, listener: () => void) {
  let set = listeners.get(entryId)
  if (!set) {
    set = new Set()
    listeners.set(entryId, set)
  }
  set.add(listener)
  return () => {
    set.delete(listener)
    if (!set.size) listeners.delete(entryId)
  }
}
export function subscribeLiveMeta(listener: () => void) {
  metadata.add(listener)
  return () => {
    metadata.delete(listener)
  }
}
export function releaseLive(entryId: string) {
  if (!replies.delete(entryId)) return
  notifyMeta()
}
export function clearLive() {
  replies.clear()
  listeners.forEach((set) => set.forEach((listener) => listener()))
  listeners.clear()
  notifyMeta()
}
