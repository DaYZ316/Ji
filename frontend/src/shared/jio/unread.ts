import { useSyncExternalStore } from 'react'

let owner = ''
let count = 0
const listeners = new Set<() => void>()

function publish() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot() {
  return count
}

export function setUnreadOwner(userId: string) {
  if (owner === userId) return
  owner = userId
  if (count === 0) return
  count = 0
  publish()
}

export function setUnread(next: number) {
  if (!Number.isSafeInteger(next) || next < 0 || next === count) return
  count = next
  publish()
}

export function decrementUnread() {
  if (count === 0) return
  count -= 1
  publish()
}

export function useUnread() {
  return useSyncExternalStore(subscribe, snapshot)
}
