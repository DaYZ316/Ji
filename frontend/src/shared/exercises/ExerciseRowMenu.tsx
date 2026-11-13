import {type KeyboardEvent, type MouseEvent, useEffect, useRef, useState} from 'react'
import {Link} from 'react-router'
import {useTranslation} from 'react-i18next'
import {type ExerciseSummary, setFavorite} from './api'
import {useExerciseMutation} from './useExerciseResource'
import styles from './ExerciseLibrary.module.css'

// The menu lives in the top layer so the scrolling result list never clips it near the bottom.
export function ExerciseRowMenu({
                                  item,
                                  returnTo,
                                  className,
                                }: {
  item: ExerciseSummary
  returnTo: string
  className?: string
}) {
  const {t} = useTranslation('exercises')
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  // Light dismiss hides the popover on pointerup, before the trigger's click; remember it was open.
  const openAtPress = useRef(false)
  const [open, setOpen] = useState(false)
  const {busy, run} = useExerciseMutation()
  const id = 'exercise-menu-' + item.id

  useEffect(() => {
    const panel = menu.current
    if (!panel) return
    const onToggle = (event: Event) => {
      const next = (event as ToggleEvent).newState === 'open'
      setOpen(next)
      if (next)
        panel.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus()
      else if (panel.contains(document.activeElement)) button.current?.focus()
    }
    panel.addEventListener('toggle', onToggle)
    return () => panel.removeEventListener('toggle', onToggle)
  }, [])

  useEffect(() => {
    if (!open) return
    const close = () => menu.current?.hidePopover()
    window.addEventListener('scroll', close, {capture: true, passive: true})
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, {capture: true})
      window.removeEventListener('resize', close)
    }
  }, [open])

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const panel = menu.current
    const trigger = button.current
    const wasOpen = event.detail > 0 && openAtPress.current
    openAtPress.current = false
    if (!panel || !trigger) return
    if (wasOpen || panel.matches(':popover-open')) {
      if (panel.matches(':popover-open')) panel.hidePopover()
      return
    }
    const rect = trigger.getBoundingClientRect()
    panel.style.setProperty('--menu-right', `${window.innerWidth - rect.right}px`)
    panel.style.setProperty('--menu-top', `${rect.bottom + 6}px`)
    panel.dataset.side = 'bottom'
    panel.showPopover()
    const height = panel.getBoundingClientRect().height
    if (rect.bottom + 6 + height > window.innerHeight - 8 && rect.top - 6 - height > 8) {
      panel.style.setProperty('--menu-top', `${rect.top - 6 - height}px`)
      panel.dataset.side = 'top'
    }
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  }

  const favoriteDisabled = busy || item.status !== 'ACTIVE'
  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.rowMenuButton + (className ? ' ' + className : '')}
        aria-label={t(($) => $.moreActions, {name: item.name})}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onPointerDown={() => {
          openAtPress.current = menu.current?.matches(':popover-open') ?? false
        }}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5.5" cy="12" r="1.6"/>
          <circle cx="12" cy="12" r="1.6"/>
          <circle cx="18.5" cy="12" r="1.6"/>
        </svg>
      </button>
      <div
        ref={menu}
        id={id}
        className={styles.rowMenu}
        popover="auto"
        role="menu"
        aria-label={item.name}
        onKeyDown={navigate}
      >
        <button
          type="button"
          role="menuitem"
          className={styles.rowMenuItem}
          aria-disabled={favoriteDisabled || undefined}
          aria-busy={busy || undefined}
          onClick={() => {
            if (favoriteDisabled) return
            void run(
              (signal) => setFavorite(item.id, !item.favorite, signal),
              () => menu.current?.hidePopover(),
            )
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill={item.favorite ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 3.5h10v17l-5-3.8-5 3.8z"/>
          </svg>
          {item.favorite ? t(($) => $.unfavorite) : t(($) => $.favorite)}
        </button>
        <Link
          role="menuitem"
          className={styles.rowMenuItem}
          to={
            '/exercises/new?copy=' +
            encodeURIComponent(item.id) +
            '&returnTo=' +
            encodeURIComponent(returnTo)
          }
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="8" y="8" width="12" height="12" rx="2.5"/>
            <path d="M16 4.5H6.5a2 2 0 0 0-2 2V16"/>
          </svg>
          {t(($) => $.copy)}
        </Link>
      </div>
    </>
  )
}
