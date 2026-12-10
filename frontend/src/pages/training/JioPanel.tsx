import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { Skeleton } from '@/shared/ui/Skeleton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioChat } from './JioChat'
import { JioHistory } from './JioHistory'
import { JioSettingsView } from './JioSettingsView'
import { JioStart } from './JioStart'
import styles from './JioPanel.module.css'

const TITLE_SKELETON_MIN = 650
const TITLE_PENDING_MAX = 15_000

export function JioPanel() {
  const jio = useJio()
  const location = useLocation()
  const { t } = useTranslation('jio')
  const dialog = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [panelView, setPanelView] = useState<'chat' | 'history' | 'settings'>('chat')
  const [historyVisit, setHistoryVisit] = useState(0)
  const [settingsVisit, setSettingsVisit] = useState(0)
  const [viewRequest, setViewRequest] = useState(jio.conversationRequest)
  if (viewRequest !== jio.conversationRequest) {
    setViewRequest(jio.conversationRequest)
    setPanelView('chat')
  }
  const [title, setTitle] = useState<{ id: string; value?: string }>()
  const [titleLoading, setTitleLoading] = useState(false)
  const titleLoadingSince = useRef(0)
  const titleTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const titleTask = useRef<string | undefined>(undefined)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1099px)').matches)
  const taskId = jio.taskId
  const open = jio.open
  if (!open && panelView === 'settings') setPanelView('chat')
  const historyOpen = panelView === 'history'
  const settingsOpen = panelView === 'settings'
  const chatOpen = panelView === 'chat'
  const expanded = jio.displayMode === 'expanded'
  const modal = narrow || expanded
  const heading = historyOpen
    ? t(($) => $.chatHistory)
    : settingsOpen
      ? t(($) => $.settingsTitle)
      : taskId && title?.id === taskId && title.value
        ? title.value
        : taskId
          ? t(($) => $.name)
          : t(($) => $.newTask)
  const titleShimmer = titleLoading && chatOpen
  const showTitle = useCallback(
    (value: string | undefined, pending: boolean) => {
      if (!taskId) return
      if (titleTask.current !== taskId) {
        titleTask.current = taskId
        titleLoadingSince.current = 0
        clearTimeout(titleTimer.current)
        setTitleLoading(false)
      }
      setTitle((current) =>
        current?.id === taskId && current.value === value ? current : { id: taskId, value },
      )
      if (pending) {
        if (!titleLoadingSince.current) {
          titleLoadingSince.current = performance.now()
          setTitleLoading(true)
        }
        clearTimeout(titleTimer.current)
        titleTimer.current = setTimeout(() => {
          titleLoadingSince.current = 0
          setTitleLoading(false)
        }, TITLE_PENDING_MAX)
        return
      }
      if (!titleLoadingSince.current) return
      const remaining = Math.max(
        0,
        TITLE_SKELETON_MIN - (performance.now() - titleLoadingSince.current),
      )
      clearTimeout(titleTimer.current)
      if (!remaining) {
        titleLoadingSince.current = 0
        setTitleLoading(false)
        return
      }
      titleTimer.current = setTimeout(() => {
        titleLoadingSince.current = 0
        setTitleLoading(false)
      }, remaining)
    },
    [taskId],
  )
  const dismiss = useCallback(() => {
    if (expanded && !narrow) jio.setDisplayMode('docked')
    else jio.close()
  }, [expanded, narrow, jio])
  const dismissFromEffect = useEffectEvent(dismiss)
  const frame = useRef<{ transform: string; opacity: string }>(undefined)
  const headingOpacity = useRef<string>(undefined)

  useEffect(() => () => clearTimeout(titleTimer.current), [])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1099px)')
    const change = () => setNarrow(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    const node = dialog.current
    const content = body.current
    if (!node || !content) return
    let animation: Animation | undefined
    let headingAnimation: Animation | undefined
    const headingNode = headingRef.current
    const style = getComputedStyle(node)
    const time = style.getPropertyValue('--motion-feedback').trim()
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
    const easing = style.getPropertyValue('--ease-out').trim() || 'ease-out'
    const offset = style.getPropertyValue('--space-3').trim()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (open) {
      if (!node.open) node.show()
      if (!reduced)
        animation = content.animate(
          [
            frame.current ?? { transform: `translateX(${offset})`, opacity: '0' },
            { transform: 'translateX(0)', opacity: '1' },
          ],
          { duration, easing },
        )
      if (!reduced && headingNode)
        headingAnimation = headingNode.animate(
          [{ opacity: headingOpacity.current ?? '0' }, { opacity: '1' }],
          { duration, easing },
        )
      headingRef.current?.focus({ preventScroll: true })
    } else if (node.open) {
      document
        .querySelector<HTMLButtonElement>('[data-jio-launcher]')
        ?.focus({ preventScroll: true })
      if (reduced) node.close()
      else {
        animation = content.animate(
          [
            frame.current ?? { transform: 'translateX(0)', opacity: '1' },
            { transform: `translateX(${offset})`, opacity: '0' },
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
        const current = getComputedStyle(content)
        frame.current = { transform: current.transform, opacity: current.opacity }
      } else frame.current = undefined
      animation?.cancel()
      headingOpacity.current =
        headingAnimation?.playState === 'running' && headingNode
          ? getComputedStyle(headingNode).opacity
          : undefined
      headingAnimation?.cancel()
    }
  }, [open, expanded])

  useEffect(() => {
    if (!open) return
    const node = dialog.current
    if (!node) return
    const escape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('dialog:modal')) return
      if (event.key === 'Escape') {
        if (
          jio.toolbarHost?.querySelector('[aria-expanded="true"]') ||
          (!modal &&
            document.querySelector(
              'header:has(+ #main-content) [aria-expanded="true"]:not([data-jio-launcher])',
            ))
        )
          return
        event.preventDefault()
        dismissFromEffect()
        return
      }
      if (event.key !== 'Tab' || !modal) return
      const selector =
        'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]'
      const controls = [
        ...Array.from(jio.toolbarHost?.querySelectorAll<HTMLElement>(selector) ?? []),
        document.querySelector<HTMLButtonElement>('[data-jio-launcher]'),
        ...Array.from(node.querySelectorAll<HTMLElement>(selector)),
      ].filter(
        (control): control is HTMLElement =>
          !!control && !control.closest('[hidden], [inert]') && control.getClientRects().length > 0,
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
            '#main-content, header:has(+ #main-content) nav, header:has(+ #main-content) .brand, [data-mobile-navigation], #main-content ~ footer',
          ),
        )
      : []
    const previous = backgrounds.map((background) => background.inert)
    const overflow = document.documentElement.style.overflow
    backgrounds.forEach((background) => {
      background.inert = true
    })
    if (modal) document.documentElement.style.overflow = 'hidden'
    if (
      !node.contains(document.activeElement) &&
      !jio.toolbarHost?.contains(document.activeElement) &&
      !document.activeElement?.hasAttribute('data-jio-launcher')
    )
      headingRef.current?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', escape)
      backgrounds.forEach((background, index) => {
        background.inert = previous[index] ?? false
      })
      if (modal) document.documentElement.style.overflow = overflow
    }
  }, [open, modal, location.key, jio.toolbarHost])

  useEffect(() => {
    if (open) headingRef.current?.focus({ preventScroll: true })
  }, [open, panelView, taskId, jio.titleHost])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    let pending = 0
    const resolveHeader = () =>
      jio.titleHost?.closest('header') ??
      jio.toolbarHost?.closest('header') ??
      document.querySelector('header:has(+ #main-content)')
    const place = () => {
      pending = 0
      const header = resolveHeader()
      if (header) {
        node.style.setProperty(
          '--jio-top',
          Math.max(0, header.getBoundingClientRect().bottom) + 'px',
        )
      } else if (document.getElementById('main-content')) {
        node.style.setProperty('--jio-top', '0px')
      } else {
        node.style.removeProperty('--jio-top')
      }
    }
    const schedule = () => {
      pending ||= requestAnimationFrame(place)
    }
    const header = resolveHeader()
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
  }, [open, location.key, jio.titleHost, jio.toolbarHost])

  const actions = (
    <>
      <div className={styles.panelActions}>
        <Tooltip content={t(($) => $.newTask)} side="bottom">
          <Button
            className={`${styles.panelButton} ${styles.newChatButton}`}
            variant="ghost"
            width="compact"
            motion="fade"
            aria-label={t(($) => $.newTask)}
            onClick={() => {
              setPanelView('chat')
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
        <Tooltip content={t(($) => $.chatHistory)} side="bottom">
          <Button
            className={`${styles.panelButton} ${styles.historyButton}`}
            variant="ghost"
            width="compact"
            motion="fade"
            aria-label={t(($) => $.chatHistory)}
            aria-pressed={historyOpen}
            onClick={() => {
              if (!historyOpen) setHistoryVisit((visit) => visit + 1)
              setPanelView(historyOpen ? 'chat' : 'history')
            }}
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
        <Tooltip content={t(($) => $.settingsTitle)} side="bottom">
          <Button
            className={`${styles.panelButton} ${styles.settingsButton}`}
            variant="ghost"
            width="compact"
            motion="fade"
            aria-label={t(($) => $.settingsTitle)}
            aria-pressed={settingsOpen}
            onClick={() => {
              if (!settingsOpen) setSettingsVisit((visit) => visit + 1)
              setPanelView(settingsOpen ? 'chat' : 'settings')
            }}
          >
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path
                className={styles.settingsGear}
                d="M13.61 7.95 L14.12 4.76 A11.4 11.4 0 0 1 17.88 4.76 L18.39 7.95 A8.4 8.4 0 0 1 21.78 9.91 L24.80 8.75 A11.4 11.4 0 0 1 26.68 12.01 L24.17 14.04 A8.4 8.4 0 0 1 24.17 17.96 L26.68 19.99 A11.4 11.4 0 0 1 24.80 23.25 L21.78 22.09 A8.4 8.4 0 0 1 18.39 24.05 L17.88 27.24 A11.4 11.4 0 0 1 14.12 27.24 L13.61 24.05 A8.4 8.4 0 0 1 10.22 22.09 L7.20 23.25 A11.4 11.4 0 0 1 5.32 19.99 L7.83 17.96 A8.4 8.4 0 0 1 7.83 14.04 L5.32 12.01 A11.4 11.4 0 0 1 7.20 8.75 L10.22 9.91 A8.4 8.4 0 0 1 13.61 7.95 Z"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                className={`${styles.panelIconAccent} ${styles.settingsCore}`}
                cx="16"
                cy="16"
                r="3.4"
                stroke="currentColor"
                strokeWidth="3"
              />
            </svg>
          </Button>
        </Tooltip>
        <Tooltip content={expanded ? t(($) => $.collapse) : t(($) => $.expand)} side="bottom">
          <Button
            className={`${styles.panelButton} ${styles.expandButton}`}
            variant="ghost"
            width="compact"
            motion="fade"
            aria-label={expanded ? t(($) => $.collapse) : t(($) => $.expand)}
            aria-pressed={expanded}
            data-expanded={expanded || undefined}
            onClick={() => jio.setDisplayMode(expanded ? 'docked' : 'expanded')}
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
              <path
                className={`${styles.panelIconAccent} ${styles.expandTopRight}`}
                d="M20 6h6v6"
              />
              <path className={styles.expandBottomRight} d="M26 20v6h-6" />
              <path
                className={`${styles.panelIconAccent} ${styles.expandBottomLeft}`}
                d="M12 26H6v-6"
              />
            </svg>
          </Button>
        </Tooltip>
      </div>
    </>
  )
  return (
    <>
      {jio.toolbarHost && createPortal(actions, jio.toolbarHost)}
      {jio.titleHost &&
        createPortal(
          <h2
            ref={headingRef}
            tabIndex={-1}
            id="jio-panel-title"
            className={styles.panelTitle}
            aria-busy={titleShimmer || undefined}
            aria-label={titleShimmer ? t(($) => $.titleGenerating) : heading}
            title={titleShimmer ? undefined : heading}
          >
            {titleShimmer ? (
              <span className={styles.titleSkeleton}>
                <Skeleton />
              </span>
            ) : (
              <span className={styles.titleText}>{heading}</span>
            )}
          </h2>,
          jio.titleHost,
        )}
      {createPortal(
        <dialog
          ref={dialog}
          id="jio-panel"
          inert={!open}
          className={styles.panel}
          data-closing={!open || undefined}
          data-expanded={expanded || undefined}
          aria-labelledby={jio.titleHost ? 'jio-panel-title' : undefined}
          aria-label={jio.titleHost ? undefined : heading}
          onCancel={(event) => {
            event.preventDefault()
            dismiss()
          }}
        >
          <div ref={body} className={styles.body}>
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
                    setPanelView('chat')
                  }}
                  onDeleted={(id) => {
                    if (id === taskId) {
                      jio.newTask({})
                      setPanelView('chat')
                    }
                  }}
                />
              )}
            </div>
            <div
              className={styles.settingsHost}
              data-visible={settingsOpen}
              inert={!settingsOpen}
              aria-hidden={!settingsOpen}
            >
              {settingsVisit > 0 && <JioSettingsView key={settingsVisit} active={open && settingsOpen} />}
            </div>
            <div
              className={styles.chatHost}
              data-visible={chatOpen}
              inert={!chatOpen}
              aria-hidden={!chatOpen}
            >
              {taskId ? (
                <JioChat
                  key={taskId}
                  id={taskId}
                  active={open && chatOpen}
                  onTitle={showTitle}
                />
              ) : (
                <JioStart
                  key={JSON.stringify(jio.context) + ':' + (jio.prompt?.request ?? '')}
                  onCreated={jio.select}
                  context={jio.context}
                  initialMessage={jio.prompt?.message}
                  autoSend={!!jio.prompt}
                  compact
                  active={open && chatOpen}
                />
              )}
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
