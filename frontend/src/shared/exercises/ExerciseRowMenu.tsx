import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { MoreIcon } from '@/shared/ui/MoreIcon'
import { type ExerciseSummary, setFavorite } from './api'
import { useExerciseMutation } from './useExerciseResource'
import styles from './ExerciseLibrary.module.css'

const mobileQuery = '(max-width: 767px)'
const longPressDelay = 450
const longPressSlop = 10

// The menu lives in the top layer so the scrolling result list never clips it near the bottom.
export function ExerciseRowMenu({
  item,
  returnTo,
  className,
  longPressTarget,
}: {
  item: ExerciseSummary
  returnTo: string
  className?: string
  longPressTarget?: { readonly current: HTMLElement | null }
}) {
  const { t } = useTranslation('exercises')
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  // Light dismiss hides the popover on pointerup, before the trigger's click; remember it was open.
  const openAtPress = useRef(false)
  const skipFocus = useRef(false)
  const [open, setOpen] = useState(false)
  const { busy, run } = useExerciseMutation()
  const id = 'exercise-menu-' + item.id

  useEffect(() => {
    const panel = menu.current
    if (!panel) return
    const onToggle = (event: Event) => {
      const next = (event as ToggleEvent).newState === 'open'
      setOpen(next)
      if (next) {
        if (skipFocus.current) skipFocus.current = false
        else
          panel.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus()
      } else if (panel.contains(document.activeElement)) button.current?.focus()
    }
    panel.addEventListener('toggle', onToggle)
    return () => panel.removeEventListener('toggle', onToggle)
  }, [])

  useEffect(() => {
    if (!open) return
    const close = () => menu.current?.hidePopover()
    window.addEventListener('scroll', close, { capture: true, passive: true })
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, { capture: true })
      window.removeEventListener('resize', close)
    }
  }, [open])

  const showAt = useCallback((anchor: { right: number; top: number; bottom: number }) => {
    const panel = menu.current
    if (!panel) return
    panel.style.setProperty('--menu-right', `${Math.max(8, window.innerWidth - anchor.right)}px`)
    panel.style.setProperty('--menu-top', `${anchor.bottom + 6}px`)
    panel.dataset.side = 'bottom'
    panel.showPopover()
    const width = panel.offsetWidth
    const height = panel.getBoundingClientRect().height
    panel.style.setProperty(
      '--menu-right',
      `${Math.max(8, Math.min(window.innerWidth - anchor.right, window.innerWidth - width - 8))}px`,
    )
    if (anchor.bottom + 6 + height > window.innerHeight - 8 && anchor.top - 6 - height > 8) {
      panel.style.setProperty('--menu-top', `${anchor.top - 6 - height}px`)
      panel.dataset.side = 'top'
    }
  }, [])

  function toggle() {
    const panel = menu.current
    const trigger = button.current
    const wasOpen = openAtPress.current
    openAtPress.current = false
    if (!panel || !trigger) return
    if (wasOpen || panel.matches(':popover-open')) {
      if (panel.matches(':popover-open')) panel.hidePopover()
      return
    }
    skipFocus.current = false
    showAt(trigger.getBoundingClientRect())
  }

  // 移动端卡片不再显示三点按钮：在卡片上长按，弹出同一个菜单。
  useEffect(() => {
    const target = longPressTarget?.current
    if (!target) return
    const mobile = window.matchMedia(mobileQuery)
    let timer: number | undefined
    let startX = 0
    let startY = 0
    let suppressClick = false

    const cancel = () => {
      if (timer === undefined) return
      window.clearTimeout(timer)
      timer = undefined
    }

    const openAt = (x: number, y: number) => {
      const panel = menu.current
      skipFocus.current = !panel?.matches(':popover-open')
      showAt({ right: x, top: y, bottom: y })
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!mobile.matches || event.button !== 0) return
      // 菜单本身也在卡片内，点菜单项不能再触发长按计时。
      if (menu.current?.contains(event.target as Node)) return
      suppressClick = false
      cancel()
      startX = event.clientX
      startY = event.clientY
      timer = window.setTimeout(() => {
        timer = undefined
        suppressClick = true
        openAt(startX, startY)
      }, longPressDelay)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (timer === undefined) return
      if (Math.hypot(event.clientX - startX, event.clientY - startY) > longPressSlop) cancel()
    }

    const onPointerEnd = () => cancel()

    const onClick = (event: Event) => {
      const suppressed = suppressClick
      suppressClick = false
      if (!suppressed || menu.current?.contains(event.target as Node)) return
      event.preventDefault()
      event.stopPropagation()
    }

    const onContextMenu = (event: Event) => {
      if (mobile.matches) event.preventDefault()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!mobile.matches) return
      if (menu.current?.contains(event.target as Node)) return
      if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
      event.preventDefault()
      const rect = target.getBoundingClientRect()
      openAt(rect.right, rect.top + rect.height / 2)
    }

    target.addEventListener('pointerdown', onPointerDown)
    target.addEventListener('pointermove', onPointerMove)
    target.addEventListener('pointerup', onPointerEnd)
    target.addEventListener('pointercancel', onPointerEnd)
    target.addEventListener('pointerleave', onPointerEnd)
    target.addEventListener('click', onClick, true)
    target.addEventListener('contextmenu', onContextMenu)
    target.addEventListener('keydown', onKeyDown)
    return () => {
      cancel()
      target.removeEventListener('pointerdown', onPointerDown)
      target.removeEventListener('pointermove', onPointerMove)
      target.removeEventListener('pointerup', onPointerEnd)
      target.removeEventListener('pointercancel', onPointerEnd)
      target.removeEventListener('pointerleave', onPointerEnd)
      target.removeEventListener('click', onClick, true)
      target.removeEventListener('contextmenu', onContextMenu)
      target.removeEventListener('keydown', onKeyDown)
    }
  }, [longPressTarget, showAt])

  function navigate(event: ReactKeyboardEvent<HTMLDivElement>) {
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
        aria-label={t(($) => $.moreActions, { name: item.name })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onPointerDown={() => {
          openAtPress.current = menu.current?.matches(':popover-open') ?? false
        }}
        onPointerCancel={() => {
          openAtPress.current = false
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') openAtPress.current = false
        }}
        onClick={toggle}
      >
        <MoreIcon />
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
            <path d="M7 3.5h10v17l-5-3.8-5 3.8z" />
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
            <rect x="8" y="8" width="12" height="12" rx="2.5" />
            <path d="M16 4.5H6.5a2 2 0 0 0-2 2V16" />
          </svg>
          {t(($) => $.copy)}
        </Link>
      </div>
    </>
  )
}
