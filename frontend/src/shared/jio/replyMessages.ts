export type Reasoning = { text: string; kind: 'THINKING' | 'SUMMARY'; state: string }
type ReplyMetadata = { reasoning?: Reasoning; revision?: number }
type ReplySnapshot = {
  text: string
  state: string
  reasoning?: Reasoning
  sourceRevision?: number
}
type Channel = {
  snapshot?: ReplySnapshot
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
    subscribe: (listener: () => void) => {
      current.listeners.add(listener)
      return () => {
        current.listeners.delete(listener)
      }
    },
    publish: (text: string, state = 'COMPLETE', live = false, metadata?: ReplyMetadata) => {
      if (scope !== replyScope()) return
      const before = current.snapshot
      const incomingReasoning = metadata?.reasoning
      const nextReasoning =
        before?.reasoning &&
        before.reasoning.state !== 'STREAMING' &&
        incomingReasoning?.state === 'STREAMING'
          ? before.reasoning
          : !live &&
              state === 'STREAMING' &&
              before?.reasoning?.state === 'STREAMING' &&
              incomingReasoning?.state === 'STREAMING' &&
              before.reasoning.text.length > incomingReasoning.text.length
            ? before.reasoning
            : (incomingReasoning ?? before?.reasoning)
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
          JSON.stringify(before.reasoning) === JSON.stringify(nextReasoning) &&
          (metadata?.revision === undefined || metadata.revision === before.sourceRevision)
        )
          return
        if (before.state !== 'STREAMING' && state === 'STREAMING') return
        if (!live && state === 'STREAMING' && before.text.length > text.length) return
      }
      current.snapshot = {
        text,
        state,
        reasoning: nextReasoning,
        sourceRevision: metadata?.revision ?? before?.sourceRevision,
      }
      current.listeners.forEach((fn) => fn())
    },
  }
}
