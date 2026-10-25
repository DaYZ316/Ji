import type { ErrorDescription } from '@/shared/api/errors'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { useToast } from './toastContext'
import type { ToastTitle } from './toastStore'
import styles from './ErrorNotice.module.css'

export function ErrorNotice({
  id,
  error,
  title = 'request',
}: {
  id: string
  error?: ErrorDescription
  title?: ToastTitle
}) {
  const toast = useToast()
  const { t } = useTranslation('common')
  return (
    <div className={styles.notice} lang={getLocale()}>
      <p>{t(($) => $.notifications.titles[title])}</p>
      {error && (
        <button
          type="button"
          className="secondary"
          onClick={() => toast.showError({ id, title, error })}
        >
          {t(($) => $.notifications.details)}
        </button>
      )}
    </div>
  )
}
