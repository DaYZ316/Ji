import { useTranslation } from 'react-i18next'
import { getLocale, setLocale } from '@/shared/i18n/i18n'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { transitionLanguage } from '@/shared/ui/startup/transitionLanguage'
import { useCircleHover } from './useCircleHover'
import styles from './Shell.module.css'

export function LanguageButton() {
  const { t } = useTranslation('common')
  const locale = getLocale()
  const languageHover = useCircleHover()
  return (
    <Tooltip content={t(($) => $.header.language)} side="bottom">
      <button
        {...languageHover}
        type="button"
        className={styles.quietButton + ' ' + styles.languageButton}
        aria-label={t(($) => $.header.language)}
        aria-description={t(($) => $.header.currentLanguage)}
        onClick={() =>
          void transitionLanguage(() => setLocale(locale === 'zh-CN' ? 'en' : 'zh-CN'))
        }
      >
        <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <g
            className={
              styles.languagePlacement +
              ' ' +
              styles.chineseChoice +
              (locale === 'zh-CN' ? ' ' + styles.mainChoice : '')
            }
            fill={locale === 'zh-CN' ? 'var(--icon-accent)' : 'currentColor'}
          >
            <path d="M7.4 3.6c3.3-.8 5 1 3.8 4.1l-3.3.6c.6-2.2.5-3.6-.5-4.7ZM1.8 7.8c4.4 1.3 10.7.7 15.6-1l-1.2 4c-5 1.3-9.4 1.4-13.5 0Z" />
            <path d="m11.1 10.7 3.3-.9C13.8 17.8 9 23.5 1.8 25.6l1-3.5c5.3-2.8 7.6-6.7 8.3-11.4Z" />
            <path d="m4 12.2 3.3.5c1.8 4 5.4 6.4 9.7 7l-2.2 3.9C8.8 21.7 5.3 17.7 4 12.2Z" />
          </g>
          <g
            className={
              styles.languagePlacement +
              ' ' +
              styles.englishChoice +
              (locale === 'en' ? ' ' + styles.mainChoice : '')
            }
            fill={locale === 'en' ? 'var(--icon-accent)' : 'currentColor'}
          >
            <path
              fillRule="evenodd"
              d="m12.8 29.2.6-1.9c1.9-.3 2.8-1.8 3.8-3.9l6.3-13.1 2.8-.7 2.2 15.1c.3 1.8.8 2.5 2.8 2.9l-.5 1.7h-8.6l.5-1.9 1.9-.6-.4-3.9h-4.7L18 26.8l2.1.6-.5 1.9Zm8-9.3h3.1l-.7-5.1Z"
            />
          </g>
        </svg>
      </button>
    </Tooltip>
  )
}
