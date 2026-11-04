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
      aria-label={'AI · ' + t(($) => $.name)}
      aria-haspopup="dialog"
      aria-expanded={jio.open}
      onClick={() => (jio.open ? jio.close() : jio.show())}
    >
      AI
    </Button>
  )
}
