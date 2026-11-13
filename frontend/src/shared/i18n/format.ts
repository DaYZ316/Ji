import type { Locale } from './locale.ts'

export function formatDate(value: string, locale: Locale, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(
    locale,
    options ?? { dateStyle: 'medium', timeStyle: 'medium' },
  ).format(new Date(value))
}

export function formatNumber(value: number, locale: Locale, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale, options).format(value)
}
