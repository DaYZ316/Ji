export type ReplySnapshot = {
  text: string
  state: string
  revision: number
}
type Channel = { snapshot?: ReplySnapshot; listeners: Set<() => void> }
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
    publish: (text: string, state = 'COMPLETE', live = false) => {
      if (scope !== replyScope()) return
      const before = current.snapshot
      if (before) {
        if (before.text === text && before.state === state) return
        if (before.state !== 'STREAMING' && state === 'STREAMING') return
        if (!live && state === 'STREAMING' && before.text.length > text.length) return
      }
      current.snapshot = { text, state, revision: (before?.revision ?? 0) + 1 }
      current.listeners.forEach((fn) => fn())
    },
  }
}
