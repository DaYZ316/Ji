import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'

export function date(value: string) {
  return formatDate(value, getLocale(), {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  })
}
