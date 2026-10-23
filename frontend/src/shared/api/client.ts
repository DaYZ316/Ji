const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

type ProblemDetail = { title?: string; detail?: string; code?: string; fields?: Record<string, string> }
export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields?: Record<string, string>
  constructor(status: number, problem: ProblemDetail) {
    super(problem.detail || problem.title || '请求失败，请稍后重试。')
    this.name = 'ApiError'; this.status = status; this.code = problem.code; this.fields = problem.fields
  }
}
export type AuthState = { status: 'loading' | 'ready' | 'anonymous' | 'error'; message?: string }
let state: AuthState = { status: 'loading' }
let accessToken: string | null = null
let epoch = 0
const listeners = new Set<() => void>()
export const subscribeAuth = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const getAuthState = () => state
function publish(next: AuthState) { state = next; listeners.forEach(listener => listener()) }
function clear() { epoch++; accessToken = null; publish({ status: 'anonymous' }) }
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ji-auth')
channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (event.data === 'logout') clear()
  if (event.data === 'login') { epoch++; accessToken = null; void restoreSession() }
})
export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : '暂时无法连接服务，请稍后重试。操作结果可能尚未确认，请勿连续提交。'
}
async function raw<T>(path: string, options: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(8000)
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json, application/problem+json')
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(apiBaseUrl + path, { ...options, headers, credentials: 'same-origin', cache: 'no-store',
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout })
  if (!response.ok) {
    const problem = await response.json().catch(() => ({})) as ProblemDetail
    throw new ApiError(response.status, problem)
  }
  return response.status === 204 ? undefined as T : await response.json() as T
}
async function csrfHeaders() {
  const csrf = await raw<{ token: string; headerName: string }>('/api/v1/auth/csrf')
  return { [csrf.headerName]: csrf.token }
}
async function authPost<T>(path: string, body?: unknown) {
  return raw<T>(path, { method: 'POST', headers: await csrfHeaders(), body: body === undefined ? undefined : JSON.stringify(body) })
}
async function authLock<T>(work: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('ji-auth-cookie', work)
  return work()
}
type AccessResponse = { accessToken: string; expiresAt: string }
let refreshing: Promise<void> | null = null
async function refreshAccess() {
  if (refreshing) return refreshing
  const started = epoch
  refreshing = authLock(async () => {
    let result: AccessResponse
    try { result = await authPost<AccessResponse>('/api/v1/auth/refresh') }
    catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'REFRESH_SUPERSEDED') throw error
      result = await authPost<AccessResponse>('/api/v1/auth/refresh')
    }
    if (started !== epoch) throw new ApiError(401, { detail: '登录状态已变更，请重试。' })
    accessToken = result.accessToken
    publish({ status: 'ready' })
  }).finally(() => { refreshing = null })
  return refreshing
}
export async function restoreSession() {
  publish({ status: 'loading' })
  try { await refreshAccess() }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) clear()
    else publish({ status: 'error', message: errorMessage(error) })
  }
}
export async function authenticate(mode: 'login' | 'register', username: string, password: string) {
  await authLock(async () => {
    const result = await authPost<AccessResponse>('/api/v1/auth/' + mode, { username, password })
    epoch++; accessToken = result.accessToken; publish({ status: 'ready' }); channel?.postMessage('login')
  })
}
export async function logout() {
  await authLock(async () => { await authPost('/api/v1/auth/logout'); clear(); channel?.postMessage('logout') })
}
export async function changePassword(currentPassword: string, newPassword: string) {
  try { await refreshAccess() }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) clear()
    throw error
  }
  await authLock(async () => {
    await authorized<void>('/api/v1/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }, false)
    clear(); channel?.postMessage('logout')
  })
}
async function authorized<T>(path: string, options: RequestInit, retry: boolean): Promise<T> {
  const usedToken = accessToken
  const headers = new Headers(options.headers)
  if (usedToken) headers.set('Authorization', 'Bearer ' + usedToken)
  if (options.method && !['GET', 'HEAD'].includes(options.method)) {
    const csrf = await csrfHeaders(); Object.entries(csrf).forEach(([key, value]) => headers.set(key, value))
  }
  try { return await raw<T>(path, { ...options, headers }) }
  catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    if (!retry) { clear(); throw error }
    try { if (!accessToken || accessToken === usedToken) await refreshAccess() }
    catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) clear()
      throw refreshError
    }
    return authorized<T>(path, options, false)
  }
}
export async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  return path.startsWith('/api/v1/') ? authorized<T>(path, options, true) : raw<T>(path, options)
}
