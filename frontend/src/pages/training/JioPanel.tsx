import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { JioActionIcon, type JioAction } from '@/shared/jio/JioActionIcon'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioChat } from './JioChat'
import { JioHistory } from './JioHistory'
import { JioStart } from './JioStart'
import styles from './JioPanel.module.css'

export function JioPanel() {
  const jio = useJio()
  const location = useLocation()
  const { t } = useTranslation('jio')
  const dialog = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyVisit, setHistoryVisit] = useState(0)
  const [viewRequest, setViewRequest] = useState(jio.conversationRequest)
  if (viewRequest !== jio.conversationRequest) {
    setViewRequest(jio.conversationRequest)
    setHistoryOpen(false)
  }
  const [title, setTitle] = useState<{ id: string; value?: string }>()
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1099px)').matches)
  const taskId = jio.taskId
  const open = jio.open
  const expanded = jio.displayMode === 'expanded'
  const modal = narrow || expanded
  const heading = historyOpen
    ? t(($) => $.chatHistory)
    : taskId && title?.id === taskId && title.value
      ? title.value
      : taskId
        ? t(($) => $.name)
        : t(($) => $.newTask)
  const showTitle = useCallback(
    (value: string | undefined) => {
      if (taskId) setTitle({ id: taskId, value })
    },
    [taskId],
  )
  const dismiss = useCallback(() => {
    if (expanded && !narrow) jio.setDisplayMode('docked')
    else jio.close()
  }, [expanded, narrow, jio])
  const dismissFromEffect = useEffectEvent(dismiss)
  const frame = useRef<{ transform: string; opacity: string }>(undefined)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1099px)')
    const change = () => setNarrow(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    let animation: Animation | undefined
    const style = getComputedStyle(node)
    const time = style.getPropertyValue('--motion-resize').trim()
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
    const easing = style.getPropertyValue('--ease-out').trim() || 'ease-out'
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (open) {
      if (!node.open) node.show()
      if (!reduced)
        animation = node.animate(
          [
            frame.current ?? { transform: 'translateX(100%)', opacity: '0' },
            { transform: 'translateX(0)', opacity: '1' },
          ],
          { duration, easing },
        )
      headingRef.current?.focus({ preventScroll: true })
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
          { duration, easing },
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
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const node = dialog.current
    if (!node) return
    const escape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('dialog:modal')) return
      if (event.key === 'Escape') {
        if (
          !modal &&
          document.querySelector(
            'header:has(+ #main-content) [aria-expanded="true"]:not([data-jio-launcher])',
          )
        )
          return
        event.preventDefault()
        dismissFromEffect()
        return
      }
      if (event.key !== 'Tab' || !modal) return
      const controls = Array.from(
        node.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]',
        ),
      ).filter(
        (control) => !control.closest('[hidden], [inert]') && control.getClientRects().length,
      )
      if (!controls.length) {
        event.preventDefault()
        headingRef.current?.focus()
        return
      }
      const index = controls.indexOf(document.activeElement as HTMLElement)
      if (index < 0 || (event.shiftKey ? index === 0 : index === controls.length - 1)) {
        event.preventDefault()
        controls[event.shiftKey ? controls.length - 1 : 0]?.focus()
      }
    }
    document.addEventListener('keydown', escape)
    const backgrounds = modal
      ? Array.from(
          document.querySelectorAll<HTMLElement>(
            '#main-content, header:has(+ #main-content), #main-content ~ footer',
          ),
        )
      : []
    const previous = backgrounds.map((background) => background.inert)
    const overflow = document.documentElement.style.overflow
    backgrounds.forEach((background) => {
      background.inert = true
    })
    if (modal) document.documentElement.style.overflow = 'hidden'
    if (!node.contains(document.activeElement)) headingRef.current?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', escape)
      backgrounds.forEach((background, index) => {
        background.inert = previous[index] ?? false
      })
      if (modal) document.documentElement.style.overflow = overflow
    }
  }, [open, modal, location.key])

  useEffect(() => {
    if (open) headingRef.current?.focus({ preventScroll: true })
  }, [open, historyOpen, taskId])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    let pending = 0
    const header = document.querySelector('header:has(+ #main-content)')
    const place = () => {
      pending = 0
      node.style.setProperty(
        '--jio-top',
        Math.max(0, header?.getBoundingClientRect().bottom ?? 0) + 'px',
      )
    }
    const schedule = () => {
      pending ||= requestAnimationFrame(place)
    }
    const observer = new ResizeObserver(schedule)
    if (header) observer.observe(header)
    place()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(pending)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [open, location.key])

  const action = (icon: JioAction, label: string, onClick: () => void, pressed?: boolean) => (
    <Tooltip content={label} side="bottom">
      <Button
        className={styles.action}
        motion="rise"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
        data-action={icon}
      >
        <JioActionIcon name={icon} />
      </Button>
    </Tooltip>
  )
  return createPortal(
    <dialog
      ref={dialog}
      id="jio-panel"
      inert={!open}
      className={styles.panel}
      data-expanded={expanded || undefined}
      aria-modal={modal && open ? true : undefined}
      aria-labelledby="jio-panel-title"
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
    >
      <header className={styles.header}>
        <div className={styles.identity}>
          <JioIcon active={open && !historyOpen} />
          <h2 ref={headingRef} tabIndex={-1} id="jio-panel-title" title={heading}>
            {heading}
          </h2>
        </div>
        <div className={styles.actions}>
          {action(
            historyOpen ? 'back' : 'history',
            historyOpen ? t(($) => $.backToChat) : t(($) => $.chatHistory),
            () => {
              if (!historyOpen) setHistoryVisit((visit) => visit + 1)
              setHistoryOpen((old) => !old)
            },
            historyOpen,
          )}
          {action(
            'new',
            t(($) => $.newTask),
            () => {
              setHistoryOpen(false)
              jio.newTask()
            },
          )}
          {!narrow &&
            action(
              expanded ? 'collapse' : 'expand',
              expanded ? t(($) => $.collapse) : t(($) => $.expand),
              () => jio.setDisplayMode(expanded ? 'docked' : 'expanded'),
              expanded,
            )}
          {action(
            'close',
            t(($) => $.close),
            jio.close,
          )}
        </div>
      </header>
      <div className={styles.body}>
        <div
          className={styles.historyHost}
          data-visible={historyOpen}
          inert={!historyOpen}
          aria-hidden={!historyOpen}
        >
          {historyVisit > 0 && (
            <JioHistory
              key={historyVisit}
              active={open && historyOpen}
              current={taskId}
              onSelect={(id) => {
                jio.select(id)
                setHistoryOpen(false)
              }}
              onDeleted={(id) => {
                if (id === taskId) {
                  jio.newTask({})
                  setHistoryOpen(false)
                }
              }}
            />
          )}
        </div>
        <div
          className={styles.chatHost}
          data-visible={!historyOpen}
          inert={historyOpen}
          aria-hidden={historyOpen}
        >
          {taskId ? (
            <JioChat key={taskId} id={taskId} active={open && !historyOpen} onTitle={showTitle} />
          ) : (
            <JioStart
              key={JSON.stringify(jio.context)}
              onCreated={jio.select}
              context={jio.context}
              compact
              active={open && !historyOpen}
            />
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
