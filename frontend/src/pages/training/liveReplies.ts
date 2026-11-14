import type { Entry, LiveEvent } from './jioApi'

export type LiveReply = {
  entryId: string
  operationId: string
  createdAt: string
  text: string
  state: string
  version: number
  initialText: string
  instant: boolean
  wireText?: string
  paintedVersion?: number
  persistedVersion?: number
}
const replies = new Map<string, LiveReply>()
const retired = new Set<string>()
const listeners = new Map<string, Set<() => void>>()
const metadata = new Set<() => void>()
let version = 0

function notify(entryId: string) {
  listeners.get(entryId)?.forEach((listener) => listener())
}

function notifyMeta() {
  metadata.forEach((listener) => listener())
}

function write(entryId: string, reply: LiveReply, before?: LiveReply, persisted = false) {
  const changed = !before || before.text !== reply.text || before.state !== reply.state
  reply.version = changed ? ++version : before.version
  if (changed) {
    reply.paintedVersion = undefined
    reply.persistedVersion = undefined
  }
  if (persisted) reply.persistedVersion = reply.version
  replies.set(entryId, reply)
  if (releaseLive(entryId)) return
  if (changed || before?.initialText !== reply.initialText || before?.instant !== reply.instant)
    notify(entryId)
  if (!before || (!before.text.length && !!reply.text.length) || before.state !== reply.state)
    notifyMeta()
}

function missing(entryId: string): LiveReply {
  return {
    entryId,
    operationId: '',
    createdAt: new Date().toISOString(),
    text: '',
    state: 'STREAMING',
    version: 0,
    initialText: '',
    instant: false,
  }
}

export function applyLive(event: LiveEvent, recovered = false) {
  if (event.type === 'idle' || event.type === 'reasoning' || retired.has(event.entryId)) return
  const before = replies.get(event.entryId)
  if (before && before.persistedVersion === before.version && before.state !== 'STREAMING') return
  if (event.type === 'entry') {
    if (before) {
      before.wireText ??= ''
      return
    }
    write(event.entryId, {
      ...missing(event.entryId),
      operationId: event.operationId,
      createdAt: event.createdAt,
      wireText: '',
    })
    return
  }
  if (event.type === 'append') {
    if (!before || before.state !== 'STREAMING') return
    const wireText = (before.wireText ?? before.text) + event.text
    write(
      event.entryId,
      {
        ...before,
        wireText,
        text: before.text.startsWith(wireText) ? before.text : wireText,
      },
      before,
    )
    return
  }
  const current = before ?? missing(event.entryId)
  if (event.state === 'STREAMING' && current.state !== 'STREAMING') return
  const text =
    event.state === 'STREAMING' && current.text.startsWith(event.text) ? current.text : event.text
  write(
    event.entryId,
    {
      ...current,
      wireText: event.text,
      text,
      state: event.state,
      initialText: recovered ? text : current.initialText,
    },
    before,
  )
}

/** Saved terminal content is authoritative, but cannot retire a still-painting reply. */
export function syncSavedReplies(entries: Entry[], initial = false, freshOperation?: string) {
  for (const entry of entries) {
    if (entry.kind !== 'ASSISTANT' || typeof entry.content === 'string' || retired.has(entry.id))
      continue
    const text = entry.content.rationale ?? ''
    const state = entry.content.streamState ?? 'COMPLETE'
    const before = replies.get(entry.id)
    const historical = initial && (!freshOperation || entry.operationId !== freshOperation)
    if (historical && state !== 'STREAMING' && !before) {
      retired.add(entry.id)
      continue
    }
    if (
      state === 'STREAMING' &&
      before &&
      (before.state !== 'STREAMING' || !text.startsWith(before.text))
    )
      continue
    write(
      entry.id,
      {
        ...(before ?? missing(entry.id)),
        operationId: entry.operationId ?? '',
        createdAt: entry.createdAt,
        text,
        state,
        initialText: historical ? text : (before?.initialText ?? ''),
      },
      before,
      state !== 'STREAMING',
    )
  }
}

/** Removes live replies that are neither saved nor owned by the current operation. */
export function pruneSavedReplies(saved: Entry[], operation?: string | null) {
  const kept = new Set(saved.map((entry) => entry.id))
  let changed = false
  for (const [entryId, reply] of replies) {
    if (kept.has(entryId) || (operation && reply.operationId === operation)) continue
    retired.add(entryId)
    replies.delete(entryId)
    changed = true
  }
  if (changed) notifyMeta()
}

export function markLivePainted(entryId: string, paintedVersion: number) {
  const reply = replies.get(entryId)
  if (!reply || reply.version !== paintedVersion || reply.state === 'STREAMING') return
  reply.paintedVersion = paintedVersion
  releaseLive(entryId)
}

export function flushLiveOperation(operationId: string | null | undefined) {
  for (const [entryId, reply] of replies) {
    if (!operationId || reply.operationId !== operationId || reply.instant) continue
    replies.set(entryId, { ...reply, instant: true })
    notify(entryId)
  }
}

export function releaseLive(entryId: string) {
  const reply = replies.get(entryId)
  if (
    !reply ||
    reply.state === 'STREAMING' ||
    reply.paintedVersion !== reply.version ||
    reply.persistedVersion !== reply.version
  )
    return false
  retired.add(entryId)
  replies.delete(entryId)
  notifyMeta()
  return true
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

export function clearLive() {
  replies.clear()
  retired.clear()
  listeners.forEach((set) => set.forEach((listener) => listener()))
  notifyMeta()
}
