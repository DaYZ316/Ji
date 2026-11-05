import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { JioChat } from './JioChat'
import { JioHistory } from './JioHistory'
import { JioStart } from './JioStart'
import styles from './Jio.module.css'

export function JioPanel() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  const dialog = useRef<HTMLDialogElement>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const open = jio.open
  const close = useEffectEvent(() => jio.close())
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
    const wide = window.matchMedia('(min-width: 1100px)')
    const show = () => (wide.matches ? node.show() : node.showModal())
    const resize = () => {
      if (open && node.open) {
        node.close()
        show()
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open && wide.matches) close()
    }
    wide.addEventListener('change', resize)
    document.addEventListener('keydown', escape)
    if (open) {
      if (!node.open) show()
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
      wide.removeEventListener('change', resize)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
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
          <Button
            className={styles.panelButton}
            aria-pressed={historyOpen}
            onClick={() => setHistoryOpen((old) => !old)}
          >
            {t(($) => $.chatHistory)}
          </Button>
          <Button
            className={styles.panelButton}
            onClick={() => {
              setHistoryOpen(false)
              jio.newTask()
            }}
          >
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
        {historyOpen && (
          <JioHistory
            active={jio.open}
            onSelect={(id) => {
              jio.select(id)
              setHistoryOpen(false)
            }}
          />
        )}
        <div className={styles.chatHost} hidden={historyOpen}>
          {jio.taskId ? (
            <JioChat key={jio.taskId} id={jio.taskId} active={jio.open && !historyOpen} />
          ) : (
            <JioStart
              key={JSON.stringify(jio.context)}
              onCreated={jio.select}
              context={jio.context}
              compact
            />
          )}
        </div>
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
