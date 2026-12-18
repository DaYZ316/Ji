import { getLocale } from '@/shared/i18n/i18n'
import { clearQueryCache } from './queryCache'
import { readSse } from './sse'
import {
  ApiError,
  describeError,
  type ErrorDescription,
  parseProblem,
  RequestFailure,
} from './errors'

export { ApiError, describeError } from './errors'
const apiBaseUrl = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '')

export type AuthState = {
  status: 'loading' | 'ready' | 'anonymous' | 'error'
  error?: ErrorDescription
}
let state: AuthState = { status: 'loading' }
let accessToken: string | null = null
let epoch = 0
const listeners = new Set<() => void>()
export const subscribeAuth = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const getAuthState = () => state

function publish(next: AuthState) {
  state = next
  listeners.forEach((listener) => listener())
}

function clear() {
  epoch++
  restoring?.controller.abort()
  accessToken = null
  clearQueryCache()
  publish({ status: 'anonymous' })
}

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ji-auth')
channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (event.data === 'logout') clear()
  if (event.data === 'login') {
    epoch++
    accessToken = null
    clearQueryCache()
    void restoreSession()
  }
})
type RequestOptions = RequestInit & { timeoutMs?: number }

type RequestMode = 'json' | 'stream' | 'blob'

async function raw<T>(
  path: string,
  options: RequestOptions = {},
  mode: RequestMode = 'json',
): Promise<T> {
  const stream = mode === 'stream'
  const { timeoutMs = 8000, ...fetchOptions } = options
  const controller = stream ? new AbortController() : undefined
  const forwardAbort = controller ? () => controller.abort(options.signal?.reason) : undefined
  if (controller && forwardAbort)
    options.signal?.addEventListener('abort', forwardAbort, { once: true })
  let timedOut = false
  const timer = controller
    ? setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)
    : undefined
  const timeout = controller ? undefined : AbortSignal.timeout(timeoutMs)
  const signal = controller
    ? controller.signal
    : options.signal
      ? AbortSignal.any([options.signal, timeout!])
      : timeout!
  const headers = new Headers(options.headers)
  const locale = getLocale()
  if (path.startsWith('/api/v1/')) headers.set('Accept-Language', locale)
  headers.set(
    'Accept',
    mode === 'stream'
      ? 'text/event-stream, application/problem+json'
      : mode === 'blob'
        ? 'image/*, application/problem+json'
        : 'application/json, application/problem+json',
  )
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json')
  // Refresh is a prerequisite, not confirmation that the caller's business change was sent.
  const write =
    path !== '/api/v1/auth/refresh' &&
    !['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase())
  let response: Response
  try {
    response = await fetch(apiBaseUrl + path, {
      ...fetchOptions,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
    })
  } catch (error) {
    if (timer !== undefined) clearTimeout(timer)
    if (forwardAbort) options.signal?.removeEventListener('abort', forwardAbort)
    if (options.signal?.aborted) throw error
    throw new RequestFailure(
      timedOut || timeout?.aborted ? 'timeout' : error instanceof TypeError ? 'network' : 'request',
      write,
    )
  }
  if (stream && response.ok) {
    // Only bound the initial SSE handshake; keep forwardAbort bound so streamAbort cancels fetch().
    if (timer !== undefined) clearTimeout(timer)
    if (!response.headers.get('Content-Type')?.startsWith('text/event-stream')) {
      if (forwardAbort) options.signal?.removeEventListener('abort', forwardAbort)
      throw new RequestFailure('invalidResponse', false)
    }
    return response as T
  }
  if (mode === 'blob' && response.ok) {
    try {
      return (await response.blob()) as T
    } catch (error) {
      if (options.signal?.aborted) throw error
      if (timedOut || timeout?.aborted) throw new RequestFailure('timeout', write)
      throw new RequestFailure('invalidResponse', write)
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      if (forwardAbort) options.signal?.removeEventListener('abort', forwardAbort)
    }
  }
  let body: unknown
  if (response.status !== 204) {
    try {
      body = await response.json()
    } catch (error) {
      if (options.signal?.aborted) throw error
      if (timedOut || timeout?.aborted) throw new RequestFailure('timeout', write)
      if (response.ok) throw new RequestFailure('invalidResponse', write)
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      if (forwardAbort) options.signal?.removeEventListener('abort', forwardAbort)
    }
  } else {
    if (timer !== undefined) clearTimeout(timer)
    if (forwardAbort) options.signal?.removeEventListener('abort', forwardAbort)
  }
  if (!response.ok) {
    const mediaType = response.headers.get('Content-Type')?.split(';')[0].trim()
    const problem =
      mediaType === 'application/problem+json' ? parseProblem(body, response.status) : undefined
    const retryAfter = Number(response.headers.get('Retry-After'))
    throw new ApiError(
      response.status,
      problem || {},
      response.headers.get('Content-Language') || locale,
      !problem && write && response.status >= 500,
      Number.isFinite(retryAfter) ? retryAfter : undefined,
    )
  }
  return response.status === 204 ? (undefined as T) : (body as T)
}

async function csrfHeaders(signal?: AbortSignal) {
  const csrf = await raw<{ token: string; headerName: string }>('/api/v1/auth/csrf', { signal })
  return { [csrf.headerName]: csrf.token }
}

async function authPost<T>(path: string, body?: unknown, signal?: AbortSignal) {
  const headers = await csrfHeaders(signal)
  signal?.throwIfAborted()
  return raw<T>(path, {
    method: 'POST',
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function authLock<T>(work: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('ji-auth-cookie', work)
  return work()
}

type AccessResponse = { accessToken: string; expiresAt: string }
let refreshing: { epoch: number; promise: Promise<void>; signal?: AbortSignal } | null = null

async function refreshAccess(signal?: AbortSignal) {
  if (refreshing?.epoch === epoch && !refreshing.signal?.aborted) return refreshing.promise
  const started = epoch
  const promise = authLock(async () => {
    signal?.throwIfAborted()
    if (started !== epoch) throw new ApiError(401, { code: 'SESSION_CHANGED' })
    let result: AccessResponse
    try {
      result = await authPost<AccessResponse>('/api/v1/auth/refresh', undefined, signal)
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'REFRESH_SUPERSEDED') throw error
      result = await authPost<AccessResponse>('/api/v1/auth/refresh', undefined, signal)
    }
    signal?.throwIfAborted()
    if (started !== epoch) throw new ApiError(401, { code: 'SESSION_CHANGED' })
    accessToken = result.accessToken
    // Token renewal keeps the same session; consumers must not discard its loaded user.
    if (state.status !== 'ready') publish({ status: 'ready' })
  }).finally(() => {
    if (refreshing?.promise === promise) refreshing = null
  })
  refreshing = { epoch: started, promise, signal }
  return promise
}

let restoring: { epoch: number; controller: AbortController; promise: Promise<void> } | undefined

export function restoreSession(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve()
  if (restoring?.epoch === epoch && !restoring.controller.signal.aborted) return restoring.promise
  restoring?.controller.abort()
  const controller = new AbortController()
  const started = epoch
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const current = () => !controller.signal.aborted && started === epoch
  publish({ status: 'loading' })
  const task = {
    epoch: started,
    controller,
    promise: Promise.resolve().then(async () => {
      try {
        if (!current()) return
        await refreshAccess(controller.signal)
      } catch (error) {
        if (!current()) return
        if (error instanceof ApiError && error.status === 401) clear()
        else publish({ status: 'error', error: describeError(error) })
      } finally {
        signal?.removeEventListener('abort', abort)
        if (restoring === task) restoring = undefined
      }
    }),
  }
  restoring = task
  return task.promise
}

export async function authenticate(mode: 'login' | 'register', username: string, password: string) {
  await authLock(async () => {
    const result = await authPost<AccessResponse>('/api/v1/auth/' + mode, { username, password })
    epoch++
    accessToken = result.accessToken
    clearQueryCache()
    publish({ status: 'ready' })
    channel?.postMessage('login')
  })
}

export async function startGithubLogin(returnTo: string) {
  return startOAuthLogin('github', returnTo)
}

export async function startOAuthLogin(provider: string, returnTo: string) {
  return oauthWrite<{ authorizationUrl: string }>(
    `/api/v1/auth/oauth/${encodeURIComponent(provider)}/start`,
    'POST',
    {
      returnTo,
      purpose: 'LOGIN',
    },
  )
}

export function announceGithubLogin() {
  channel?.postMessage('login')
}

// OAuth writes validate credentials themselves. Never retry a binding mutation after a 401.
export async function oauthWrite<T>(
  path: string,
  method: 'POST' | 'DELETE',
  body?: unknown,
): Promise<T> {
  const started = epoch
  if (state.status === 'ready') {
    try {
      await refreshAccess()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clear()
      throw error
    }
  }
  return authLock(async () => {
    if (started !== epoch) throw new ApiError(401, { code: 'SESSION_CHANGED' })
    const headers = new Headers(await csrfHeaders())
    if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken)
    const result = await raw<T>(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (started !== epoch) throw new ApiError(401, { code: 'SESSION_CHANGED' })
    if (
      result &&
      typeof result === 'object' &&
      'accessToken' in result &&
      typeof result.accessToken === 'string'
    ) {
      epoch++
      accessToken = result.accessToken
      clearQueryCache()
      publish({ status: 'ready' })
      channel?.postMessage('login')
    }
    return result
  })
}

export async function logout() {
  await authLock(async () => {
    await authPost('/api/v1/auth/logout')
    clear()
    channel?.postMessage('logout')
  })
}

export async function changePassword(currentPassword: string, newPassword: string) {
  try {
    await refreshAccess()
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) clear()
    throw error
  }
  await authLock(async () => {
    await authorized<void>(
      '/api/v1/auth/change-password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
      false,
    )
    clear()
    channel?.postMessage('logout')
  })
}

function parseDownloadFilename(header: string | null, fallback: string) {
  if (!header) return fallback
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return fallback
    }
  }
  const plainMatch = /filename="([^"]+)"|filename=([^;\s]+)/i.exec(header)
  return (plainMatch?.[1] || plainMatch?.[2] || fallback).trim()
}

async function fetchDownload(
  path: string,
  retry: boolean,
): Promise<{ blob: Blob; filename: string }> {
  if (retry) {
    try {
      await waitForPendingRefresh()
    } catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) clear()
      throw refreshError
    }
  }
  const usedToken = accessToken
  const headers = new Headers()
  const locale = getLocale()
  headers.set('Accept-Language', locale)
  headers.set('Accept', 'application/json, application/problem+json')
  if (usedToken) headers.set('Authorization', 'Bearer ' + usedToken)

  let response: Response
  try {
    response = await fetch(apiBaseUrl + path, {
      method: 'GET',
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
    })
  } catch (error) {
    throw new RequestFailure(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'timeout'
        : error instanceof TypeError
          ? 'network'
          : 'request',
      false,
    )
  }

  if (!response.ok) {
    if (response.status === 401 && retry) {
      try {
        if (!accessToken || accessToken === usedToken) await refreshAccess()
      } catch (refreshError) {
        if (refreshError instanceof ApiError && refreshError.status === 401) clear()
        throw refreshError
      }
      return fetchDownload(path, false)
    }
    if (response.status === 401 && !retry) clear()
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = undefined
    }
    const mediaType = response.headers.get('Content-Type')?.split(';')[0].trim()
    const problem =
      mediaType === 'application/problem+json' ? parseProblem(body, response.status) : undefined
    const retryAfter = Number(response.headers.get('Retry-After'))
    throw new ApiError(
      response.status,
      problem || {},
      response.headers.get('Content-Language') || locale,
      false,
      Number.isFinite(retryAfter) ? retryAfter : undefined,
    )
  }

  const blob = await response.blob()
  const filename = parseDownloadFilename(
    response.headers.get('Content-Disposition'),
    'ji-account-export.json',
  )
  return { blob, filename }
}

export async function exportAccountData(): Promise<string> {
  const { blob, filename } = await fetchDownload('/api/v1/users/me/export', true)
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}

export async function deleteAccount(confirmUsername: string, password?: string) {
  await authLock(async () => {
    await authorized<void>(
      '/api/v1/users/me',
      {
        method: 'DELETE',
        body: JSON.stringify({
          confirmUsername,
          ...(password ? { password } : {}),
        }),
      },
      true,
    )
    clear()
    channel?.postMessage('logout')
  })
}

async function waitForPendingRefresh(signal?: AbortSignal | null) {
  const pending = refreshing
  if (!pending || pending.epoch !== epoch || pending.signal?.aborted) return
  if (!signal) {
    await pending.promise
    return
  }
  signal.throwIfAborted()
  let onAbort: (() => void) | undefined
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () =>
      reject(
        signal.reason instanceof Error ? signal.reason : new DOMException('Aborted', 'AbortError'),
      )
    signal.addEventListener('abort', onAbort, { once: true })
  })
  try {
    await Promise.race([pending.promise, aborted])
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort)
  }
}

async function authorized<T>(
  path: string,
  options: RequestOptions,
  retry: boolean,
  mode: RequestMode = 'json',
): Promise<T> {
  if (retry) {
    try {
      await waitForPendingRefresh(options.signal)
    } catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) clear()
      throw refreshError
    }
  }
  const usedToken = accessToken
  const headers = new Headers(options.headers)
  if (usedToken) headers.set('Authorization', 'Bearer ' + usedToken)
  if (options.method && !['GET', 'HEAD'].includes(options.method)) {
    const csrf = await csrfHeaders(options.signal ?? undefined)
    Object.entries(csrf).forEach(([key, value]) => headers.set(key, value))
  }
  try {
    return await raw<T>(path, { ...options, headers }, mode)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    if (!retry) {
      clear()
      throw error
    }
    try {
      if (!accessToken || accessToken === usedToken) await refreshAccess()
    } catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) clear()
      throw refreshError
    }
    return authorized<T>(path, options, false, mode)
  }
}

export async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return path.startsWith('/api/v1/') ? authorized<T>(path, options, true) : raw<T>(path, options)
}

export async function requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  return path.startsWith('/api/v1/')
    ? authorized<Blob>(path, options, true, 'blob')
    : raw<Blob>(path, options, 'blob')
}

export async function requestEvents(
  path: string,
  onEvent: (value: unknown, event: string) => void,
  signal: AbortSignal,
  connectTimeoutMs = 15000,
  idleTimeoutMs = 35000,
  onOpen?: () => void,
) {
  if (!path.startsWith('/api/v1/')) throw new RequestFailure('request', false)
  const started = epoch
  const streamAbort = new AbortController()
  const onCallerAbort = () => streamAbort.abort(signal.reason)
  if (signal.aborted) streamAbort.abort(signal.reason)
  else signal.addEventListener('abort', onCallerAbort, { once: true })
  let idleTimedOut = false
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  const resetIdle = () => {
    clearTimeout(idleTimer)
    if (idleTimeoutMs > 0 && !streamAbort.signal.aborted) {
      idleTimer = setTimeout(() => {
        idleTimedOut = true
        streamAbort.abort()
      }, idleTimeoutMs)
    }
  }
  try {
    const response = await authorized<Response>(
      path,
      { signal: streamAbort.signal, timeoutMs: connectTimeoutMs },
      true,
      'stream',
    )
    if (!response.body) {
      throw new RequestFailure('invalidResponse', false)
    }
    resetIdle()
    onOpen?.()
    await readSse(
      response.body,
      (data, eventName) => {
        if (started !== epoch || signal.aborted)
          throw new ApiError(401, { code: 'SESSION_CHANGED' })
        try {
          onEvent(JSON.parse(data), eventName)
        } catch (error) {
          if (error instanceof SyntaxError) throw new RequestFailure('invalidResponse', false)
          throw error
        }
      },
      resetIdle,
    )
    if (idleTimedOut && !signal.aborted) throw new RequestFailure('timeout', false)
  } catch (error) {
    if (idleTimedOut && !signal.aborted) throw new RequestFailure('timeout', false)
    throw error
  } finally {
    clearTimeout(idleTimer)
    signal.removeEventListener('abort', onCallerAbort)
    if (!streamAbort.signal.aborted) streamAbort.abort()
  }
}
