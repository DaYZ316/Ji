import { useTranslation } from 'react-i18next'
import { type ComponentProps, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { FloatingField } from './FloatingField'
import styles from './NumberField.module.css'

type Props = Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange' | 'children'> & {
  label: string
  unit: string
  value: string | number
  pickerDefaultValue?: number
  picker?: boolean
  autoOpen?: boolean
  compact?: boolean
  onValueChange: (value: string) => void
  onOpenChange?: (open: boolean) => void
}

export function NumberField({
  label,
  unit,
  value,
  pickerDefaultValue,
  picker = true,
  autoOpen = false,
  compact = false,
  onValueChange,
  onOpenChange,
  id,
  disabled,
  ...props
}: Props) {
  const { t } = useTranslation('common')
  const generated = useId()
  const inputId = id ?? generated
  const unitId = `${inputId}-unit`
  const popupId = `${inputId}-wheel`
  const input = useRef<HTMLInputElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const [pending, setPending] = useState(0)
  const precision = String(props.step ?? 1).split('.')[1]?.length ?? 0
  const scale = 10 ** precision
  const min = Number(props.min ?? 0)
  const max = Number(props.max ?? 1000)
  const integer = Math.floor(pending / scale)
  const fraction = pending % scale

  function show() {
    if (!picker) return
    if (!input.current || input.current.matches(':disabled') || input.current.readOnly) return
    const initial = value === '' ? (pickerDefaultValue ?? min) : Number(value)
    setPending(Math.round(Math.max(min, Math.min(max, initial)) * scale))
    setHasOpened(true)
    popup.current?.showPopover()
  }

  function close() {
    popup.current?.hidePopover()
    input.current?.focus({ preventScroll: true })
  }

  function commit(next: string) {
    onValueChange(next)
    close()
  }

  function change(next: number) {
    setPending(Math.max(Math.round(min * scale), Math.min(Math.round(max * scale), next)))
  }

  useEffect(() => {
    if (!open) return
    const node = popup.current
    const anchor = input.current
    if (!node || !anchor) return

    function position() {
      if (!node || !anchor) return
      const rect = anchor.getBoundingClientRect()
      const box = node.getBoundingClientRect()
      const viewport = window.visualViewport
      const leftEdge = viewport?.offsetLeft ?? 0
      const topEdge = viewport?.offsetTop ?? 0
      const width = viewport?.width ?? window.innerWidth
      const height = viewport?.height ?? window.innerHeight
      node.style.setProperty(
        '--number-picker-left',
        `${Math.max(leftEdge + 12, Math.min(rect.left, leftEdge + width - box.width - 12))}px`,
      )
      node.style.setProperty(
        '--number-picker-top',
        `${rect.bottom + 8 + box.height <= topEdge + height - 12 ? rect.bottom + 8 : Math.max(topEdge + 12, rect.top - box.height - 8)}px`,
      )
    }

    position()
    const observer = new ResizeObserver(position)
    observer.observe(node)
    observer.observe(anchor)
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
    }
  }, [open])
  useEffect(() => {
    if (!autoOpen || !picker) return
    const node = input.current
    if (!node) return
    const frame = window.requestAnimationFrame(() => {
      if (node.matches(':disabled') || node.readOnly) return
      node.focus({ preventScroll: true })
      node.click()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [autoOpen, picker])

  return (
    <div className={styles.field} data-compact={compact || undefined}>
      <FloatingField label={label} className={compact ? styles.compactGroup : undefined}>
        <input
          {...props}
          ref={input}
          id={inputId}
          type="number"
          inputMode={picker ? 'none' : precision > 0 ? 'decimal' : 'numeric'}
          value={value}
          disabled={disabled}
          aria-haspopup={picker ? 'dialog' : undefined}
          aria-expanded={picker ? open : undefined}
          aria-controls={picker ? popupId : undefined}
          aria-describedby={[props['aria-describedby'], unitId].filter(Boolean).join(' ')}
          onClick={show}
          onKeyDown={(event) => {
            if (event.altKey && event.key === 'ArrowDown') {
              event.preventDefault()
              show()
            }
          }}
          onChange={(event) => onValueChange(event.target.value)}
        />
      </FloatingField>
      <span id={unitId} className={compact ? styles.compactUnit : styles.unit}>
        {unit}
      </span>
      <div
        ref={popup}
        id={popupId}
        popover="auto"
        data-number-picker-popup=""
        className={styles.popup}
        role="dialog"
        aria-label={t(($) => $.picker.selectValue, { label })}
        onToggle={(event) => {
          const next = event.currentTarget.matches(':popover-open')
          setOpen(next)
          onOpenChange?.(next)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            close()
          }
        }}
      >
        <p className={styles.title}>{label}</p>
        {hasOpened && (
          <div className={styles.wheels}>
            <WheelColumn
              label={t(($) => $.picker.integer)}
              value={integer}
              min={Math.floor(min)}
              max={Math.floor(max)}
              open={open}
              onValueChange={(next) => change(next * scale + fraction)}
            />
            {precision > 0 && (
              <>
                <span className={styles.separator} aria-hidden="true">
                  .
                </span>
                <WheelColumn
                  label={t(($) => $.picker.fraction)}
                  value={fraction}
                  min={integer === Math.floor(min) ? Math.round(min * scale) % scale : 0}
                  max={integer === Math.floor(max) ? Math.round(max * scale) % scale : scale - 1}
                  digits={precision}
                  open={open}
                  onValueChange={(next) => change(integer * scale + next)}
                />
              </>
            )}
            <span className={styles.wheelUnit}>{unit}</span>
          </div>
        )}
        <div className={styles.actions}>
          <button type="button" onClick={() => commit('')}>
            {t(($) => $.picker.clear)}
          </button>
          <button type="button" onClick={close}>
            {t(($) => $.picker.cancel)}
          </button>
          <button
            type="button"
            className={styles.confirm}
            onClick={() => commit((pending / scale).toFixed(precision))}
          >
            {t(($) => $.picker.confirm)}
          </button>
        </div>
      </div>
    </div>
  )
}

const wheelItemHeight = 44
const wheelBuffer = 24

function WheelColumn({
  label,
  value,
  min,
  max,
  digits = 0,
  open,
  onValueChange,
}: {
  label: string
  value: number
  min: number
  max: number
  digits?: number
  open: boolean
  onValueChange: (value: number) => void
}) {
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  const scrolled = useRef<number | null>(null)
  const settle = useRef<number | undefined>(undefined)
  const total = max - min + 1
  const size = Math.min(total, wheelBuffer * 2 + 1)
  const start = Math.max(0, Math.min(value - min - wheelBuffer, total - size))
  const end = start + size
  const values = Array.from({ length: end - start }, (_, index) => min + start + index)
  useLayoutEffect(() => {
    const node = list.current
    if (!node) return
    node.style.setProperty('--wheel-before', `${start * wheelItemHeight}px`)
    node.style.setProperty('--wheel-after', `${(total - end) * wheelItemHeight}px`)
    if (!open) {
      window.clearTimeout(settle.current)
      scrolled.current = null
      if (node.clientHeight === 0) return
    }
    // 滚动产生的值已经对应当前位置，回写会打断滚动惯性。
    if (scrolled.current === value) {
      scrolled.current = null
      return
    }
    if (Math.round(node.scrollTop / wheelItemHeight) !== value - min) {
      node.scrollTop = (value - min) * wheelItemHeight
    }
  }, [value, min, total, start, end, open])

  useEffect(() => () => window.clearTimeout(settle.current), [])

  function scrollTo(next: number) {
    list.current?.scrollTo({
      top: (Math.max(min, Math.min(max, next)) - min) * wheelItemHeight,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }

  function align(node: HTMLDivElement) {
    const next = Math.max(min, Math.min(max, min + Math.round(node.scrollTop / wheelItemHeight)))
    const top = (next - min) * wheelItemHeight
    if (Math.abs(node.scrollTop - top) < 1) return
    node.scrollTop = top
  }

  return (
    <div
      ref={list}
      className={styles.wheel}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`${listId}-${value}`}
      onScroll={(event) => {
        if (!open) return
        const node = event.currentTarget
        const next = Math.max(
          min,
          Math.min(max, min + Math.round(node.scrollTop / wheelItemHeight)),
        )
        if (next !== value) {
          scrolled.current = next
          onValueChange(next)
        }
        window.clearTimeout(settle.current)
        settle.current = window.setTimeout(() => align(node), 160)
      }}
      onKeyDown={(event) => {
        const changes: Record<string, number> = {
          ArrowUp: -1,
          ArrowDown: 1,
          PageUp: -5,
          PageDown: 5,
        }
        if (event.key in changes) {
          event.preventDefault()
          scrollTo(value + changes[event.key])
        } else if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          scrollTo(event.key === 'Home' ? min : max)
        }
      }}
    >
      <div className={styles.spacer} aria-hidden="true" />
      {values.map((item) => (
        <div
          key={item}
          id={`${listId}-${item}`}
          role="option"
          aria-selected={item === value}
          data-selected={item === value}
          className={styles.option}
          onClick={() => scrollTo(item)}
        >
          {String(item).padStart(digits, '0')}
        </div>
      ))}
      <div className={styles.spacer} aria-hidden="true" />
    </div>
  )
}
