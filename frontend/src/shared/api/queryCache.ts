type CacheEntry = {
  data: unknown
  storedAt: number
  staleAt: number
  expiresAt: number
  tags: readonly string[]
}

export type QueryOptions = {
  staleMs: number
  maxAgeMs?: number
  tags?: readonly string[]
}

export type FetchQueryOptions = QueryOptions & {
  signal?: AbortSignal
  force?: boolean
}

type Waiter = {
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
  signal?: AbortSignal
  onAbort?: () => void
}

type InFlightEntry = {
  epoch: number
  version: number
  controller: AbortController
  waiters: Set<Waiter>
}

const MAX_ENTRIES = 200
const DEFAULT_MIN_MAX_AGE_MS = 300_000

const entries = new Map<string, CacheEntry>()
const inFlight = new Map<string, InFlightEntry>()
const invalidatedVersionByKey = new Map<string, number>()
const inFlightIdleWaiters = new Set<() => void>()

let epoch = 0
let versionSeq = 0
let bridgeAttached = false

function notifyInFlightIdle() {
  if (inFlight.size !== 0 || inFlightIdleWaiters.size === 0) return
  const waiters = [...inFlightIdleWaiters]
  inFlightIdleWaiters.clear()
  for (const resolve of waiters) resolve()
}

function abortReason(signal?: AbortSignal): Error {
  if (signal?.reason instanceof Error) return signal.reason
  return new DOMException('Aborted', 'AbortError')
}

function attachEventBridge() {
  if (
    bridgeAttached ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return
  }
  bridgeAttached = true
  window.addEventListener('ji:nutrition-updated', () => {
    invalidateTags([
      'nutrition',
      'nutrition:daily',
      'nutrition:profile',
      'nutrition:templates',
      'home:nutrition',
      'progress:meals',
      'progress:report',
    ])
  })
  window.addEventListener('ji:weight-updated', () => {
    invalidateTags([
      'nutrition:daily',
      'nutrition:profile',
      'home:nutrition',
      'progress:weight',
      'progress:report',
      'account:profile',
    ])
  })
  window.addEventListener('ji:workout-updated', () => {
    invalidateTags([
      'training:workouts',
      'training:history',
      'training:brief',
      'training:schedule',
      'nutrition:daily',
      'home:nutrition',
      'progress:training',
      'exercises:stats',
    ])
  })
  window.addEventListener('ji:plans-updated', () => {
    invalidateTags(['training:plans', 'training:brief', 'training:schedule'])
  })
  window.addEventListener('ji:schedule-updated', () => {
    invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  })
  window.addEventListener('ji:agent-data-updated', () => {
    invalidateAllQueries()
  })
}

function touchEntry(key: string, entry: CacheEntry) {
  entries.delete(key)
  entries.set(key, entry)
}

function evictOverflow() {
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest === undefined) break
    entries.delete(oldest)
  }
}

export function readQuery<T>(
  key: string,
  now = Date.now(),
): { data: T; fresh: boolean } | undefined {
  attachEventBridge()
  const entry = entries.get(key)
  if (!entry) return undefined
  if (now >= entry.expiresAt) {
    entries.delete(key)
    return undefined
  }
  touchEntry(key, entry)
  return { data: entry.data as T, fresh: now < entry.staleAt }
}

export function writeQuery<T>(key: string, data: T, options: QueryOptions, now = Date.now()): void {
  attachEventBridge()
  const staleAt = Number.isFinite(options.staleMs) ? now + Math.max(0, options.staleMs) : Infinity
  const maxAgeMs =
    options.maxAgeMs ??
    (Number.isFinite(options.staleMs)
      ? Math.max(options.staleMs * 5, DEFAULT_MIN_MAX_AGE_MS)
      : Infinity)
  const expiresAt = Number.isFinite(maxAgeMs) ? now + Math.max(0, maxAgeMs) : Infinity
  const tags = options.tags ? [...options.tags] : []
  entries.delete(key)
  entries.set(key, {
    data,
    storedAt: now,
    staleAt,
    expiresAt,
    tags,
  })
  evictOverflow()
}

export function invalidateTags(tags: readonly string[], options?: { evict?: boolean }): void {
  if (tags.length === 0) return
  const target = new Set(tags)
  const evict = options?.evict === true
  const nextVersion = ++versionSeq
  for (const [key, entry] of entries) {
    if (!entry.tags.some((tag) => target.has(tag))) continue
    invalidatedVersionByKey.set(key, nextVersion)
    if (evict) entries.delete(key)
    else entry.staleAt = 0
  }
}

export function invalidatePrefix(prefix: string, options?: { evict?: boolean }): void {
  const evict = options?.evict === true
  const nextVersion = ++versionSeq
  for (const [key, entry] of entries) {
    if (!key.startsWith(prefix)) continue
    invalidatedVersionByKey.set(key, nextVersion)
    if (evict) entries.delete(key)
    else entry.staleAt = 0
  }
}

export function invalidateAllQueries(): void {
  const nextVersion = ++versionSeq
  for (const [key, entry] of entries) {
    if (entry.tags.includes('exercises:metadata')) continue
    entry.staleAt = 0
    invalidatedVersionByKey.set(key, nextVersion)
  }
}

export function waitForInFlightQueries(options?: { maxWaitMs?: number }): Promise<void> {
  if (inFlight.size === 0) return Promise.resolve()
  const maxWaitMs = options?.maxWaitMs ?? 5000
  return new Promise<void>((resolve) => {
    const finish = () => {
      inFlightIdleWaiters.delete(finish)
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, Math.max(0, maxWaitMs))
    inFlightIdleWaiters.add(finish)
  })
}

export function clearQueryCache(): void {
  epoch++
  versionSeq++
  entries.clear()
  invalidatedVersionByKey.clear()
  for (const active of inFlight.values()) {
    active.controller.abort()
  }
  inFlight.clear()
  notifyInFlightIdle()
}

export function fetchQuery<T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: FetchQueryOptions,
): Promise<T> {
  attachEventBridge()
  if (options.signal?.aborted) {
    return Promise.reject(abortReason(options.signal))
  }
  if (!options.force) {
    const cached = readQuery<T>(key)
    if (cached && cached.fresh) {
      return Promise.resolve(cached.data)
    }
  }

  const keyInvalidatedVersion = invalidatedVersionByKey.get(key) ?? 0
  let active = inFlight.get(key)
  if (active && (active.epoch !== epoch || active.version < keyInvalidatedVersion)) {
    active = undefined
  }

  if (!active) {
    const controller = new AbortController()
    const startedEpoch = epoch
    const startedVersion = ++versionSeq
    const created: InFlightEntry = {
      epoch: startedEpoch,
      version: startedVersion,
      controller,
      waiters: new Set(),
    }
    inFlight.set(key, created)
    active = created

    void fetcher(controller.signal).then(
      (value) => {
        if (inFlight.get(key) === created) {
          inFlight.delete(key)
          notifyInFlightIdle()
        }
        const latestInvalidation = invalidatedVersionByKey.get(key) ?? 0
        if (
          created.epoch === epoch &&
          !controller.signal.aborted &&
          created.version >= latestInvalidation
        ) {
          writeQuery(key, value, options)
        }
        const pending = [...created.waiters]
        created.waiters.clear()
        for (const waiter of pending) {
          if (waiter.signal && waiter.onAbort) {
            waiter.signal.removeEventListener('abort', waiter.onAbort)
          }
          waiter.resolve(value)
        }
      },
      (error: unknown) => {
        if (inFlight.get(key) === created) {
          inFlight.delete(key)
          notifyInFlightIdle()
        }
        const pending = [...created.waiters]
        created.waiters.clear()
        for (const waiter of pending) {
          if (waiter.signal && waiter.onAbort) {
            waiter.signal.removeEventListener('abort', waiter.onAbort)
          }
          waiter.reject(error)
        }
      },
    )
  }

  const target = active
  return new Promise<T>((resolve, reject) => {
    const waiter: Waiter = {
      resolve: (value) => resolve(value as T),
      reject,
      signal: options.signal,
    }
    if (options.signal) {
      const onAbort = () => {
        if (!target.waiters.delete(waiter)) return
        options.signal?.removeEventListener('abort', onAbort)
        if (target.waiters.size === 0 && !target.controller.signal.aborted) {
          if (inFlight.get(key) === target) {
            inFlight.delete(key)
            notifyInFlightIdle()
          }
          target.controller.abort(abortReason(options.signal))
        }
        reject(abortReason(options.signal))
      }
      waiter.onAbort = onAbort
      options.signal.addEventListener('abort', onAbort, { once: true })
    }
    target.waiters.add(waiter)
  })
}

attachEventBridge()
