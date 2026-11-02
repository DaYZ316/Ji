import { createInstance, type Resource } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { normalizeLocale, readLocale, saveLocale, type Locale } from './locale.ts'

export const i18n = createInstance()
let persistAccountLocale: ((locale: Locale) => void) | undefined

export function bindLocalePersistence(save: (locale: Locale) => void) {
  persistAccountLocale = save
  return () => {
    if (persistAccountLocale === save) persistAccountLocale = undefined
  }
}

export function getLocale(): Locale {
  return normalizeLocale(i18n.resolvedLanguage ?? i18n.language)
}

export async function initializeI18n(resources: Resource) {
  await i18n.use(initReactI18next).init({
    resources,
    lng: readLocale(),
    fallbackLng: 'zh-CN',
    supportedLngs: ['zh-CN', 'en'],
    defaultNS: 'common',
    ns: Object.keys(resources['zh-CN']),
    initAsync: false,
    returnNull: false,
    returnEmptyString: false,
    interpolation: { escapeValue: false },
  })
  document.documentElement.lang = getLocale()
}

export function setLocale(locale: Locale, persist = true) {
  return i18n
    .changeLanguage(locale)
    .then(() => {
      saveLocale(locale)
      document.documentElement.lang = getLocale()
      if (persist) persistAccountLocale?.(locale)
    })
    .catch((error: unknown) => {
      console.error('Could not change language', error)
    })
}
