import homeZh from '@/pages/home/locales/zh-CN'
import homeEn from '@/pages/home/locales/en'
import commonZh from '@/shared/i18n/locales/zh-CN'
import commonEn from '@/shared/i18n/locales/en'
import notFoundZh from '@/pages/not-found/locales/zh-CN'
import notFoundEn from '@/pages/not-found/locales/en'
import accountZh from '@/pages/account/locales/zh-CN'
import authZh from '@/pages/account/locales/auth.zh-CN'
import authEn from '@/pages/account/locales/auth.en'
import usersZh from '@/pages/users/locales/zh-CN'
import startupZh from '@/shared/ui/startup/locales/zh-CN'
import exercisesZh from '@/pages/exercises/locales/zh-CN'

export const resources = {
  'zh-CN': {
    common: commonZh,
    notFound: notFoundZh,
    home: homeZh,
    account: accountZh,
    auth: authZh,
    users: usersZh,
    startup: startupZh,
    exercises: exercisesZh,
  },
  en: { common: commonEn, notFound: notFoundEn, home: homeEn, auth: authEn },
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
