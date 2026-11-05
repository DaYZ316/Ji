import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { useJio } from './context'
import styles from './JioLauncher.module.css'

export function JioLauncher() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const syncVisibility = () => {
      button.current?.toggleAttribute('data-document-hidden', document.hidden)
    }
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => document.removeEventListener('visibilitychange', syncVisibility)
  }, [])

  return (
    <Button
      ref={button}
      className={styles.launcher}
      aria-label={'AI · ' + t(($) => $.name)}
      aria-haspopup="dialog"
      aria-expanded={jio.open}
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
      <svg className={styles.icon} viewBox="0 0 240 240" aria-hidden="true">
        <g className={styles.follow}>
          <g className={styles.press}>
            <g className={styles.breathe}>
              {[0, 90, 180, 270].map((angle, index) => (
                <g key={angle} transform={`rotate(${angle} 120 120)`}>
                  <g className={styles.petal}>
                    <path
                      className={index === 1 ? styles.accent : undefined}
                      d="M120 27 C126 56 145 76 177 80 C159 87 148 99 144 117 C136 94 121 83 98 82 C112 66 119 48 120 27Z"
                    />
                  </g>
                </g>
              ))}
            </g>
          </g>
        </g>
      </svg>
    </Button>
  )
}
