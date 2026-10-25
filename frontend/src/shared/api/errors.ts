import { normalizeLocale, type Locale } from '@/shared/i18n/locale'

export type ProblemDetail = {
  title?: string
  detail?: string
  code?: string
  fields?: Record<string, string>
}

export type ErrorDescription =
  | { kind: 'server'; message: string; locale: Locale }
  | {
      kind: 'local'
      key: 'network' | 'request' | 'sessionChanged' | 'passwordMismatch' | 'unavailable'
    }

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields?: Record<string, string>
  readonly locale: Locale
  constructor(status: number, problem: ProblemDetail, locale: string = 'zh-CN') {
    super(problem.detail || problem.title || '')
    this.name = 'ApiError'
    this.status = status
    this.code = problem.code
    this.fields = problem.fields
    this.locale = normalizeLocale(locale)
  }
}

export function describeError(error: unknown): ErrorDescription {
  if (error instanceof ApiError) {
    if (error.code === 'SESSION_CHANGED') return { kind: 'local', key: 'sessionChanged' }
    return error.message
      ? { kind: 'server', message: error.message, locale: error.locale }
      : { kind: 'local', key: 'request' }
  }
  return { kind: 'local', key: 'network' }
}
