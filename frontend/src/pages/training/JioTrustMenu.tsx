import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import type { AgentTrust } from '@/shared/jio/AgentTrustSelect'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import styles from './JioTrustMenu.module.css'

const modes = ['READ_ONLY', 'CONFIRM', 'TRUSTED'] as const

/** Conversation-only permission menu; account settings keep their existing picker. */
export function JioTrustMenu({
  value,
  disabled,
  onChange,
}: {
  value: AgentTrust
  disabled: boolean
  onChange: (value: AgentTrust) => void | Promise<boolean>
}) {
  const { t } = useTranslation('jio')
  const { t: common } = useTranslation('common')
  const id = useId()
  const confirmTitleId = useId()
  const confirmDescriptionId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [confirmingTrust, setConfirmingTrust] = useState(false)
  const openAtPress = useRef(false)
  const [open, setOpen] = useState(false)
  // The clicked mode lights up at once, but the trigger keeps the old value and
  // the panel stays open until the owner confirms the change.
  const [pending, setPending] = useState<AgentTrust>()
  const pendingRef = useRef(false)
  const choosing = useRef(false)
  const valueRef = useRef(value)
  useEffect(() => {
    valueRef.current = value
  }, [value])
  useEffect(() => {
    const node = dialog.current
    if (!confirmingTrust || !node) return
    const button = trigger.current
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      button?.focus({ preventScroll: true })
    }
  }, [confirmingTrust])
  const shown = pending ?? value
  const locked = disabled && !pending
  const position = useCallback(() => {
    const button = trigger.current
    const menu = panel.current
    if (!button || !menu || !menu.matches(':popover-open')) return
    const rect = button.getBoundingClientRect()
    if (!rect.width || !rect.height) {
      menu.hidePopover()
      return
    }
    const width = Math.min(304, window.innerWidth - 24)
    const above = rect.top - 20
    const below = window.innerHeight - rect.bottom - 20
    const top = above >= Math.min(260, below)
    menu.dataset.side = top ? 'top' : 'bottom'
    menu.style.setProperty('--trust-width', width + 'px')
    menu.style.setProperty('--trust-height', Math.max(0, top ? above : below) + 'px')
    menu.style.setProperty(
      '--trust-left',
      Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) + 'px',
    )
    const height = menu.getBoundingClientRect().height
    menu.style.setProperty(
      '--trust-top',
      Math.max(12, top ? rect.top - height - 8 : rect.bottom + 8) + 'px',
    )
    const menuRect = menu.getBoundingClientRect()
    menu.style.setProperty(
      '--trust-origin-x',
      Math.max(0, Math.min(rect.left + rect.width / 2 - menuRect.left, menuRect.width)) + 'px',
    )
    menu.style.setProperty('--trust-origin-y', (top ? menuRect.height : 0) + 'px')
  }, [])

  useEffect(() => {
    if (!open) return
    position()
    const observer = new ResizeObserver(position)
    if (trigger.current) observer.observe(trigger.current)
    if (panel.current) observer.observe(panel.current)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open, position])

  useEffect(() => {
    // A pending change keeps the menu up while its own request locks the owner.
    if (disabled && !pendingRef.current && panel.current?.matches(':popover-open'))
      panel.current.hidePopover()
  }, [disabled])

  function close(retract = false) {
    const menu = panel.current
    if (menu && retract) menu.dataset.retract = ''
    menu?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  async function choose(mode: AgentTrust) {
    if (choosing.current || disabled) return false
    if (mode === value) {
      close(true)
      return true
    }
    choosing.current = true
    pendingRef.current = true
    setPending(mode)
    let accepted = true
    try {
      const result = onChange(mode)
      if (isPromise(result)) accepted = (await result) !== false
    } catch {
      accepted = false
    }
    if (!accepted) {
      choosing.current = false
      pendingRef.current = false
      setPending(undefined)
      return false
    }
    // The trigger takes its new value from the owner; let that paint before the
    // base takes part in the close.
    await settleValue(() => valueRef.current, mode)
    choosing.current = false
    pendingRef.current = false
    setPending(undefined)
    if (panel.current?.matches(':popover-open')) close(true)
    return true
  }

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const menu = panel.current
    const wasOpen = event.detail > 0 && openAtPress.current
    openAtPress.current = false
    if (!menu || disabled || choosing.current) return
    if (wasOpen || menu.matches(':popover-open')) {
      if (menu.matches(':popover-open')) menu.hidePopover()
      return
    }
    menu.showPopover()
    position()
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    if (event.key === 'Tab') {
      close()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'),
    ]
    const index = items.findIndex((item) => item === document.activeElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  }

  return (
    <>
      <Button
        ref={trigger}
        className={styles.trigger}
        variant="ghost"
        width="compact"
        aria-label={
          t(($) => $.trust) +
          (getLocale() === 'zh-CN' ? '：' : ': ') +
          t(($) => $.trustLevels[value])
        }
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        disabled={locked}
        onPointerDown={() => {
          openAtPress.current = panel.current?.matches(':popover-open') ?? false
        }}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          if (disabled || choosing.current) return
          event.preventDefault()
          if (!panel.current?.matches(':popover-open')) {
            panel.current?.showPopover()
            position()
          } else panel.current.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
        }}
      >
        <span className={styles.triggerValue} aria-hidden="true">
          {modes.map((mode) => (
            <span key={mode} className={styles.triggerMode} data-active={mode === value}>
              <TrustIcon mode={mode} />
              <span>{t(($) => $.trustLevels[mode])}</span>
              <svg
                className={styles.chevron}
                viewBox="6 6 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m8 10 4 4 4-4" />
              </svg>
            </span>
          ))}
        </span>
      </Button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="menu"
        className={styles.menu}
        aria-label={t(($) => $.trust)}
        aria-hidden={!open}
        inert={!open}
        onBeforeToggle={(event) => {
          if (event.newState === 'open' && panel.current) delete panel.current.dataset.retract
          setOpen(event.newState === 'open')
        }}
        onToggle={(event) => {
          if (event.newState === 'open') {
            const menu = panel.current
            const selected = menu?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
            selected?.focus({ preventScroll: true })
            if (menu && selected)
              menu.scrollTop = Math.max(
                0,
                selected.offsetTop + selected.offsetHeight - menu.clientHeight,
              )
          } else if (panel.current?.contains(document.activeElement))
            trigger.current?.focus({ preventScroll: true })
        }}
        onKeyDown={navigate}
      >
        <p className={styles.heading}>{t(($) => $.trust)}</p>
        {modes.map((mode) => (
          <button
            key={mode}
            type="button"
            role="menuitemradio"
            tabIndex={-1}
            aria-checked={shown === mode}
            disabled={locked}
            className={styles.option}
            onPointerDown={setOptionOrigin}
            onFocus={resetOptionOrigin}
            onClick={() => {
              if (mode === 'TRUSTED' && value !== mode) {
                close()
                setConfirmingTrust(true)
              } else void choose(mode)
            }}
          >
            <TrustIcon mode={mode} />
            <span className={styles.copy}>
              <span className={styles.name}>{t(($) => $.trustLevels[mode])}</span>
              <span className={styles.description}>{t(($) => $.trustDescriptions[mode])}</span>
            </span>
            <span className={styles.selection} aria-hidden="true">
              {shown === mode && <JioActionIcon name="check" />}
            </span>
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        className={styles.confirmDialog}
        aria-labelledby={confirmTitleId}
        aria-describedby={confirmDescriptionId}
        onCancel={(event) => {
          event.preventDefault()
          if (!choosing.current) setConfirmingTrust(false)
        }}
      >
        <h2 id={confirmTitleId}>{t(($) => $.trustConfirmTitle)}</h2>
        <p id={confirmDescriptionId}>{t(($) => $.trustConfirmDescription)}</p>
        <div className={styles.confirmActions}>
          <Button
            variant="secondary"
            motion="rise"
            disabled={!!pending}
            autoFocus
            onClick={() => setConfirmingTrust(false)}
          >
            {common(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            type="button"
            busy={!!pending}
            disabled={disabled && !pending}
            busyLabel={t(($) => $.trustSwitching)}
            onClick={() => {
              void choose('TRUSTED').then((accepted) => {
                if (accepted) setConfirmingTrust(false)
              })
            }}
          >
            {t(($) => $.trustConfirmAction)}
          </LoadingButton>
        </div>
      </dialog>
    </>
  )
}

function isPromise<T>(value: Promise<T> | void): value is Promise<T> {
  return typeof value === 'object' && value !== null
}

/** Waits for the owner to hand the trigger its new value, then for one more paint. */
async function settleValue(current: () => AgentTrust, mode: AgentTrust) {
  const deadline = performance.now() + 800
  while (current() !== mode && performance.now() < deadline) await nextPaint()
  await nextPaint()
}

function nextPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

function setOptionOrigin(event: PointerEvent<HTMLButtonElement>) {
  const button = event.currentTarget
  const rect = button.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  button.style.setProperty(
    '--trust-click-x',
    `${((event.clientX - rect.left) / rect.width) * 100}%`,
  )
  button.style.setProperty(
    '--trust-click-y',
    `${((event.clientY - rect.top) / rect.height) * 100}%`,
  )
}

function resetOptionOrigin(event: FocusEvent<HTMLButtonElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--trust-click-x', '50%')
  event.currentTarget.style.setProperty('--trust-click-y', '50%')
}

function TrustIcon({ mode }: { mode: AgentTrust }) {
  return (
    <svg
      className={styles.shield}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.25 19.25 6v5.25c0 4.25-2.75 7.5-7.25 9.5-4.5-2-7.25-5.25-7.25-9.5V6L12 3.25Z" />
      <path
        d={
          mode === 'READ_ONLY'
            ? 'M9 11.75h6'
            : mode === 'CONFIRM'
              ? 'm8.75 11.75 2.25 2.5 4.5-4.75'
              : 'm12.5 7.5-3.25 5h3l-.75 4 3.75-5h-3l.25-4Z'
        }
      />
    </svg>
  )
}
