import type { ErrorDescription } from '@/shared/api/errors'
import { ErrorNotice } from '@/shared/ui/toast/ErrorNotice'
import styles from './Account.module.css'
import { useTranslation } from 'react-i18next'
import { LoadingState } from '@/shared/ui/LoadingState'

export function LoadState({ error, retry }: { error?: ErrorDescription; retry: () => void }) {
  const { t } = useTranslation('common')
  return error ? (
    <div className={styles.recovery}>
      <ErrorNotice id="account-data" error={error} title="account" />
      <button className="secondary" onClick={retry}>
        重试
      </button>
    </div>
  ) : (
    <LoadingState label={t(($) => $.loading.account)} />
  )
}
