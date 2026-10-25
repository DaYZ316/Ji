import commonZh from '@/shared/i18n/locales/zh-CN'
import commonEn from '@/shared/i18n/locales/en'
import notFoundZh from '@/pages/not-found/locales/zh-CN'
import notFoundEn from '@/pages/not-found/locales/en'

export const resources = {
  'zh-CN': { common: commonZh, notFound: notFoundZh },
  en: { common: commonEn, notFound: notFoundEn },
} as const

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: (typeof resources)['zh-CN']
    enableSelector: true
    strictKeyChecks: true
    returnNull: false
  }
}
