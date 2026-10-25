import type { ReactNode } from 'react'
import type { ErrorDescription } from '@/shared/api/errors'
import { createCountdown } from './countdown'

export type ToastTone = 'success' | 'info' | 'warning' | 'error'
export type ToastTitle =
  | 'request'
  | 'session'
  | 'account'
  | 'membership'
  | 'connection'
  | 'login'
  | 'register'
  | 'password'
  | 'logout'
  | 'users'
  | 'denied'
export type ToastOptions = {
  id?: string
  title: ReactNode
  description?: ReactNode
  tone?: ToastTone
  duration?: number
}
export type ErrorToastOptions = {
  id: string
  title: ToastTitle
  error: ErrorDescription
}
export type ToastEntry = Omit<ToastOptions, 'id' | 'tone' | 'duration'> & {
  id: string
  tone: ToastTone
  duration: number
  revision: number
  open: boolean
}
const durations = { success: 4000, info: 5000, warning: 8000, error: 8000 }

export function createToastStore() {
  let entries: ToastEntry[] = []
  let sequence = 0
  let active = false
  const listeners = new Set<() => void>()
  const pauses = new Set<string>()
  const clocks = new Map<string, { revision: number; clock: ReturnType<typeof createCountdown> }>()
  const exits = new Map<string, ReturnType<typeof setTimeout>>()
  const visible = () => entries.slice(0, 3)
  function sync() {
    const showing = visible().filter((entry) => entry.open)
    if (showing.length === 0) {
      pauses.delete('interaction')
      pauses.delete('pointer')
      pauses.delete('focus')
    }
    for (const [id, timer] of clocks) {
      if (!showing.some((entry) => entry.id === id && entry.revision === timer.revision)) {
        timer.clock.pause()
        clocks.delete(id)
      }
    }
    for (const entry of showing) {
      let timer = clocks.get(entry.id)
      if (!timer) {
        timer = {
          revision: entry.revision,
          clock: createCountdown(entry.duration, () => dismiss(entry.id)),
        }
        clocks.set(entry.id, timer)
      }
      if (active && pauses.size === 0) timer.clock.resume()
      else timer.clock.pause()
    }
  }
  function publish() {
    sync()
    listeners.forEach((listener) => listener())
  }
  function finish(id: string, revision: number) {
    if (!entries.some((entry) => entry.id === id && entry.revision === revision && !entry.open))
      return
    clearTimeout(exits.get(id))
    exits.delete(id)
    entries = entries.filter((entry) => entry.id !== id)
    publish()
  }
  function show(options: ToastOptions) {
    const id = options.id ?? `toast-${++sequence}`
    const previous = entries.find((entry) => entry.id === id)
    const tone = options.tone ?? 'info'
    const entry: ToastEntry = {
      ...options,
      id,
      tone,
      duration: options.duration ?? durations[tone],
      revision: ++sequence,
      open: true,
    }
    clearTimeout(exits.get(id))
    exits.delete(id)
    entries = previous
      ? entries.map((item) => (item.id === id ? entry : item))
      : [...entries, entry]
    publish()
    return id
  }
  function dismiss(id: string) {
    const entry = entries.find((item) => item.id === id)
    if (!entry?.open) return
    if (!visible().includes(entry)) {
      entries = entries.filter((item) => item !== entry)
    } else {
      entries = entries.map((item) => (item === entry ? { ...item, open: false } : item))
      exits.set(
        id,
        setTimeout(() => finish(id, entry.revision), 120),
      )
    }
    publish()
  }
  function clear() {
    for (const timer of exits.values()) clearTimeout(timer)
    exits.clear()
    entries = []
    publish()
  }
  return {
    getSnapshot: () => entries,
    subscribe(this: void, listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    show,
    update(this: void, id: string, options: Partial<Omit<ToastOptions, 'id'>>) {
      const entry = entries.find((item) => item.id === id)
      if (entry) show({ ...entry, ...options, id })
    },
    dismiss,
    clear,
    finish,
    pause(reason: string) {
      pauses.add(reason)
      sync()
    },
    resume(reason: string) {
      pauses.delete(reason)
      sync()
    },
    start() {
      active = true
      sync()
    },
    stop() {
      active = false
      for (const [id, timer] of exits) {
        clearTimeout(timer)
        entries = entries.filter((entry) => entry.id !== id)
      }
      exits.clear()
      pauses.clear()
      sync()
    },
  }
}
