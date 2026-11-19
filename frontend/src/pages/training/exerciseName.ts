import type { Locale } from '@/shared/i18n/locale'
import type { PlanItem } from './api'

export function exerciseName(item: Pick<PlanItem, 'name' | 'snapshot'>, locale: Locale) {
  const { snapshot } = item
  if (snapshot.origin !== 'SYSTEM') return item.name
  return (
    snapshot.translations?.[locale]?.name?.trim() ||
    snapshot.translations?.en?.name?.trim() ||
    snapshot.englishName?.trim() ||
    item.name
  )
}

export function exerciseLines(
  item: Pick<PlanItem, 'snapshot'>,
  field: 'instructions' | 'tips' | 'mistakes',
  locale: Locale,
) {
  const { snapshot } = item
  const text =
    (snapshot.origin === 'SYSTEM'
      ? snapshot.translations?.[locale]?.[field]?.trim() ||
        snapshot.translations?.en?.[field]?.trim()
      : undefined) ||
    snapshot[field] ||
    ''
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}
