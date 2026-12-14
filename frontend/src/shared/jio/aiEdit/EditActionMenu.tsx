import {
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import { Button, type ButtonVariant, ButtonLink } from '@/shared/ui/Button'
import { CircleEditButton } from '@/shared/ui/CircleEditButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import type { AiEditTargetType } from './api'
import { useAiEdit } from './context'
import styles from './EditActionMenu.module.css'

export type EditActionMenuProps = {
  targetType: AiEditTargetType
  targetId?: string | null
  targetName: string
  timeZone?: string
  onManualEdit?: () => void
  manualTo?: string
  manualLabel?: string
  variant?: 'pill' | 'icon'
  buttonVariant?: ButtonVariant
  size?: 'sm' | 'md'
  label?: string
  ariaLabel?: string
  tooltip?: string
  disabled?: boolean
  className?: string
  align?: 'start' | 'end'
}

const SPLIT_OPEN_EVENT = 'ji:edit-split-open'
const TRAY_GAP = 8
const VIEWPORT_MARGIN = 12

function clamp(value: number, min: number, max: number) {
  if (max < min) return min
  return Math.max(min, Math.min(value, max))
}

function positionSplitTray(
  tray: HTMLDivElement,
  trigger: HTMLElement,
  align: 'start' | 'end',
): boolean {
  if (!trigger.isConnected) return false
  const rect = trigger.getBoundingClientRect()
  if (!rect.width && !rect.height) return false

  const vw = window.innerWidth
  const vh = window.innerHeight
  if (rect.bottom < 0 || rect.top > vh) return false

  const trayRect = tray.getBoundingClientRect()
  const trayW = trayRect.width || 80
  const trayH = trayRect.height || 36

  const canRight = rect.right + TRAY_GAP + trayW <= vw - VIEWPORT_MARGIN
  const canLeft = rect.left - TRAY_GAP - trayW >= VIEWPORT_MARGIN

  let extend: 'left' | 'right' | 'top' | 'bottom'
  let left: number
  let top: number

  if (align === 'start' && canRight) {
    extend = 'right'
    left = rect.right + TRAY_GAP
    top = clamp(rect.top + (rect.height - trayH) / 2, VIEWPORT_MARGIN, vh - trayH - VIEWPORT_MARGIN)
  } else if (
    canLeft &&
    (align === 'end' || vw - rect.right < trayW + 24 || rect.left + rect.width / 2 > vw * 0.5)
  ) {
    extend = 'left'
    left = rect.left - trayW - TRAY_GAP
    top = clamp(rect.top + (rect.height - trayH) / 2, VIEWPORT_MARGIN, vh - trayH - VIEWPORT_MARGIN)
  } else if (canRight) {
    extend = 'right'
    left = rect.right + TRAY_GAP
    top = clamp(rect.top + (rect.height - trayH) / 2, VIEWPORT_MARGIN, vh - trayH - VIEWPORT_MARGIN)
  } else if (canLeft) {
    extend = 'left'
    left = rect.left - trayW - TRAY_GAP
    top = clamp(rect.top + (rect.height - trayH) / 2, VIEWPORT_MARGIN, vh - trayH - VIEWPORT_MARGIN)
  } else {
    const placeTop = rect.bottom + TRAY_GAP + trayH > vh - VIEWPORT_MARGIN && rect.top > vh / 2
    extend = placeTop ? 'top' : 'bottom'
    top = placeTop
      ? clamp(rect.top - trayH - TRAY_GAP, VIEWPORT_MARGIN, vh - trayH - VIEWPORT_MARGIN)
      : clamp(rect.bottom + TRAY_GAP, VIEWPORT_MARGIN, vh - trayH - VIEWPORT_MARGIN)
    left = clamp(
      align === 'start' ? rect.left : rect.right - trayW,
      VIEWPORT_MARGIN,
      vw - trayW - VIEWPORT_MARGIN,
    )
  }

  tray.dataset.extend = extend
  tray.style.setProperty('--edit-split-left', `${Math.round(left)}px`)
  tray.style.setProperty('--edit-split-top', `${Math.round(top)}px`)
  return true
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref) {
    ref.current = value
  }
}

type SplitOrbBaseProps = {
  open: boolean
  tone: 'ai' | 'manual'
  children: ReactNode
}

type SplitOrbButtonProps = SplitOrbBaseProps &
  Omit<ComponentProps<'button'>, 'children'> & {
    to?: undefined
  }

type SplitOrbLinkProps = SplitOrbBaseProps &
  Omit<ComponentProps<typeof Link>, 'children' | 'to'> & {
    to: string
  }

function SplitOrb(props: SplitOrbButtonProps | SplitOrbLinkProps) {
  const { open, tone, children } = props
  const circleHover = useCircleHover<HTMLElement>(false)
  const prevOpenRef = useRef(open)

  useEffect(() => {
    if (prevOpenRef.current && !open) {
      circleHover.onMouseLeave()
      circleHover.onBlur()
    }
    prevOpenRef.current = open
  })

  const orbClassName = `${styles.orb} ${tone === 'ai' ? styles.orbAi : styles.orbManual}`

  if (typeof props.to === 'string') {
    const {
      open: _open,
      tone: _tone,
      children: _children,
      className,
      ref,
      onPointerDown,
      onMouseEnter,
      onMouseLeave,
      onFocus,
      onBlur,
      ...linkProps
    } = props
    return (
      <Link
        {...linkProps}
        ref={(node) => {
          circleHover.ref.current = node
          assignRef(ref, node)
        }}
        data-circle-hover=""
        data-touch-hover-duration={circleHover['data-touch-hover-duration']}
        className={`${orbClassName}${className ? ' ' + className : ''}`}
        onPointerDown={(event) => {
          circleHover.onPointerDown(event)
          onPointerDown?.(event)
        }}
        onMouseEnter={(event) => {
          circleHover.onMouseEnter(event)
          onMouseEnter?.(event)
        }}
        onMouseLeave={(event) => {
          circleHover.onMouseLeave()
          onMouseLeave?.(event)
        }}
        onFocus={(event) => {
          circleHover.onFocus()
          onFocus?.(event)
        }}
        onBlur={(event) => {
          circleHover.onBlur()
          onBlur?.(event)
        }}
      >
        <span className={styles.orbFill} aria-hidden="true" />
        <span className={styles.orbGlyph}>{children}</span>
      </Link>
    )
  }

  const {
    open: _open,
    tone: _tone,
    children: _children,
    className,
    ref,
    onPointerDown,
    onMouseEnter,
    onMouseLeave,
    onFocus,
    onBlur,
    ...buttonProps
  } = props

  return (
    <button
      {...buttonProps}
      ref={(node) => {
        circleHover.ref.current = node
        assignRef(ref, node)
      }}
      type={buttonProps.type ?? 'button'}
      data-circle-hover=""
      data-touch-hover-duration={circleHover['data-touch-hover-duration']}
      className={`${orbClassName}${className ? ' ' + className : ''}`}
      onPointerDown={(event) => {
        circleHover.onPointerDown(event)
        onPointerDown?.(event)
      }}
      onMouseEnter={(event) => {
        circleHover.onMouseEnter(event)
        onMouseEnter?.(event)
      }}
      onMouseLeave={(event) => {
        circleHover.onMouseLeave()
        onMouseLeave?.(event)
      }}
      onFocus={(event) => {
        circleHover.onFocus()
        onFocus?.(event)
      }}
      onBlur={(event) => {
        circleHover.onBlur()
        onBlur?.(event)
      }}
    >
      <span className={styles.orbFill} aria-hidden="true" />
      <span className={styles.orbGlyph}>{children}</span>
    </button>
  )
}

function ManualPencilIcon() {
  return (
    <svg
      className={styles.manualIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path className={styles.pencilLineBase} d="M12 20h9" />
      <path className={styles.pencilLineAccent} d="M12 20h9" />
      <g className={styles.pencilBody}>
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </g>
    </svg>
  )
}

function JioMiniSpark() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 1.5c.45 2.7 1.8 4.05 4.5 4.5-2.7.45-4.05 1.8-4.5 4.5-.45-2.7-1.8-4.05-4.5-4.5 2.7-.45 4.05-1.8 4.5-4.5Z" />
      <circle cx="12.5" cy="12" r="1.25" />
    </svg>
  )
}

export function EditActionMenu({
  targetType,
  targetId,
  targetName,
  timeZone,
  onManualEdit,
  manualTo,
  manualLabel,
  variant = 'pill',
  buttonVariant,
  size = 'sm',
  label,
  ariaLabel,
  tooltip,
  disabled = false,
  className,
  align = 'end',
}: EditActionMenuProps) {
  const { t } = useTranslation('jio')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const jio = useJio()
  const aiEdit = useAiEdit()

  const baseId = useId()
  const trayId = `${baseId}-edit-split-tray`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)
  const prevPathnameRef = useRef(pathname)

  const aiEnabled = jio.fastAiEnabled ?? jio.aiEnabled
  const hasManual = Boolean(onManualEdit || manualTo)
  const pending = aiEdit.getPendingFor(targetType, targetId)
  const isAiActive =
    aiEdit.open &&
    (aiEdit.proposal?.targetType ?? aiEdit.target?.targetType) === targetType &&
    (aiEdit.proposal?.targetId ?? aiEdit.target?.targetId ?? null) === (targetId ?? null)

  const closeTray = useCallback(() => {
    setMenuOpen(false)
  }, [])

  const openTray = useCallback(() => {
    if (disabled) return
    const host = triggerRef.current?.closest('dialog') ?? document.body
    setPortalHost(host)
    setMenuOpen(true)
    window.dispatchEvent(new CustomEvent(SPLIT_OPEN_EVENT, { detail: { id: trayId } }))
  }, [disabled, trayId])

  const toggleTray = useCallback(() => {
    if (disabled) return
    if (menuOpen) {
      closeTray()
    } else {
      openTray()
    }
  }, [disabled, menuOpen, closeTray, openTray])

  useEffect(() => {
    const onOtherOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      if (detail?.id !== trayId) {
        setMenuOpen(false)
      }
    }
    window.addEventListener(SPLIT_OPEN_EVENT, onOtherOpen)
    return () => window.removeEventListener(SPLIT_OPEN_EVENT, onOtherOpen)
  }, [trayId])

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname
      const frame = requestAnimationFrame(() => setMenuOpen(false))
      return () => cancelAnimationFrame(frame)
    }
    return undefined
  }, [pathname])

  useLayoutEffect(() => {
    const tray = trayRef.current
    const trigger = triggerRef.current
    if (!tray) return

    if (!menuOpen || !trigger) {
      if (tray.hidePopover && tray.matches?.(':popover-open')) {
        tray.hidePopover()
      }
      return
    }

    if (tray.showPopover && !tray.matches?.(':popover-open')) {
      tray.showPopover()
    }

    let frame = 0
    if (!positionSplitTray(tray, trigger, align)) {
      frame = requestAnimationFrame(() => setMenuOpen(false))
    }

    const sync = () => {
      if (!positionSplitTray(tray, trigger, align)) {
        setMenuOpen(false)
      }
    }

    const observer = new ResizeObserver(sync)
    observer.observe(trigger)
    observer.observe(tray)
    window.addEventListener('resize', sync)
    window.addEventListener('scroll', sync, true)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', sync)
      window.removeEventListener('scroll', sync, true)
    }
  }, [menuOpen, align])

  useEffect(() => {
    if (!menuOpen) return

    const onPointerDown = (event: PointerEvent) => {
      const node = event.target
      if (!(node instanceof Node)) return
      if (triggerRef.current?.contains(node) || trayRef.current?.contains(node)) return
      setMenuOpen(false)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setMenuOpen(false)
      triggerRef.current?.focus({ preventScroll: true })
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [menuOpen])

  const handleTrayKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      closeTray()
      return
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      return
    }
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])',
      ),
    ]
    if (!items.length) return
    event.preventDefault()
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : event.key === 'ArrowRight' || event.key === 'ArrowDown'
            ? index === -1
              ? 0
              : (index + 1) % items.length
            : index === -1
              ? items.length - 1
              : (index - 1 + items.length) % items.length
    items[next]?.focus({ preventScroll: true })
  }

  const handleAiSelect = () => {
    closeTray()
    aiEdit.openForTarget({
      targetType,
      targetId: targetId ?? null,
      targetName,
      timeZone,
      anchorEl: triggerRef.current,
    })
  }

  const handleManualSelect = () => {
    closeTray()
    if (isAiActive) aiEdit.closeDialog()
    onManualEdit?.()
  }

  const handleManualLinkClick = () => {
    closeTray()
    if (isAiActive) aiEdit.closeDialog()
  }

  const resolvedLabel = label ?? t(($) => $.aiEdit.splitEdit)
  const resolvedAriaLabel = ariaLabel ?? resolvedLabel

  if (!hasManual && !aiEnabled) return null

  // Graceful fallback when AI editing is unavailable and only manual editing exists.
  if (!aiEnabled) {
    if (variant === 'pill') {
      if (manualTo) {
        return (
          <ButtonLink
            variant={buttonVariant ?? 'secondary'}
            size={size}
            width="compact"
            motion="rise"
            to={manualTo}
            aria-disabled={disabled || undefined}
            className={className}
            onClick={(event) => {
              if (disabled) event.preventDefault()
            }}
          >
            {resolvedLabel}
          </ButtonLink>
        )
      }
      return (
        <Button
          type="button"
          variant={buttonVariant ?? 'secondary'}
          size={size}
          width="compact"
          motion="rise"
          disabled={disabled}
          className={className}
          onClick={onManualEdit}
        >
          {resolvedLabel}
        </Button>
      )
    }

    const fallbackIconButton = (
      <CircleEditButton
        size={size}
        disabled={disabled}
        aria-label={resolvedAriaLabel}
        className={className}
        onClick={() => {
          if (onManualEdit) onManualEdit()
          else if (manualTo) void navigate(manualTo)
        }}
      />
    )
    return tooltip ? <Tooltip content={tooltip}>{fallbackIconButton}</Tooltip> : fallbackIconButton
  }

  const iconButton = (
    <CircleEditButton
      ref={triggerRef}
      size={size}
      held={menuOpen || isAiActive}
      disabled={disabled}
      aria-label={resolvedAriaLabel}
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      aria-controls={trayId}
      data-edit-split-open={menuOpen || undefined}
      data-ai-edit-active={isAiActive || undefined}
      className={className}
      onClick={toggleTray}
    />
  )

  const triggerNode =
    variant === 'pill' ? (
      <Button
        ref={triggerRef}
        type="button"
        variant={buttonVariant ?? 'secondary'}
        size={size}
        width="compact"
        motion="rise"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={trayId}
        data-edit-split-open={menuOpen || undefined}
        data-ai-edit-active={isAiActive || undefined}
        className={`${styles.trigger}${className ? ' ' + className : ''}`}
        onClick={toggleTray}
      >
        <span>{resolvedLabel}</span>
        {pending && <span className={styles.pendingBadge}>{t(($) => $.aiEdit.pendingShort)}</span>}
      </Button>
    ) : (
      <span
        className={styles.iconHost}
        data-edit-split-open={menuOpen || undefined}
        data-ai-edit-active={isAiActive || undefined}
      >
        {tooltip ? (
          <Tooltip content={tooltip} open={menuOpen || isAiActive ? false : undefined}>
            {iconButton}
          </Tooltip>
        ) : (
          iconButton
        )}
        {pending && (
          <span className={styles.iconPendingMark} aria-hidden="true">
            <JioMiniSpark />
          </span>
        )}
      </span>
    )

  const resolvedHost =
    portalHost && portalHost.isConnected
      ? portalHost
      : typeof document !== 'undefined'
        ? document.body
        : null

  return (
    <>
      {triggerNode}

      {resolvedHost &&
        createPortal(
          <div
            ref={trayRef}
            id={trayId}
            popover="manual"
            role="menu"
            data-edit-split-tray="true"
            aria-label={t(($) => $.aiEdit.splitChoicesLabel)}
            aria-hidden={!menuOpen}
            inert={!menuOpen}
            className={styles.tray}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={handleTrayKeyDown}
          >
            <span className={`${styles.orbSlot} ${styles.orbSlotAi}`}>
              <Tooltip content={t(($) => $.aiEdit.splitAi)}>
                <SplitOrb
                  open={menuOpen}
                  tone="ai"
                  role="menuitem"
                  aria-label={t(($) => $.aiEdit.splitAi)}
                  onClick={handleAiSelect}
                >
                  <JioIcon
                    state={pending?.status === 'GENERATING' ? 'thinking' : 'idle'}
                    className={styles.choiceMark}
                  />
                  {pending && <span className={styles.orbPendingDot} aria-hidden="true" />}
                </SplitOrb>
              </Tooltip>
            </span>

            <span className={`${styles.orbSlot} ${styles.orbSlotManual}`}>
              {manualTo ? (
                <Tooltip content={manualLabel ?? t(($) => $.aiEdit.splitManual)}>
                  <SplitOrb
                    open={menuOpen}
                    tone="manual"
                    to={manualTo}
                    role="menuitem"
                    aria-label={manualLabel ?? t(($) => $.aiEdit.splitManual)}
                    onClick={handleManualLinkClick}
                  >
                    <ManualPencilIcon />
                  </SplitOrb>
                </Tooltip>
              ) : (
                <Tooltip content={manualLabel ?? t(($) => $.aiEdit.splitManual)}>
                  <SplitOrb
                    open={menuOpen}
                    tone="manual"
                    role="menuitem"
                    aria-label={manualLabel ?? t(($) => $.aiEdit.splitManual)}
                    onClick={handleManualSelect}
                  >
                    <ManualPencilIcon />
                  </SplitOrb>
                </Tooltip>
              )}
            </span>
          </div>,
          resolvedHost,
        )}
    </>
  )
}
