import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { useJio } from './context'
import styles from './JioLauncher.module.css'

export function JioLauncher() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  return (
    <Button
      className={styles.launcher}
      aria-haspopup="dialog"
      aria-expanded={jio.open}
      onClick={() => (jio.open ? jio.close() : jio.show())}
    >
      <span className={styles.mark} aria-hidden="true">
        j.
      </span>
      {t(($) => $.name)}
    </Button>
  )
}
