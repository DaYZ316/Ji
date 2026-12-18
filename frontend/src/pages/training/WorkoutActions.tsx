import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Button } from '@/shared/ui/Button'
import { MoreIcon } from '@/shared/ui/MoreIcon'
import type { Command } from './api'
import styles from './WorkoutActions.module.css'

type CommandPayload = Omit<Command, 'version' | 'operationId' | 'occurredAt'>

export type WorkoutAction = {
  label: string
  disabled?: boolean
  danger?: boolean
  accent?: boolean
  icon?: ReactNode
  badge?: string
  dividerAfter?: boolean
} & (
  | {
      command: CommandPayload
      customKey?: never
    }
  | {
      customKey: string
      command?: never
    }
)

/** 训练动作与逐组行的低频操作，不参与完成组的表单提交。 */
export function WorkoutActions({
  label,
  disabled,
  actions,
  onSelect,
  onCustomAction,
}: {
  label: string
  disabled: boolean
  actions: WorkoutAction[]
  onSelect: (command: CommandPayload) => void
  onCustomAction?: (key: string, anchorEl: HTMLElement | null) => void
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const openAtPress = useRef(false)
  const [open, setOpen] = useState(false)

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

  function items() {
    return Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
    )
  }

  function close() {
    menu.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  function show() {
    const panel = menu.current
    const button = trigger.current
    if (!panel || !button) return
    const rect = button.getBoundingClientRect()
    panel.style.setProperty('--workout-menu-top', `${rect.bottom + 8}px`)
    panel.style.setProperty('--workout-menu-left', `${rect.left}px`)
    panel.dataset.side = 'bottom'
    panel.showPopover()
    const width = panel.offsetWidth
    const height = panel.offsetHeight
    panel.style.setProperty(
      '--workout-menu-left',
      `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`,
    )
    if (rect.bottom + 8 + height > window.innerHeight - 8) {
      panel.style.setProperty('--workout-menu-top', `${Math.max(8, rect.top - height - 8)}px`)
      panel.dataset.side = 'top'
    }
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'Tab') {
      close()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const available = items()
    if (!available.length) return
    const index = available.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? available.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + available.length) % available.length
    available[next]?.focus()
  }

  return (
    <>
      <Button
        ref={trigger}
        className={styles.trigger}
        shape="circle"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="menu"
        aria-controls={id}
        aria-expanded={open}
        onPointerDown={() => {
          openAtPress.current = menu.current?.matches(':popover-open') ?? false
        }}
        onPointerCancel={() => {
          openAtPress.current = false
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            openAtPress.current = false
            return
          }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          show()
        }}
        onClick={() => {
          const wasOpen = openAtPress.current
          openAtPress.current = false
          if (wasOpen || menu.current?.matches(':popover-open')) close()
          else show()
        }}
      >
        <MoreIcon />
      </Button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={styles.menu}
        onToggle={(event) => {
          const next = event.currentTarget.matches(':popover-open')
          setOpen(next)
          if (next) items()[0]?.focus({ preventScroll: true })
          else if (event.currentTarget.contains(document.activeElement))
            trigger.current?.focus({ preventScroll: true })
        }}
        onKeyDown={navigate}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) menu.current?.hidePopover()
        }}
      >
        {actions.map((action, index) => (
          <Fragment key={action.customKey ?? action.label}>
            <button
              type="button"
              role="menuitem"
              className={styles.item}
              data-danger={action.danger || undefined}
              data-accent={action.accent || undefined}
              disabled={disabled || action.disabled}
              onClick={() => {
                close()
                if (action.customKey) onCustomAction?.(action.customKey, trigger.current)
                else if (action.command) onSelect(action.command)
              }}
            >
              {action.icon && (
                <span className={styles.itemIcon} aria-hidden="true">
                  {action.icon}
                </span>
              )}
              <span className={styles.itemLabel}>{action.label}</span>
              {action.badge && <span className={styles.itemBadge}>{action.badge}</span>}
            </button>
            {action.dividerAfter && index < actions.length - 1 && (
              <div className={styles.divider} role="separator" />
            )}
          </Fragment>
        ))}
      </div>
    </>
  )
}
