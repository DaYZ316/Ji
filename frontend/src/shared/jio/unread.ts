import { useSyncExternalStore } from 'react'
import type { ChatEvent } from './chatApi'

let owner = ''
let serverUnread = 0
let activeAiEditId: string | null = null
let visibleCount = 0
const listeners = new Set<() => void>()
const activeNoticeHandlers = new Set<(event: ChatEvent) => boolean>()

function recompute() {
  const next = Math.max(0, serverUnread - (activeAiEditId ? 1 : 0))
  if (next === visibleCount) return
  visibleCount = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot() {
  return visibleCount
}

export function setUnreadOwner(userId: string) {
  if (owner === userId) return
  owner = userId
  activeAiEditId = null
  serverUnread = 0
  recompute()
}

export function setUnread(next: number) {
  if (!Number.isSafeInteger(next) || next < 0 || next === serverUnread) return
  serverUnread = next
  recompute()
}

export function decrementUnread() {
  if (serverUnread === 0) return
  serverUnread -= 1
  recompute()
}

export function setActiveAiEditId(id: string | null) {
  if (activeAiEditId === id) return
  activeAiEditId = id
  recompute()
}

export function getActiveAiEditId() {
  return activeAiEditId
}

export function useUnread() {
  return useSyncExternalStore(subscribe, snapshot)
}

export function registerActiveNoticeHandler(matcher: (event: ChatEvent) => boolean): () => void {
  activeNoticeHandlers.add(matcher)
  return () => {
    activeNoticeHandlers.delete(matcher)
  }
}

export function shouldSuppressNotificationUnread(event: ChatEvent): boolean {
  if (document.visibilityState !== 'visible') return false
  for (const matcher of activeNoticeHandlers) {
    if (matcher(event)) return true
  }
  return false
}
