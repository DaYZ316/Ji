const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

type ProblemDetail = {
  title?: string
  detail?: string
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(8000)
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json, application/problem+json')

  const response = await fetch(apiBaseUrl + path, {
    ...options,
    headers,
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
  })

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as ProblemDetail | null
    throw new ApiError(
      response.status,
      problem?.detail || problem?.title || '请求失败，请稍后重试。',
    )
  }

  return (await response.json()) as T
}
