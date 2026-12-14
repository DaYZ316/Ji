import type { ReactNode } from 'react'
import type { ErrorDescription } from '@/shared/api/errors'
import { createCountdown } from './countdown'

export type ToastTone = 'success' | 'info' | 'warning' | 'error'
export type ToastOptions = {
  id?: string
  dedupeKey?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  tone?: ToastTone
  duration?: number
  persistent?: boolean
  onUserDismiss?: () => void
}
export type ErrorToastOptions = {
  id: string
  context?: 'save'
  error: ErrorDescription
}
export type ToastEntry = Omit<ToastOptions, 'id' | 'tone' | 'duration' | 'persistent'> & {
  id: string
  tone: ToastTone
  duration: number
  persistent: boolean
  revision: number
  open: boolean
}
const durations = { success: 4000, info: 5000, warning: 5000, error: 5000 }

function resolveDedupeKey(options: ToastOptions, tone: ToastTone): string | undefined {
  if (options.dedupeKey !== undefined) return options.dedupeKey || undefined
  if (
    (tone === 'error' || tone === 'warning') &&
    !options.actions &&
    typeof options.title === 'string' &&
    (options.description === undefined || typeof options.description === 'string')
  ) {
    return `${tone}:text:${options.title.trim()}\0${(options.description ?? '').trim()}`
  }
  return undefined
}

export function createToastStore() {
  let entries: ToastEntry[] = []
  let sequence = 0
  let active = false
  const listeners = new Set<() => void>()
  const pauses = new Set<string>()
  const clocks = new Map<string, { revision: number; clock: ReturnType<typeof createCountdown> }>()
  const exits = new Map<string, ReturnType<typeof setTimeout>>()
  const owners = new Map<string, Set<string>>()
  const visible = () => entries.slice(0, 3)

  function findEntryByCaller(callerId: string) {
    return entries.find((entry) => owners.get(entry.id)?.has(callerId))
  }

  function sync() {
    const showing = visible().filter((entry) => entry.open)
    if (showing.length === 0) {
      pauses.delete('interaction')
      pauses.delete('pointer')
      pauses.delete('focus')
    }
    for (const [id, timer] of clocks) {
      if (
        !showing.some(
          (entry) => entry.id === id && entry.revision === timer.revision && !entry.persistent,
        )
      ) {
        timer.clock.pause()
        clocks.delete(id)
      }
    }
    for (const entry of showing) {
      if (entry.persistent) continue
      let timer = clocks.get(entry.id)
      if (!timer) {
        timer = {
          revision: entry.revision,
          clock: createCountdown(entry.duration, () => closeEntry(entry.id)),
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
    owners.delete(id)
    entries = entries.filter((entry) => entry.id !== id)
    publish()
  }

  function closeEntry(entryId: string) {
    const entry = entries.find((item) => item.id === entryId)
    if (!entry?.open) return
    owners.delete(entryId)
    if (!visible().includes(entry)) {
      entries = entries.filter((item) => item !== entry)
    } else {
      entries = entries.map((item) => (item === entry ? { ...item, open: false } : item))
      exits.set(
        entryId,
        setTimeout(() => finish(entryId, entry.revision), 120),
      )
    }
    publish()
  }

  function show(options: ToastOptions) {
    const callerId = options.id ?? `toast-${++sequence}`
    const tone = options.tone ?? 'info'
    const dedupeKey = resolveDedupeKey(options, tone)
    const duration =
      options.duration && Number.isFinite(options.duration) && options.duration > 0
        ? options.duration
        : durations[tone]
    const persistent = options.persistent ?? false

    const owned = entries.find(
      (entry) => owners.get(entry.id)?.has(callerId) || (!entry.open && entry.id === callerId),
    )
    const duplicate = dedupeKey ? entries.find((entry) => entry.dedupeKey === dedupeKey) : undefined

    let target: ToastEntry | undefined
    if (duplicate) {
      if (owned && owned !== duplicate) {
        const ownedSet = owners.get(owned.id)
        ownedSet?.delete(callerId)
        if (!owned.open || !ownedSet?.size) {
          clearTimeout(exits.get(owned.id))
          exits.delete(owned.id)
          owners.delete(owned.id)
          entries = entries.filter((item) => item !== owned)
        }
      }
      target = duplicate
    } else if (owned) {
      const ownedSet = owners.get(owned.id)
      const hasOtherOwners =
        owned.open &&
        ownedSet !== undefined &&
        Array.from(ownedSet).some((ownerId) => ownerId !== callerId)
      if (hasOtherOwners) {
        ownedSet.delete(callerId)
        target = undefined
      } else {
        target = owned
      }
    }

    const entryId = target
      ? target.id
      : entries.some((entry) => entry.id === callerId)
        ? `toast-${++sequence}`
        : callerId

    if (target && target.open) {
      const nextOwners = new Set(owners.get(target.id))
      nextOwners.add(callerId)
      owners.set(target.id, nextOwners)
    } else {
      owners.set(entryId, new Set([callerId]))
    }

    const entry: ToastEntry = {
      ...options,
      id: entryId,
      dedupeKey,
      tone,
      duration,
      persistent,
      revision: ++sequence,
      open: true,
    }
    clearTimeout(exits.get(entryId))
    exits.delete(entryId)
    entries = target ? entries.map((item) => (item === target ? entry : item)) : [...entries, entry]
    publish()
    return callerId
  }

  function dismiss(id: string) {
    const entry = findEntryByCaller(id)
    if (!entry?.open) return
    const entryOwners = owners.get(entry.id)
    if (entryOwners) {
      entryOwners.delete(id)
      if (entryOwners.size > 0) return
    }
    closeEntry(entry.id)
  }

  function clear() {
    for (const timer of exits.values()) clearTimeout(timer)
    exits.clear()
    owners.clear()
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
      const entry = findEntryByCaller(id)
      if (!entry) return
      const contentChanged =
        'title' in options || 'description' in options || 'tone' in options || 'actions' in options
      const dedupeKey =
        options.dedupeKey !== undefined
          ? options.dedupeKey
          : contentChanged
            ? undefined
            : entry.dedupeKey
      show({
        title: entry.title,
        description: entry.description,
        actions: entry.actions,
        tone: entry.tone,
        duration: entry.duration,
        persistent: entry.persistent,
        onUserDismiss: entry.onUserDismiss,
        ...options,
        id,
        dedupeKey,
      })
    },
    dismiss,
    close: closeEntry,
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
        owners.delete(id)
        entries = entries.filter((entry) => entry.id !== id)
      }
      exits.clear()
      pauses.clear()
      sync()
    },
  }
}
