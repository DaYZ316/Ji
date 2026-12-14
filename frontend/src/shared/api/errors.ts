import { type Locale, normalizeLocale } from '@/shared/i18n/locale'

export type ProblemDetail = {
  title?: string
  detail?: string
  code?: string
  fields?: Record<string, string>
}

export type ErrorDescription =
  | { kind: 'server'; message: string; locale: Locale; code?: string }
  | {
      kind: 'local'
      key:
        | 'network'
        | 'timeout'
        | 'invalidResponse'
        | 'unknownOutcome'
        | 'request'
        | 'sessionChanged'
        | 'loginRequired'
        | 'denied'
        | 'notFound'
        | 'conflict'
        | 'passwordMismatch'
        | 'unavailable'
        | 'required'
        | 'format'
        | 'minLength'
        | 'maxLength'
        | 'minimum'
        | 'maximum'
        | 'step'
      values?: Record<string, string | number>
    }

// Only the request boundary classifies transport failures. A programming error is not a network error.
export class RequestFailure extends Error {
  readonly kind: 'network' | 'timeout' | 'invalidResponse' | 'request'
  readonly outcomeUnknown: boolean

  constructor(kind: RequestFailure['kind'], outcomeUnknown = false) {
    super(kind)
    this.name = 'RequestFailure'
    this.kind = kind
    this.outcomeUnknown = outcomeUnknown
  }
}

export function parseProblem(value: unknown, status?: number): ProblemDetail | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const data = value as Record<string, unknown>
  if (
    data.status !== undefined &&
    (typeof data.status !== 'number' || (status !== undefined && data.status !== status))
  )
    return
  if (
    !['type', 'instance'].every((key) => data[key] === undefined || typeof data[key] === 'string')
  )
    return
  if (
    !['title', 'detail', 'code'].every(
      (key) => data[key] === undefined || typeof data[key] === 'string',
    )
  )
    return
  if (
    !(typeof data.detail === 'string' && data.detail.trim()) &&
    !(typeof data.title === 'string' && data.title.trim())
  )
    return
  if (
    data.fields !== undefined &&
    (!data.fields ||
      typeof data.fields !== 'object' ||
      Array.isArray(data.fields) ||
      !Object.values(data.fields).every((field) => typeof field === 'string' && field.trim()))
  )
    return
  return {
    title: data.title as string | undefined,
    detail: data.detail as string | undefined,
    code: data.code as string | undefined,
    fields: data.fields as Record<string, string> | undefined,
  }
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields?: Record<string, string>
  readonly locale: Locale
  readonly outcomeUnknown: boolean
  readonly retryAfterSeconds?: number

  constructor(
    status: number,
    problem: ProblemDetail,
    locale: string = 'zh-CN',
    outcomeUnknown = false,
    retryAfterSeconds?: number,
  ) {
    super(problem.detail?.trim() || problem.title?.trim() || '')
    this.name = 'ApiError'
    this.status = status
    this.code = problem.code
    this.fields = problem.fields
    this.locale = normalizeLocale(locale)
    this.outcomeUnknown = outcomeUnknown
    this.retryAfterSeconds =
      retryAfterSeconds !== undefined && Number.isFinite(retryAfterSeconds)
        ? Math.max(0, Math.min(300, Math.floor(retryAfterSeconds)))
        : undefined
  }
}

export function describeError(error: unknown): ErrorDescription {
  if (error instanceof RequestFailure)
    return { kind: 'local', key: error.outcomeUnknown ? 'unknownOutcome' : error.kind }
  if (error instanceof ApiError) {
    if (error.outcomeUnknown) return { kind: 'local', key: 'unknownOutcome' }
    if (error.code === 'SESSION_CHANGED') return { kind: 'local', key: 'sessionChanged' }
    return error.message
      ? { kind: 'server', message: error.message, locale: error.locale, code: error.code }
      : {
          kind: 'local',
          key:
            error.status === 401
              ? 'loginRequired'
              : error.status === 403
                ? 'denied'
                : error.status === 404
                  ? 'notFound'
                  : error.status === 409
                    ? 'conflict'
                    : error.status >= 500
                      ? 'unavailable'
                      : 'request',
        }
  }
  return { kind: 'local', key: 'request' }
}

export function errorTone(error: ErrorDescription): 'info' | 'warning' | 'error' {
  if (error.kind === 'server' && error.code === 'GITHUB_NOT_CONFIGURED') return 'info'
  const warningCodes = [
    'UNAUTHENTICATED',
    'SESSION_CHANGED',
    'REFRESH_SUPERSEDED',
    'OAUTH_FLOW_EXPIRED',
    'OAUTH_CONTEXT_CHANGED',
    'OAUTH_BINDING_CHANGED',
    'PASSWORD_ALREADY_CONFIGURED',
    'PASSWORD_NOT_CONFIGURED',
    'OAUTH_PROVIDER_FAILED',
    'RATE_LIMITED',
  ]
  return (
    error.kind === 'local'
      ? ['unknownOutcome', 'sessionChanged', 'loginRequired'].includes(error.key)
      : warningCodes.includes(error.code || '')
  )
    ? 'warning'
    : 'error'
}

export function errorDedupeKey(error: ErrorDescription, context?: 'save'): string {
  const tone = errorTone(error)
  if (error.kind === 'server') {
    return `error:${tone}:server:${error.message.trim()}`
  }
  const key = error.key === 'unknownOutcome' && context === 'save' ? 'saveOutcome' : error.key
  if (!error.values) return `error:${tone}:local:${key}`
  const values = Object.entries(error.values)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value}`)
    .join('&')
  return values ? `error:${tone}:local:${key}:${values}` : `error:${tone}:local:${key}`
}

export function splitFieldErrors(error: unknown, names: readonly string[]) {
  const fields: Record<string, ErrorDescription> = {}
  if (!(error instanceof ApiError)) return { fields, error: describeError(error) }
  const messages = error.fields || {}
  const inferred =
    error.code === 'USERNAME_TAKEN'
      ? 'username'
      : error.code === 'WRONG_PASSWORD'
        ? 'currentPassword'
        : undefined
  if (inferred && names.includes(inferred) && error.message) fields[inferred] = describeError(error)
  let unmatched = false
  for (const [name, message] of Object.entries(messages)) {
    if (names.includes(name)) fields[name] = { kind: 'server', message, locale: error.locale }
    else unmatched = true
  }
  return {
    fields,
    error: unmatched || !Object.keys(fields).length ? describeError(error) : undefined,
  }
}
