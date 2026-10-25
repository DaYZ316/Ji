import type { ErrorDescription } from '@/shared/api/errors'
import { ErrorText } from '@/shared/ui/ErrorText'
import styles from './Account.module.css'

export function LoadState({ error, retry }: { error?: ErrorDescription; retry: () => void }) {
  return error ? (
    <div className={styles.recovery}>
      <p role="alert">
        <ErrorText error={error} />
      </p>
      <button className="secondary" onClick={retry}>
        重试
      </button>
    </div>
  ) : (
    <p role="status">正在读取账号信息…</p>
  )
}
