import type { MealItem, MealType, OilLevel } from '@/shared/nutrition/api'
import { shiftDate } from '@/shared/nutrition/api'
import { sumItems, withOilLevel } from '@/shared/nutrition/oilMath'

export type WeekStripDay = {
  date: string
  dayNum: number
  isToday: boolean
  isFuture: boolean
  isSelected: boolean
}

export function inferDefaultMealType(now = new Date()): MealType {
  const minutes = now.getHours() * 60 + now.getMinutes()
  if (minutes < 10 * 60 + 30) return 'BREAKFAST'
  if (minutes < 15 * 60) return 'LUNCH'
  if (minutes < 21 * 60) return 'DINNER'
  return 'SNACK'
}

function parseDateParts(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return { year, month, day }
}

export function formatWeekdayShort(dateStr: string, locale: string): string {
  const { year, month, day } = parseDateParts(dateStr)
  const dt = new Date(year, month - 1, day, 12)
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(dt)
}

/** Builds a 7-day sliding window ending no later than today, centering historical selections when possible. */
export function buildWeekStrip(selectedDate: string, today: string): WeekStripDay[] {
  const anchorCandidate = shiftDate(selectedDate, 3)
  const endDate = anchorCandidate > today ? today : anchorCandidate
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(endDate, index - 6)
    const { day } = parseDateParts(date)
    return {
      date,
      dayNum: day,
      isToday: date === today,
      isFuture: date > today,
      isSelected: date === selectedDate,
    }
  })
}

export function monthsInDates(dates: readonly string[]): string[] {
  const seen = new Set<string>()
  for (const date of dates) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      seen.add(date.slice(0, 7))
    }
  }
  return [...seen]
}

export function oilCalorieDelta(items: readonly MealItem[], currentLevel: OilLevel): number {
  if (currentLevel === 'NORMAL' || items.length === 0) return 0
  const currentTotal = sumItems(items).caloriesKcal
  const normalTotal = sumItems(withOilLevel(items, 'NORMAL')).caloriesKcal
  return Math.round(currentTotal - normalTotal)
}
