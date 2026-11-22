import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { useJio } from './context'
import { JioIcon } from './JioIcon'
import styles from './JioLauncher.module.css'

export function JioLauncher() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  return (
    <Button
      variant="secondary"
      shape="circle"
      className={styles.launcher}
      aria-label={jio.open ? t(($) => $.close) : t(($) => $.name)}
      aria-haspopup="dialog"
      aria-expanded={jio.open}
      aria-controls="jio-panel"
      data-jio-launcher=""
      onClick={() => (jio.open ? jio.close() : jio.show())}
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') return
        const rect = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty(
          '--jio-icon-x',
          `${(event.clientX - rect.left - rect.width / 2) * 0.08}px`,
        )
        event.currentTarget.style.setProperty(
          '--jio-icon-y',
          `${(event.clientY - rect.top - rect.height / 2) * 0.08}px`,
        )
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty('--jio-icon-x', '0px')
        event.currentTarget.style.setProperty('--jio-icon-y', '0px')
      }}
    >
      <JioIcon state={jio.activity} />
    </Button>
  )
}
