import { type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import type { PlanSummary } from './api'
import styles from './TrainingPage.module.css'

export function PlanActions({
  plan,
  busy,
  pending,
  atCapacity,
  onCopy,
  onDelete,
}: {
  plan: PlanSummary
  busy: boolean
  pending?: 'start' | 'copy' | 'delete'
  atCapacity: boolean
  onCopy: () => Promise<void>
  onDelete: () => void
}) {
  const { t } = useTranslation('training')
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const openAtPress = useRef(false)
  const [open, setOpen] = useState(false)
  const id = 'plan-actions-' + plan.id

  useEffect(() => {
    const panel = menu.current
    if (!panel) return
    const onToggle = (event: Event) => {
      const next = (event as ToggleEvent).newState === 'open'
      setOpen(next)
      if (next)
        panel
          .querySelector<HTMLElement>(
            '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])',
          )
          ?.focus()
      else if (panel.contains(document.activeElement)) trigger.current?.focus()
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

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const panel = menu.current
    const button = trigger.current
    const wasOpen = event.detail > 0 && openAtPress.current
    openAtPress.current = false
    if (!panel || !button) return
    if (wasOpen || panel.matches(':popover-open')) {
      if (panel.matches(':popover-open')) panel.hidePopover()
      return
    }
    const rect = button.getBoundingClientRect()
    panel.style.setProperty('--plan-menu-top', `${rect.bottom + 8}px`)
    panel.style.setProperty('--plan-menu-right', `${Math.max(8, window.innerWidth - rect.right)}px`)
    panel.dataset.side = 'bottom'
    panel.showPopover()
    panel.style.setProperty(
      '--plan-menu-right',
      `${Math.min(Math.max(8, window.innerWidth - rect.right), Math.max(8, window.innerWidth - panel.offsetWidth - 8))}px`,
    )
    const height = panel.offsetHeight
    if (rect.bottom + 8 + height > window.innerHeight - 8) {
      panel.style.setProperty('--plan-menu-top', `${Math.max(8, rect.top - 8 - height)}px`)
      panel.dataset.side = 'top'
    }
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Tab') {
      menu.current?.hidePopover()
      trigger.current?.focus()
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      menu.current?.hidePopover()
      trigger.current?.focus()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])',
      ),
    ]
    if (!items.length) return
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  }

  async function act(action: () => Promise<void>) {
    // Request errors are handled by the shared training mutation before it settles.
    await action()
    if (menu.current?.matches(':popover-open')) {
      menu.current.hidePopover()
      trigger.current?.focus()
    }
  }

  return (
    <>
      <Button
        ref={trigger}
        className={styles.moreButton}
        aria-label={t(($) => $.planMoreActions, { name: plan.name })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-disabled={busy || undefined}
        onPointerDown={() => {
          openAtPress.current = menu.current?.matches(':popover-open') ?? false
        }}
        onClick={(event) => {
          if (!busy || open) toggle(event)
        }}
      >
        <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <circle className={styles.firstMenuDot} cx="7" cy="16" r="2.5" />
          <circle
            className={styles.planIconAccent}
            cx="16"
            cy="16"
            r="2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
          />
          <circle className={styles.lastMenuDot} cx="25" cy="16" r="2.5" />
        </svg>
      </Button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={t(($) => $.planMoreActions, { name: plan.name })}
        className={styles.menu}
        onKeyDown={navigate}
        onBlur={(event) => {
          if (!busy && !event.currentTarget.contains(event.relatedTarget))
            menu.current?.hidePopover()
        }}
      >
        <Link
          role="menuitem"
          className={styles.menuItem}
          aria-disabled={busy || undefined}
          to={'/training/plans/' + plan.id}
          onClick={(event) => {
            if (busy) event.preventDefault()
            else menu.current?.hidePopover()
          }}
        >
          {t(($) => $.edit)}
        </Link>
        <LoadingButton
          type="button"
          role="menuitem"
          className={styles.menuItem}
          busy={pending === 'copy'}
          busyLabel={t(($) => $.copyingPlan)}
          disabled={busy || atCapacity}
          aria-describedby={atCapacity ? 'plan-capacity-reason' : undefined}
          onClick={() => {
            void act(onCopy)
          }}
        >
          {t(($) => $.copy)}
        </LoadingButton>
        <LoadingButton
          type="button"
          role="menuitem"
          className={`${styles.menuItem} ${styles.deleteItem}`}
          busy={pending === 'delete'}
          busyLabel={t(($) => $.deletingPlan)}
          disabled={busy}
          onClick={() => {
            menu.current?.hidePopover()
            trigger.current?.focus()
            onDelete()
          }}
        >
          {t(($) => $.delete)}
        </LoadingButton>
      </div>
    </>
  )
}
