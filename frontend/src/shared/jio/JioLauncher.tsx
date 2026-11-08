import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { useJio } from './context'
import { JioIcon } from './JioIcon'
import styles from './JioLauncher.module.css'

export function JioLauncher() {
  const jio = useJio()
  const rotation = useRef(0)
  const { t } = useTranslation('jio')
  return (
    <Button
      className={styles.launcher}
      aria-label={'AI · ' + t(($) => $.name)}
      aria-haspopup="dialog"
      aria-expanded={jio.open}
      onClick={(event) => {
        rotation.current += 360
        event.currentTarget.style.setProperty('--jio-launcher-rotation', `${rotation.current}deg`)
        if (jio.open) jio.close()
        else jio.show()
      }}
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
      <JioIcon />
    </Button>
  )
}
