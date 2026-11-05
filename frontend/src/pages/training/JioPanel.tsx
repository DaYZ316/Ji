import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { JioTask } from './JioTask'
import { JioStart } from './JioStart'
import styles from './Jio.module.css'

export function JioPanel() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<{ transform: string; opacity: string }>(undefined)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    let animation: Animation | undefined
    let backdrop: Animation | undefined
    const style = getComputedStyle(node)
    const time = style.getPropertyValue('--motion-move').trim()
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
    const easing = style.getPropertyValue('--ease-out').trim() || 'ease-out'
    const options = { duration, easing }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (jio.open) {
      if (!node.open) node.showModal()
      if (!reduced) {
        animation = node.animate(
          [
            frame.current ?? { transform: 'translateX(100%)', opacity: '0' },
            { transform: 'translateX(0)', opacity: '1' },
          ],
          options,
        )
        backdrop = node.animate([{ opacity: 0 }, { opacity: 1 }], {
          ...options,
          pseudoElement: '::backdrop',
        })
      }
    } else if (node.open) {
      if (reduced) node.close()
      else {
        animation = node.animate(
          [
            frame.current ?? { transform: 'translateX(0)', opacity: '1' },
            { transform: 'translateX(100%)', opacity: '0' },
          ],
          options,
        )
        backdrop = node.animate([{ opacity: 1 }, { opacity: 0 }], {
          ...options,
          pseudoElement: '::backdrop',
        })
        animation.onfinish = () => {
          node.close()
          frame.current = undefined
        }
      }
    }
    return () => {
      if (animation?.playState === 'running') {
        const current = getComputedStyle(node)
        frame.current = { transform: current.transform, opacity: current.opacity }
      } else frame.current = undefined
      animation?.cancel()
      backdrop?.cancel()
    }
  }, [jio.open])
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.panel}
      aria-labelledby="jio-panel-title"
      onCancel={(event) => {
        event.preventDefault()
        jio.close()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) {
          const bounds = dialog.current.getBoundingClientRect()
          if (event.clientX < bounds.left) jio.close()
        }
      }}
    >
      <header className={styles.panelHeading}>
        <h2 id="jio-panel-title">{t(($) => $.name)}</h2>
        <div className={styles.panelActions}>
          <Button className={styles.panelButton} onClick={() => jio.newTask()}>
            {t(($) => $.newTask)}
          </Button>
          <Button
            className={`${styles.panelButton} ${styles.panelClose}`}
            onClick={jio.close}
            aria-label={t(($) => $.close)}
          >
            ×
          </Button>
        </div>
      </header>
      <div className={styles.panelBody}>
        {jio.taskId ? (
          <JioTask key={jio.taskId} id={jio.taskId} compact active={jio.open} />
        ) : (
          <JioStart
            key={JSON.stringify(jio.context)}
            onCreated={jio.select}
            context={jio.context}
            compact
          />
        )}
      </div>
      <footer className={styles.panelFooter}>
        <Link className={styles.detailLink} to="/ai" onClick={jio.close}>
          {t(($) => $.workspace)} ↗
        </Link>
      </footer>
    </dialog>,
    document.body,
  )
}
