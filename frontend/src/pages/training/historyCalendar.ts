import type { CalendarDay } from './api'

export function localDay(value = new Date()) {
  return `${String(value.getFullYear()).padStart(4, '0')}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

export function calendarDate(value: string) {
  const date = new Date(0)
  const [year, month, day = 1] = value.split('-').map(Number)
  date.setHours(12, 0, 0, 0)
  date.setFullYear(year, month - 1, day)
  return date
}

export function validMonth(value: string | null): value is string {
  return !!value && /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(value) && !value.startsWith('0000')
}

export function validDay(value: string | null): value is string {
  return (
    !!value &&
    /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) &&
    validMonth(value.slice(0, 7)) &&
    localDay(calendarDate(value)) === value
  )
}

export function shiftMonth(month: string, offset: number) {
  const date = calendarDate(month)
  date.setMonth(date.getMonth() + offset)
  return localDay(date).slice(0, 7)
}

export function monthCells(month: string) {
  const first = calendarDate(month)
  const offset = (first.getDay() + 6) % 7
  const last = calendarDate(month)
  last.setMonth(last.getMonth() + 1, 0)
  const count = last.getDate()
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1
    return day >= 1 && day <= count ? `${month}-${String(day).padStart(2, '0')}` : null
  })
}

export function initialHistoryDay(month: string, today: string, days: CalendarDay[]) {
  const latest = days
    .map((day) => day.date)
    .sort()
    .at(-1)
  return latest ?? (today.startsWith(month + '-') ? today : month + '-01')
}

export function monthTotals(days: CalendarDay[]) {
  return {
    days: days.length,
    records: days.reduce((total, day) => total + day.recordCount, 0),
    sets: days.reduce((total, day) => total + day.completedSets, 0),
  }
}

export const trainingHistoryAnchor = 'training-history'
const historyFragment = '#' + trainingHistoryAnchor

export function readHistorySelection(params: URLSearchParams) {
  const rawMonth = params.get('month')
  const rawDate = params.get('date')
  const rawPage = Number(params.get('page') ?? 0)
  const month = validMonth(rawMonth) ? rawMonth : undefined
  const date = month && validDay(rawDate) && rawDate.startsWith(month + '-') ? rawDate : undefined
  const page =
    date && Number.isSafeInteger(rawPage) && rawPage >= 0 && rawPage <= 1000000 ? rawPage : 0
  return { month, date, page }
}

export function historyLocation(month?: string, date?: string, page = 0) {
  const params = new URLSearchParams()
  if (month) params.set('month', month)
  if (date) {
    params.set('date', date)
    params.set('page', String(page))
  }
  const search = params.toString()
  return '/training' + (search ? '?' + search : '') + historyFragment
}

export function legacyHistoryLocation(search: string) {
  const { month, date, page } = readHistorySelection(new URLSearchParams(search))
  return historyLocation(month, date, page)
}

export function historyReturnTo(value: string | null) {
  const [path, query] = value?.split('#', 1)[0]?.split('?') ?? []
  if (path !== '/training' && path !== '/training/history') return historyLocation()
  const params = new URLSearchParams(query)
  const { month, date, page } = readHistorySelection(params)
  const rawPage = params.get('page')
  return month && date && (rawPage === null || page === Number(rawPage))
    ? historyLocation(month, date, page)
    : historyLocation()
}
