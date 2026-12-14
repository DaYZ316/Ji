import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { MoreIcon } from '@/shared/ui/MoreIcon'
import type { PlanSummary } from './api'
import styles from './TrainingPage.module.css'

export function PlanActions({
  plan,
  busy,
  pending,
  atCapacity,
  onQuickLog,
  onAiEdit,
  onCopy,
  onDelete,
}: {
  plan: PlanSummary
  busy: boolean
  pending?: 'start' | 'copy' | 'delete'
  atCapacity: boolean
  onQuickLog?: () => void
  onAiEdit?: (anchorEl: HTMLElement | null) => void
  onCopy: () => Promise<void>
  onDelete: () => void
}) {
  const { t } = useTranslation('training')
  const { t: jioText } = useTranslation('jio')
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const openAtPress = useRef(false)
  const [open, setOpen] = useState(false)
  const [editExpanded, setEditExpanded] = useState(false)
  const id = 'plan-actions-' + plan.id

  useEffect(() => {
    const panel = menu.current
    if (!panel) return
    const onToggle = (event: Event) => {
      const next = (event as ToggleEvent).newState === 'open'
      setOpen(next)
      if (next) {
        ;[
          ...panel.querySelectorAll<HTMLElement>(
            '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])',
          ),
        ]
          .find((item) => !item.closest('[inert]'))
          ?.focus()
      } else {
        setEditExpanded(false)
        if (panel.contains(document.activeElement)) trigger.current?.focus()
      }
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

  function toggle() {
    const panel = menu.current
    const button = trigger.current
    const wasOpen = openAtPress.current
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
    ].filter((item) => !item.closest('[inert]'))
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
        shape="circle"
        className={styles.moreButton}
        aria-label={t(($) => $.planMoreActions, { name: plan.name })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-disabled={busy || undefined}
        onPointerDown={() => {
          openAtPress.current = menu.current?.matches(':popover-open') ?? false
        }}
        onPointerCancel={() => {
          openAtPress.current = false
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') openAtPress.current = false
        }}
        onClick={() => {
          if (!busy || open) toggle()
        }}
      >
        <MoreIcon />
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
        {onQuickLog && (
          <Button
            type="button"
            width="full"
            motion="fade"
            role="menuitem"
            className={styles.menuItem}
            disabled={busy || plan.exerciseCount === 0}
            aria-describedby={plan.exerciseCount === 0 ? 'empty-plan-' + plan.id : undefined}
            onClick={() => {
              menu.current?.hidePopover()
              trigger.current?.focus()
              onQuickLog()
            }}
          >
            {t(($) => $.quickLog.action)}
          </Button>
        )}
        {onAiEdit ? (
          <>
            <Button
              type="button"
              width="full"
              motion="fade"
              role="menuitem"
              aria-expanded={editExpanded}
              className={styles.menuItem}
              disabled={busy}
              onClick={() => setEditExpanded((prev) => !prev)}
            >
              {t(($) => $.edit)}
            </Button>
            <div
              className={styles.editSplitRow}
              data-open={editExpanded || undefined}
              aria-hidden={!editExpanded}
              inert={!editExpanded}
            >
              <div className={styles.editSplitInner}>
                <Button
                  type="button"
                  variant="brand-outline"
                  size="sm"
                  width="compact"
                  motion="expand"
                  role="menuitem"
                  className={styles.editSplitBtn}
                  disabled={busy}
                  onClick={() => {
                    menu.current?.hidePopover()
                    trigger.current?.focus()
                    onAiEdit(trigger.current)
                  }}
                >
                  {jioText(($) => $.aiEdit.splitAi)}
                </Button>
                <ButtonLink
                  variant="secondary"
                  size="sm"
                  width="compact"
                  motion="expand"
                  role="menuitem"
                  className={styles.editSplitBtn}
                  aria-disabled={busy || undefined}
                  to={'/training/plans/' + plan.id}
                  onClick={(event) => {
                    if (busy) event.preventDefault()
                    else menu.current?.hidePopover()
                  }}
                >
                  {jioText(($) => $.aiEdit.splitManual)}
                </ButtonLink>
              </div>
            </div>
          </>
        ) : (
          <ButtonLink
            width="full"
            motion="fade"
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
          </ButtonLink>
        )}
        <LoadingButton
          type="button"
          width="full"
          motion="fade"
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
          width="full"
          motion="fade"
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
