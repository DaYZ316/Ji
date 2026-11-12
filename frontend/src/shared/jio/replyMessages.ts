export type Reasoning = { text: string; kind: 'THINKING' | 'SUMMARY'; state: string }
export type ReplyMetadata = { reasoning?: Reasoning; revision?: number }
export type ReplySnapshot = {
  text: string
  state: string
  revision: number
  reasoning?: Reasoning
  sourceRevision?: number
}
type Channel = {
  snapshot?: ReplySnapshot
  textSnapshot?: ReplySnapshot
  listeners: Set<() => void>
}
let owner = ''
let generation = 0
const channels = new Map<string, Channel>()
const scopeListeners = new Set<() => void>()
export const replyScope = () => owner + ':' + generation
export const subscribeReplyScope = (listener: () => void) => {
  scopeListeners.add(listener)
  return () => {
    scopeListeners.delete(listener)
  }
}
export function setReplyOwner(userId: string) {
  if (owner === userId) return
  owner = userId
  generation++
  channels.forEach((channel) => {
    channel.snapshot = undefined
    channel.textSnapshot = undefined
    channel.listeners.forEach((fn) => fn())
  })
  channels.clear()
  scopeListeners.forEach((fn) => fn())
}
export function replyKey(taskId: string, entryId: string, scope = replyScope()) {
  return JSON.stringify([scope, taskId, entryId])
}
export function replyChannel(key: string) {
  let channel = channels.get(key)
  if (!channel) {
    channel = { listeners: new Set() }
    channels.set(key, channel)
  }
  const current = channel
  const scope = replyScope()
  return {
    get: () => current.snapshot,
    getText: () => current.textSnapshot,
    subscribe: (listener: () => void) => {
      current.listeners.add(listener)
      return () => {
        current.listeners.delete(listener)
      }
    },
    publish: (text: string, state = 'COMPLETE', live = false, metadata?: ReplyMetadata) => {
      if (scope !== replyScope()) return
      const before = current.snapshot
      if (before) {
        if (
          metadata?.revision !== undefined &&
          before.sourceRevision !== undefined &&
          metadata.revision < before.sourceRevision
        )
          return
        if (
          before.text === text &&
          before.state === state &&
          JSON.stringify(before.reasoning) ===
            JSON.stringify(metadata?.reasoning ?? before.reasoning) &&
          (metadata?.revision === undefined || metadata.revision === before.sourceRevision)
        )
          return
        if (before.state !== 'STREAMING' && state === 'STREAMING') return
        if (!live && state === 'STREAMING' && before.text.length > text.length) return
      }
      current.snapshot = {
        text,
        state,
        revision: (before?.revision ?? 0) + 1,
        reasoning: metadata?.reasoning ?? before?.reasoning,
        sourceRevision: metadata?.revision ?? before?.sourceRevision,
      }
      if (
        !current.textSnapshot ||
        current.textSnapshot.text !== text ||
        current.textSnapshot.state !== state
      )
        current.textSnapshot = { text, state, revision: (current.textSnapshot?.revision ?? 0) + 1 }
      current.listeners.forEach((fn) => fn())
    },
  }
}
