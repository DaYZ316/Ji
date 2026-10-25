import { ApiError } from './errors'

export const serviceWakeEnabled = import.meta.env?.VITE_SERVICE_WAKE_ENABLED === 'true'

export type ServiceConnection = {
  status: 'idle' | 'connecting' | 'ready' | 'error'
  slow: boolean
}

export class ServiceUnavailableError extends Error {
  constructor() {
    super('Service is not available.')
    this.name = 'ServiceUnavailableError'
  }
}

function canRetry(error: unknown) {
  if (error instanceof ApiError) return [502, 503, 504].includes(error.status)
  return (
    error instanceof TypeError ||
    error instanceof SyntaxError ||
    error instanceof ServiceUnavailableError ||
    (error instanceof DOMException && error.name === 'TimeoutError')
  )
}

function abortReason(signal: AbortSignal): Error {
  return signal.reason instanceof Error
    ? signal.reason
    : new DOMException('Connection check canceled.', 'AbortError')
}

function pause(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const abort = () => {
      clearTimeout(timer)
      reject(abortReason(signal))
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, 3000)
    signal.addEventListener('abort', abort, { once: true })
  })
}

// The probe stays in client.ts so health checks use the same request transport.
export function createServiceWake(probe: (signal: AbortSignal) => Promise<void>) {
  let state: ServiceConnection = { status: 'idle', slow: false }
  const listeners = new Set<() => void>()
  type Attempt = {
    controller: AbortController
    consumers: Set<symbol>
    promise: Promise<void>
    clearTimers: () => void
  }
  let active: Attempt | undefined
  function publish(next: ServiceConnection) {
    state = next
    listeners.forEach((listener) => listener())
  }
  async function poll(signal: AbortSignal) {
    while (true) {
      signal.throwIfAborted()
      try {
        await probe(signal)
        signal.throwIfAborted()
        return
      } catch (error) {
        signal.throwIfAborted()
        if (!canRetry(error)) throw error
      }
      await pause(signal)
    }
  }
  function wait(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.reject(abortReason(signal))
    if (!active) {
      const controller = new AbortController()
      const attempt: Attempt = {
        controller,
        consumers: new Set(),
        promise: Promise.resolve(),
        clearTimers: () => {
          clearTimeout(slowTimer)
          clearTimeout(deadline)
        },
      }
      active = attempt
      const slowTimer = setTimeout(() => {
        if (active === attempt) publish({ status: 'connecting', slow: true })
      }, 8000)
      const deadline = setTimeout(() => controller.abort(new ServiceUnavailableError()), 120000)
      publish({ status: 'connecting', slow: false })
      attempt.promise = Promise.resolve()
        .then(() => poll(controller.signal))
        .then(
          () => {
            if (active === attempt) publish({ status: 'ready', slow: false })
          },
          (error: unknown) => {
            if (active === attempt) publish({ status: 'error', slow: false })
            throw error
          },
        )
        .finally(() => {
          attempt.clearTimers()
          if (active === attempt) active = undefined
        })
    }
    const attempt = active
    const consumer = Symbol()
    attempt.consumers.add(consumer)
    return new Promise<void>((resolve, reject) => {
      function leave() {
        signal?.removeEventListener('abort', abort)
        attempt.consumers.delete(consumer)
        if (active === attempt && attempt.consumers.size === 0) {
          active = undefined
          attempt.clearTimers()
          attempt.controller.abort()
          publish({ status: 'idle', slow: false })
        }
      }
      function abort() {
        leave()
        reject(signal ? abortReason(signal) : new DOMException('Canceled.', 'AbortError'))
      }
      signal?.addEventListener('abort', abort, { once: true })
      attempt.promise.then(
        () => {
          leave()
          resolve()
        },
        (error: unknown) => {
          leave()
          reject(error instanceof Error ? error : new Error('Connection failed.', { cause: error }))
        },
      )
    })
  }
  return {
    wait,
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
