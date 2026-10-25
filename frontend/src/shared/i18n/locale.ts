export type Locale = 'zh-CN' | 'en'

export function normalizeLocale(value: string | null | undefined): Locale {
  return value?.toLowerCase().split('-')[0] === 'en' ? 'en' : 'zh-CN'
}

export function readLocale(): Locale {
  try {
    const saved = localStorage.getItem('ji.locale')
    return saved === 'en' ? 'en' : 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

export function saveLocale(locale: Locale) {
  try {
    localStorage.setItem('ji.locale', locale)
  } catch {
    /* Language selection still works for this visit. */
  }
}
