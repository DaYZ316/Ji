import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioChat } from './JioChat'
import { JioHistory } from './JioHistory'
import { JioStart } from './JioStart'
import styles from './Jio.module.css'

export function JioPanel() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  const dialog = useRef<HTMLDialogElement>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [title, setTitle] = useState<{ id: string; value?: string }>()
  const taskId = jio.taskId
  const showTitle = useCallback(
    (value: string | undefined) => {
      if (taskId) setTitle({ id: taskId, value })
    },
    [taskId],
  )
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
  // On desktop the panel starts below the app header and moves up with it as the page scrolls.
  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    let pending = 0
    const place = () => {
      pending = 0
      const header = document.querySelector('header:has(+ #main-content)')
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0)
      node.style.setProperty('--jio-top', top + 'px')
    }
    const schedule = () => {
      pending ||= requestAnimationFrame(place)
    }
    place()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(pending)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [open])
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.panel}
      aria-label={t(($) => $.name)}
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
        <h2 className={styles.panelTitle}>
          {historyOpen
            ? t(($) => $.chatHistory)
            : jio.taskId
              ? title?.id === jio.taskId && title.value
                ? title.value
                : t(($) => $.name)
              : t(($) => $.newTask)}
        </h2>
        <div className={styles.panelActions}>
          <Tooltip content={t(($) => $.chatHistory)} side="bottom">
            <Button
              className={styles.panelButton}
              aria-label={t(($) => $.chatHistory)}
              aria-pressed={historyOpen}
              onClick={() => setHistoryOpen((old) => !old)}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 12a8 8 0 1 0 2.3-5.6M4 4v3.5h3.5M12 8v4.5l3 1.8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Button>
          </Tooltip>
          <Tooltip content={t(($) => $.newTask)} side="bottom">
            <Button
              className={styles.panelButton}
              aria-label={t(($) => $.newTask)}
              onClick={() => {
                setHistoryOpen(false)
                jio.newTask()
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 20a8 8 0 1 0-7-4.1L4 20l4.1-1A8 8 0 0 0 12 20ZM12 8.5v7M8.5 12h7"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Button>
          </Tooltip>
          <Tooltip content={t(($) => $.workspace)} side="bottom">
            <Link
              className={styles.panelButton}
              to="/ai"
              aria-label={t(($) => $.workspace)}
              onClick={jio.close}
              onPointerEnter={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                event.currentTarget.style.setProperty(
                  '--button-hover-x',
                  `${event.clientX - rect.left}px`,
                )
                event.currentTarget.style.setProperty(
                  '--button-hover-y',
                  `${event.clientY - rect.top}px`,
                )
              }}
              onFocus={(event) => {
                event.currentTarget.style.setProperty('--button-hover-x', '50%')
                event.currentTarget.style.setProperty('--button-hover-y', '50%')
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </Tooltip>
          <Tooltip content={t(($) => $.close)} side="bottom">
            <Button
              className={styles.panelButton}
              onClick={jio.close}
              aria-label={t(($) => $.close)}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6 6l12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </Button>
          </Tooltip>
        </div>
      </header>
      <div className={styles.panelBody}>
        {historyOpen && (
          <JioHistory
            active={jio.open}
            current={jio.taskId}
            onSelect={(id) => {
              jio.select(id)
              setHistoryOpen(false)
            }}
          />
        )}
        <div className={styles.chatHost} hidden={historyOpen}>
          {jio.taskId ? (
            <JioChat
              key={jio.taskId}
              id={jio.taskId}
              active={jio.open && !historyOpen}
              onTitle={showTitle}
            />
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
    </dialog>,
    document.body,
  )
}
