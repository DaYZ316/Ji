import type { TFunction } from 'i18next'
import type { AgentTool } from './jioApi'

export type WebSourceDetail = {
  title: string
  url?: string
  host?: string
  faviconUrl?: string
  snippet?: string
  meta?: string
}

export type ResearchClaimDetail = {
  claim: string
  applicability?: string
  sources: WebSourceDetail[]
}

export type ToolDisplay = {
  label: string
  subject?: string
  badge?: string
  detailText?: string
  note?: string
  items?: string[]
  itemsTotal?: number
  sources?: WebSourceDetail[]
  claims?: ResearchClaimDetail[]
  errorMessage?: string
}

type JsonObject = Record<string, unknown>

function obj(value: unknown): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined
}

function str(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function strList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => str(item)).filter((item): item is string => item !== undefined)
}

function enumText(map: Record<string, string> | undefined, key: unknown): string | undefined {
  const k = str(key)
  return k && map ? (map[k] ?? undefined) : undefined
}

function safeHref(url: unknown): string | undefined {
  const s = str(url)
  return s && /^https?:\/\//i.test(s) ? s : undefined
}

function formatListSummary(
  t: TFunction<'jio'>,
  items: string[],
  total: number | undefined,
): string | undefined {
  if (!items.length) return undefined
  const joined = items.join(t(($) => $.toolMeta.listSeparator))
  if (total !== undefined && total > items.length) {
    return t(($) => $.toolMeta.itemsWithMore, { items: joined, total })
  }
  return joined
}

function parseWebSource(raw: unknown): WebSourceDetail | undefined {
  const entry = obj(raw)
  if (!entry) return undefined
  const url = safeHref(entry.url)
  let host: string | undefined
  let faviconUrl: string | undefined
  if (url) {
    try {
      const parsed = new URL(url)
      host = parsed.hostname.toLowerCase().replace(/^www\./, '') || undefined
      faviconUrl = parsed.origin ? `${parsed.origin}/favicon.ico` : undefined
    } catch {
      // Ignore URL parse error after safeHref check
    }
  }
  const title = str(entry.title) ?? host
  if (!title) return undefined
  const snippet = str(entry.summary) ?? str(entry.excerpt)
  const meta =
    [str(entry.author), str(entry.publishedDate)].filter(Boolean).join(' · ') || undefined
  return {
    title,
    ...(url ? { url } : {}),
    ...(host ? { host } : {}),
    ...(faviconUrl ? { faviconUrl } : {}),
    ...(snippet ? { snippet } : {}),
    ...(meta ? { meta } : {}),
  }
}

function parseClaims(data: JsonObject | undefined): ResearchClaimDetail[] {
  const rawClaims = data?.claims
  if (!Array.isArray(rawClaims)) return []
  const result: ResearchClaimDetail[] = []
  for (const item of rawClaims) {
    const entry = obj(item)
    const claim = str(entry?.claim)
    if (!claim) continue
    const applicability = str(entry?.applicability)
    const rawSources = Array.isArray(entry?.sources) ? entry.sources : []
    const sources: WebSourceDetail[] = []
    for (const rawSource of rawSources) {
      const parsed = parseWebSource(rawSource)
      if (parsed) sources.push(parsed)
    }
    result.push({
      claim,
      ...(applicability ? { applicability } : {}),
      sources,
    })
  }
  return result
}

export function describeTool(tool: AgentTool, t: TFunction<'jio'>): ToolDisplay {
  const names = t(($) => $.toolNames, { returnObjects: true }) as Record<string, string>
  const valueFields = t(($) => $.valueFields, { returnObjects: true }) as Record<string, string>
  const enums = t(($) => $.toolEnums, { returnObjects: true }) as {
    muscles?: Record<string, string>
    equipment?: Record<string, string>
    categories?: Record<string, string>
    views?: Record<string, string>
    exerciseStatuses?: Record<string, string>
    researchTopics?: Record<string, string>
    researchPopulations?: Record<string, string>
    workoutActions?: Record<string, string>
  }

  const label = names[tool.name] ?? t(($) => $.toolUnknown)
  const isFailed = tool.state === 'FAILED'
  const args = obj(tool.arguments)
  const res = obj(tool.result)
  const data = isFailed ? undefined : obj(res?.data)

  const base = describeToolFields(tool.name, label, args, data, valueFields, enums, t)
  if (isFailed) {
    const errorMessage = str(res?.message)
    return {
      label: base.label,
      ...(base.subject ? { subject: base.subject } : {}),
      ...(errorMessage ? { errorMessage } : {}),
    }
  }
  return base
}

function describeToolFields(
  toolName: string,
  label: string,
  args: JsonObject | undefined,
  data: JsonObject | undefined,
  valueFields: Record<string, string>,
  enums: {
    muscles?: Record<string, string>
    equipment?: Record<string, string>
    categories?: Record<string, string>
    views?: Record<string, string>
    exerciseStatuses?: Record<string, string>
    researchTopics?: Record<string, string>
    researchPopulations?: Record<string, string>
    workoutActions?: Record<string, string>
  },
  t: TFunction<'jio'>,
): ToolDisplay {
  switch (toolName) {
    case 'exercise_search': {
      const query = str(args?.query)
      const parts = [
        query ? t(($) => $.toolMeta.quotedText, { text: query }) : undefined,
        enumText(enums.muscles, args?.muscle),
        enumText(enums.equipment, args?.equipment),
        enumText(enums.categories, args?.category),
        enumText(enums.views, args?.view),
        args?.archived === true ? t(($) => $.toolMeta.archivedOnly) : undefined,
      ].filter((p): p is string => Boolean(p))
      const subject = parts.length ? parts.join(' · ') : undefined
      const total = num(data?.totalElements)
      const items = strList(data?.items)
      const badge =
        total === 0
          ? t(($) => $.toolMeta.noMatches)
          : total !== undefined
            ? t(($) => $.toolMeta.foundCount, { count: total })
            : items.length
              ? t(($) => $.toolMeta.foundCount, { count: items.length })
              : undefined
      return {
        label,
        ...(subject ? { subject } : {}),
        ...(badge ? { badge } : {}),
        ...(items.length ? { items } : {}),
        ...(total !== undefined ? { itemsTotal: total } : {}),
      }
    }

    case 'exercise_get':
    case 'exercise_create':
    case 'exercise_update':
    case 'exercise_source': {
      const name = str(data?.name) ?? str(args?.name)
      const extra =
        enumText(enums.categories, data?.category ?? args?.category) ??
        enumText(enums.exerciseStatuses, data?.status)
      const subject = [name, extra].filter(Boolean).join(' · ') || undefined
      return { label, ...(subject ? { subject } : {}) }
    }

    case 'exercise_status': {
      const name = str(data?.name)
      const status = enumText(enums.exerciseStatuses, data?.status ?? args?.status)
      const subject = [name, status].filter(Boolean).join(' · ') || undefined
      return { label, ...(subject ? { subject } : {}) }
    }

    case 'exercise_favorite': {
      const fav =
        typeof data?.favorite === 'boolean'
          ? data.favorite
          : typeof args?.favorite === 'boolean'
            ? args.favorite
            : undefined
      const subject =
        fav === undefined
          ? undefined
          : fav
            ? t(($) => $.toolMeta.favorited)
            : t(($) => $.toolMeta.unfavorited)
      return { label, ...(subject ? { subject } : {}) }
    }

    case 'plan_list': {
      const total = num(data?.totalElements)
      const items = strList(data?.items)
      const badge =
        total === 0
          ? t(($) => $.toolMeta.noMatches)
          : total !== undefined
            ? t(($) => $.toolMeta.planCount, { count: total })
            : undefined
      return {
        label,
        ...(badge ? { badge } : {}),
        ...(items.length ? { items } : {}),
        ...(total !== undefined ? { itemsTotal: total } : {}),
      }
    }

    case 'plan_get':
    case 'plan_create':
    case 'plan_update':
    case 'plan_copy': {
      const subject = str(data?.name) ?? str(args?.name)
      const exercises = strList(data?.exercises)
      const count = num(data?.exerciseCount) ?? num(args?.exerciseCount)
      const badge =
        count !== undefined && count > 0 ? t(($) => $.toolMeta.exerciseCount, { count }) : undefined
      const note = str(data?.notes) ?? str(args?.notes)
      return {
        label,
        ...(subject ? { subject } : {}),
        ...(badge ? { badge } : {}),
        ...(exercises.length ? { items: exercises } : {}),
        ...(count !== undefined ? { itemsTotal: count } : {}),
        ...(note ? { note } : {}),
      }
    }

    case 'weekly_schedule_get':
    case 'weekly_schedule_update':
    case 'weekly_plan_apply': {
      if (data?.exists === false) {
        return { label, subject: t(($) => $.toolMeta.noSchedule) }
      }
      const subject = str(data?.name) ?? str(args?.name)
      const days = num(data?.plannedTrainingDays) ?? num(args?.trainingDays)
      const badge =
        days !== undefined ? t(($) => $.toolMeta.trainingDayCount, { count: days }) : undefined
      const planNames = strList(data?.planNames)
      const fallbackPlans = strList(args?.planNames)
      const items = planNames.length ? planNames : fallbackPlans
      return {
        label,
        ...(subject ? { subject } : {}),
        ...(badge ? { badge } : {}),
        ...(items.length ? { items } : {}),
      }
    }

    case 'workout_current': {
      if (data?.empty === true) {
        return { label, subject: t(($) => $.toolMeta.noActiveWorkout) }
      }
      const subject = str(data?.name)
      const count = num(data?.exerciseCount)
      const badge =
        count !== undefined && count > 0 ? t(($) => $.toolMeta.exerciseCount, { count }) : undefined
      return {
        label,
        ...(subject ? { subject } : {}),
        ...(badge ? { badge } : {}),
      }
    }

    case 'workout_history':
    case 'workout_reference': {
      const total = num(data?.totalElements) ?? num(data?.count)
      const items = strList(data?.items)
      const badge =
        total === 0
          ? t(($) => $.toolMeta.noMatches)
          : total !== undefined
            ? t(($) => $.toolMeta.recordCount, { count: total })
            : undefined
      return {
        label,
        ...(badge ? { badge } : {}),
        ...(items.length ? { items } : {}),
        ...(total !== undefined ? { itemsTotal: total } : {}),
      }
    }

    case 'workout_get':
    case 'workout_start':
    case 'workout_command':
    case 'workout_adjust': {
      const action = enumText(enums.workoutActions, args?.action)
      const subject = action ?? str(data?.name)
      const exercises = strList(data?.exercises)
      const count = num(data?.exerciseCount) ?? num(args?.exerciseCount)
      const badge =
        count !== undefined && count > 0 ? t(($) => $.toolMeta.exerciseCount, { count }) : undefined
      const note = str(args?.notes)
      return {
        label,
        ...(subject ? { subject } : {}),
        ...(badge ? { badge } : {}),
        ...(exercises.length ? { items: exercises } : {}),
        ...(count !== undefined ? { itemsTotal: count } : {}),
        ...(note ? { note } : {}),
      }
    }

    case 'profile_get': {
      const fields = strList(data?.filledFields)
        .map((field) => valueFields[field] ?? field)
        .filter(Boolean)
      const detailText = fields.length
        ? t(($) => $.toolMeta.profileFieldsLoaded, {
            fields: fields.join(t(($) => $.toolMeta.listSeparator)),
          })
        : undefined
      return { label, ...(detailText ? { detailText } : {}) }
    }

    case 'profile_update': {
      const fieldKey = str(args?.field)
      const fieldLabel = fieldKey ? (valueFields[fieldKey] ?? fieldKey) : undefined
      const value = args?.cleared === true ? t(($) => $.toolMeta.cleared) : str(args?.value)
      const subject =
        fieldLabel && value ? `${fieldLabel} → ${value}` : (fieldLabel ?? value ?? undefined)
      return { label, ...(subject ? { subject } : {}) }
    }

    case 'memory_list': {
      const total = num(data?.totalElements)
      const items = strList(data?.items)
      const badge =
        total === 0
          ? t(($) => $.toolMeta.noMatches)
          : total !== undefined
            ? t(($) => $.toolMeta.memoryCount, { count: total })
            : undefined
      const detailText = formatListSummary(t, items, total)
      return {
        label,
        ...(badge ? { badge } : {}),
        ...(detailText ? { detailText } : {}),
      }
    }

    case 'memory_create':
    case 'memory_update': {
      const content = str(args?.content)
      const detailText = content ? t(($) => $.toolMeta.quotedText, { text: content }) : undefined
      return { label, ...(detailText ? { detailText } : {}) }
    }

    case 'research_search':
    case 'research_read': {
      const parts = [
        enumText(enums.researchTopics, args?.topic),
        enumText(enums.muscles, args?.muscle),
        enumText(enums.researchPopulations, args?.population),
      ].filter((p): p is string => Boolean(p))
      const subject = parts.length ? parts.join(' · ') : undefined
      const count = num(data?.count) ?? num(args?.count)
      const rawSources = Array.isArray(data?.sources) ? data.sources : []
      const sources = rawSources
        .map((item) => parseWebSource(item))
        .filter((item): item is WebSourceDetail => item !== undefined)
      const titles = strList(data?.titles)
      const badge = count !== undefined ? t(($) => $.toolMeta.sourceCount, { count }) : undefined
      const detailText = sources.length === 0 ? formatListSummary(t, titles, count) : undefined
      return {
        label,
        ...(subject ? { subject } : {}),
        ...(badge ? { badge } : {}),
        ...(sources.length ? { sources } : {}),
        ...(detailText ? { detailText } : {}),
      }
    }

    case 'research_advice': {
      const claims = parseClaims(data)
      const badge =
        claims.length > 0 ? t(($) => $.researchClaims, { count: claims.length }) : undefined
      return {
        label,
        ...(badge ? { badge } : {}),
        ...(claims.length ? { claims } : {}),
      }
    }

    default:
      return { label }
  }
}
