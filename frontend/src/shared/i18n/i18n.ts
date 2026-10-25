import { createInstance, type Resource } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { normalizeLocale, readLocale, saveLocale, type Locale } from './locale.ts'

export const i18n = createInstance()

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

export function setLocale(locale: Locale) {
  return i18n
    .changeLanguage(locale)
    .then(() => {
      saveLocale(locale)
      document.documentElement.lang = getLocale()
    })
    .catch((error: unknown) => {
      console.error('Could not change language', error)
    })
}
