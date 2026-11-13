import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useToast } from '@/shared/ui/toast/toastContext'
import { JioChat } from './JioChat'
import { JioHistory } from './JioHistory'
import { JioStart } from './JioStart'
import styles from './Jio.module.css'

export function JioPanel() {
  const jio = useJio()
  const { t } = useTranslation('jio')
  const toast = useToast()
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
  const heading = historyOpen
    ? t(($) => $.chatHistory)
    : jio.taskId
      ? title?.id === jio.taskId && title.value
        ? title.value
        : t(($) => $.name)
      : t(($) => $.newTask)
  const close = useEffectEvent(() => jio.close())
  const frame = useRef<{ transform: string; opacity: string }>(undefined)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    let animation: Animation | undefined
    const style = getComputedStyle(node)
    const time = style.getPropertyValue('--motion-resize').trim()
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
    const easing = style.getPropertyValue('--ease-out').trim() || 'ease-out'
    const options = { duration, easing }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        open &&
        !event.defaultPrevented &&
        !document.querySelector('dialog:modal')
      )
        close()
    }
    document.addEventListener('keydown', escape)
    if (open) {
      // Keep the header controls reachable on every screen size.
      if (!node.open) node.show()
      if (!reduced) {
        animation = node.animate(
          [
            frame.current ?? { transform: 'translateX(100%)', opacity: '0' },
            { transform: 'translateX(0)', opacity: '1' },
          ],
          options,
        )
      }
    } else if (node.open) {
      document
        .querySelector<HTMLButtonElement>('[data-jio-launcher]')
        ?.focus({ preventScroll: true })
      if (reduced) node.close()
      else {
        animation = node.animate(
          [
            frame.current ?? { transform: 'translateX(0)', opacity: '1' },
            { transform: 'translateX(100%)', opacity: '0' },
          ],
          options,
        )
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
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const narrow = window.matchMedia('(max-width: 1099px)')
    let restore = () => {}
    const sync = () => {
      restore()
      restore = () => {}
      if (!narrow.matches) return
      const background = Array.from(
        document.querySelectorAll<HTMLElement>(
          '#main-content, header:has(+ #main-content) nav, header:has(+ #main-content) .brand, #main-content ~ footer',
        ),
      )
      const inert = background.map((node) => node.inert)
      const overflow = document.documentElement.style.overflow
      background.forEach((node) => {
        node.inert = true
      })
      document.documentElement.style.overflow = 'hidden'
      restore = () => {
        background.forEach((node, index) => {
          node.inert = inert[index] ?? false
        })
        document.documentElement.style.overflow = overflow
      }
    }
    const trapFocus = (event: KeyboardEvent) => {
      if (
        event.key !== 'Tab' ||
        !narrow.matches ||
        event.defaultPrevented ||
        document.querySelector('dialog:modal')
      )
        return
      const selector =
        'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]'
      const controls = [
        ...Array.from(jio.toolbarHost?.querySelectorAll<HTMLElement>(selector) ?? []),
        document.querySelector<HTMLButtonElement>('[data-jio-launcher]'),
        ...Array.from(dialog.current?.querySelectorAll<HTMLElement>(selector) ?? []),
      ].filter(
        (node): node is HTMLElement =>
          !!node && !node.closest('[hidden], [inert]') && node.getClientRects().length > 0,
      )
      const focused = document.activeElement
      const index = focused instanceof HTMLElement ? controls.indexOf(focused) : -1
      if (index < 0 || (event.shiftKey ? index === 0 : index === controls.length - 1)) {
        event.preventDefault()
        controls[event.shiftKey ? controls.length - 1 : 0]?.focus()
      }
    }
    sync()
    narrow.addEventListener('change', sync)
    document.addEventListener('keydown', trapFocus)
    return () => {
      restore()
      narrow.removeEventListener('change', sync)
      document.removeEventListener('keydown', trapFocus)
    }
  }, [open, jio.toolbarHost])
  // The panel stays below the shared header, including on narrow screens.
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
  const actions = (
    <div className={styles.panelActions}>
      <Tooltip content={t(($) => $.chatHistory)} side="bottom">
        <Button
          className={`${styles.panelButton} ${styles.historyButton}`}
          aria-label={t(($) => $.chatHistory)}
          aria-pressed={historyOpen}
          onClick={() => setHistoryOpen((old) => !old)}
        >
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <g className={styles.historyOrbit}>
              <path
                d="M6.5 10a11 11 0 1 1-1.3 10"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M5.8 4.8v6.7h6.7"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <path
              className={styles.panelIconAccent}
              d="M16 9.5V16l4.5 3"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Button>
      </Tooltip>
      <Tooltip content={t(($) => $.newTask)} side="bottom">
        <Button
          className={`${styles.panelButton} ${styles.newChatButton}`}
          aria-label={t(($) => $.newTask)}
          onClick={() => {
            setHistoryOpen(false)
            jio.newTask()
          }}
        >
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path
              d="M27 15.5a11 11 0 0 1-11 11c-1.8 0-3.5-.4-5-1.2L4.5 28l1.8-7A11 11 0 1 1 27 15.5Z"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className={`${styles.panelIconAccent} ${styles.newChatPlus}`}
              d="M16 10v10M11 15h10"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </Button>
      </Tooltip>
      <Tooltip content={t(($) => $.expand)} side="bottom">
        <Button
          className={`${styles.panelButton} ${styles.expandButton}`}
          aria-label={t(($) => $.expand)}
          onClick={() =>
            toast.show({ id: 'jio-expand', tone: 'info', title: t(($) => $.expandUnavailable) })
          }
        >
          <svg
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path className={styles.expandTopLeft} d="M12 6H6v6" />
            <path className={`${styles.panelIconAccent} ${styles.expandTopRight}`} d="M20 6h6v6" />
            <path className={styles.expandBottomRight} d="M26 20v6h-6" />
            <path
              className={`${styles.panelIconAccent} ${styles.expandBottomLeft}`}
              d="M12 26H6v-6"
            />
          </svg>
        </Button>
      </Tooltip>
    </div>
  )
  return (
    <>
      {jio.toolbarHost && createPortal(actions, jio.toolbarHost)}
      {jio.titleHost &&
        createPortal(
          <h2 id="jio-panel-title" className={styles.panelTitle} title={heading}>
            {heading}
          </h2>,
          jio.titleHost,
        )}
      {createPortal(
        <>
          <div
            className={styles.panelBackdrop}
            data-open={open || undefined}
            onClick={jio.close}
            aria-hidden="true"
          />
          <dialog
            ref={dialog}
            id="jio-panel"
            inert={!open}
            className={styles.panel}
            aria-labelledby={jio.titleHost ? 'jio-panel-title' : undefined}
            aria-label={jio.titleHost ? undefined : heading}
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
            <div className={styles.panelBody}>
              {historyOpen && (
                <JioHistory
                  active={jio.open}
                  current={jio.taskId}
                  onSelect={(id) => {
                    jio.select(id)
                    setHistoryOpen(false)
                  }}
                  onDeleted={(id) => {
                    if (id === jio.taskId) jio.newTask({})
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
          </dialog>
        </>,
        document.body,
      )}
    </>
  )
}
