import { formatDate } from '@/shared/i18n/format'

// Unmigrated account pages keep their Chinese date presentation.
export function date(value: string) {
  return formatDate(value, 'zh-CN', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  })
}
