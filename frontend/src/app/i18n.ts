import aiZh from '@/pages/account/locales/ai.zh-CN'
import aiEn from '@/pages/account/locales/ai.en'
import aiConnectionZh from '@/pages/account/locales/aiConnection.zh-CN'
import officialAiZh from '@/pages/account/locales/officialAi.zh-CN'
import accountFeedbackZh from '@/pages/account/locales/feedback.zh-CN'
import accountFeedbackEn from '@/pages/account/locales/feedback.en'
import usersFeedbackZh from '@/pages/users/locales/feedback.zh-CN'
import usersFeedbackEn from '@/pages/users/locales/feedback.en'
import exercisesFeedbackZh from '@/pages/exercises/locales/feedback.zh-CN'
import exercisesFeedbackEn from '@/pages/exercises/locales/feedback.en'
import homeZh from '@/pages/home/locales/zh-CN'
import homeEn from '@/pages/home/locales/en'
import commonZh from '@/shared/i18n/locales/zh-CN'
import commonEn from '@/shared/i18n/locales/en'
import notFoundZh from '@/pages/not-found/locales/zh-CN'
import notFoundEn from '@/pages/not-found/locales/en'
import accountZh from '@/pages/account/locales/zh-CN'
import accountEn from '@/pages/account/locales/en'
import usersEn from '@/pages/users/locales/en'
import startupEn from '@/shared/ui/startup/locales/en'
import welcomeEn from '@/pages/account/locales/welcome.en'
import authZh from '@/pages/account/locales/auth.zh-CN'
import authEn from '@/pages/account/locales/auth.en'
import usersZh from '@/pages/users/locales/zh-CN'
import startupZh from '@/shared/ui/startup/locales/zh-CN'
import exercisesZh from '@/pages/exercises/locales/zh-CN'
import exercisesEn from '@/pages/exercises/locales/en'
import trainingZh from '@/pages/training/locales/zh-CN'
import trainingEn from '@/pages/training/locales/en'
import jioZh from '@/pages/training/locales/jio.zh-CN'
import nutritionZh from '@/pages/nutrition/locales/zh-CN'
import nutritionEn from '@/pages/nutrition/locales/en'
import progressZh from '@/pages/progress/locales/zh-CN'
import progressEn from '@/pages/progress/locales/en'

export const resources = {
  'zh-CN': {
    jio: jioZh,
    training: trainingZh,
    nutrition: nutritionZh,
    progress: progressZh,
    ai: aiZh,
    aiConnection: aiConnectionZh,
    officialAi: officialAiZh,
    common: commonZh,
    notFound: notFoundZh,
    home: homeZh,
    account: accountZh,
    welcome: { welcome: accountZh.welcome, oauth: accountZh.oauth },
    auth: authZh,
    users: usersZh,
    startup: startupZh,
    exercises: exercisesZh,
    accountFeedback: accountFeedbackZh,
    usersFeedback: usersFeedbackZh,
    exercisesFeedback: exercisesFeedbackZh,
  },
  en: {
    training: trainingEn,
    nutrition: nutritionEn,
    progress: progressEn,
    jio: {
      ...jioZh,
      name: 'Jio',
      adjust: 'Adjust this workout',
      trust: 'Permission for this chat',
      defaultTrust: 'Default permission for new chats',
      trustLevels: {
        READ_ONLY: 'Read-only suggestions',
        CONFIRM: 'Confirm each step',
        TRUSTED: 'Full trust',
      },
      trustHelp:
        'Read-only suggestions never write data; confirm each step previews changes first; full trust runs personal actions automatically and still applies permissions and business checks',
    },
    account: accountEn,
    users: usersEn,
    startup: startupEn,
    ai: aiEn,
    common: commonEn,
    notFound: notFoundEn,
    home: homeEn,
    auth: authEn,
    exercises: exercisesEn,
    welcome: welcomeEn,
    accountFeedback: accountFeedbackEn,
    usersFeedback: usersFeedbackEn,
    exercisesFeedback: exercisesFeedbackEn,
  },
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
