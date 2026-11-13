import {useTranslation} from 'react-i18next'
import {getLocale} from '@/shared/i18n/i18n'
import {type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState} from 'react'
import {FloatingField} from './FloatingField'
import styles from './DatePicker.module.css'

type Props = {
  label: string
  name: string
  value: string
  onValueChange: (value: string) => void
  id?: string
  max?: string
  disabled?: boolean
  required?: boolean
  openOnInputClick?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

function localDate(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateFromParts(year: number, month: number, day: number) {
  const date = new Date(0)
  date.setHours(12, 0, 0, 0)
  date.setFullYear(year, month, day)
  return date
}

function parse(value: string) {
  const match = /^(\d{4})[-/](\d{2})[-/](\d{2})$/.exec(value)
  if (!match) return undefined
  const year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3])
  if (year < 1 || month < 1 || month > 12 || day < 1) return undefined
  const date = dateFromParts(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? localDate(date)
    : undefined
}

export function DatePicker({
                             label,
                             name,
                             value,
                             onValueChange,
                             id,
                             max,
                             disabled,
                             required,
                             openOnInputClick = false,
                             ...aria
                           }: Props) {
  const {t} = useTranslation('common')
  const locale = getLocale()
  const generated = useId()
  const inputId = id ?? generated
  const popupId = `${inputId}-calendar`
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const focusPopup = useRef(true)
  const restoringFocus = useRef(false)
  const popup = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState(value)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'days' | 'years' | 'months'>('days')
  const [cursor, setCursor] = useState(() => parse(value) ?? localDate())
  const [direction, setDirection] = useState(1)
  const limit = max ?? localDate()
  const [year, month] = cursor.split('-').map(Number)
  const yearStart = Math.floor((year - 1) / 12) * 12 + 1

  useEffect(() => {
    const frame = requestAnimationFrame(() => setDraft(value))
    return () => cancelAnimationFrame(frame)
  }, [value])
  useLayoutEffect(() => {
    input.current?.setCustomValidity(
      draft && (!parse(draft) || (parse(draft) ?? '') > limit)
        ? t(($) => $.picker.invalidDate)
        : '',
    )
  }, [draft, limit, t])
  useEffect(() => {
    if (!open) return
    const node = popup.current,
      anchor = input.current
    if (!node || !anchor) return

    function position() {
      if (!node || !anchor) return
      const rect = anchor.getBoundingClientRect(),
        box = node.getBoundingClientRect()
      const viewport = window.visualViewport
      const leftEdge = viewport?.offsetLeft ?? 0,
        topEdge = viewport?.offsetTop ?? 0
      const width = viewport?.width ?? window.innerWidth,
        height = viewport?.height ?? window.innerHeight
      const left = Math.max(leftEdge + 12, Math.min(rect.left, leftEdge + width - box.width - 12))
      const below = rect.bottom + 8
      const top =
        below + box.height <= topEdge + height - 12
          ? below
          : Math.max(topEdge + 12, rect.top - box.height - 8)
      node.style.setProperty('--date-picker-left', `${left}px`)
      node.style.setProperty('--date-picker-top', `${top}px`)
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
  }, [open, view, cursor])

  function show(fromInput = false, keepInputFocus = false) {
    if (disabled || input.current?.matches(':disabled')) return
    if (popup.current?.matches(':popover-open')) {
      if (!keepInputFocus)
        popup.current.querySelector<HTMLButtonElement>('[data-current="true"]')?.focus()
      return
    }
    opener.current = fromInput ? input.current : trigger.current
    focusPopup.current = !keepInputFocus
    setCursor(parse(draft) ?? (value || localDate()))
    setView('days')
    popup.current?.showPopover()
  }

  function close(restoreFocus = false) {
    restoringFocus.current = true
    try {
      popup.current?.hidePopover()
      if (restoreFocus) opener.current?.focus({preventScroll: true})
    } finally {
      restoringFocus.current = false
    }
  }

  function choose(next: string) {
    setDraft(next)
    input.current?.setCustomValidity('')
    onValueChange(next)
    close(true)
  }

  function shift(months: number) {
    setDirection(months < 0 ? -1 : 1)
    const date = dateFromParts(year, month - 1 + months, 1)
    if (date.getFullYear() < 1 || localDate(date) > limit) return
    setCursor(localDate(date))
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>, date: Date) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }
    const amount = offsets[event.key]
    if (amount === undefined && event.key !== 'PageUp' && event.key !== 'PageDown') return
    event.preventDefault()
    const next =
      amount === undefined
        ? dateFromParts(
          date.getFullYear(),
          date.getMonth() + (event.key === 'PageUp' ? -1 : 1),
          Math.min(
            date.getDate(),
            dateFromParts(
              date.getFullYear(),
              date.getMonth() + (event.key === 'PageUp' ? 0 : 2),
              0,
            ).getDate(),
          ),
        )
        : dateFromParts(date.getFullYear(), date.getMonth(), date.getDate() + amount)
    const day = localDate(next)
    if (next.getFullYear() < 1 || day > limit) return
    setDirection(day < cursor ? -1 : 1)
    setCursor(day)
    requestAnimationFrame(() =>
      popup.current?.querySelector<HTMLButtonElement>(`[data-date="${day}"]`)?.focus(),
    )
  }

  const monthTitle = new Intl.DateTimeFormat(locale, {year: 'numeric', month: 'long'}).format(
    dateFromParts(year, month - 1, 1),
  )
  const weekdays =
    locale === 'zh-CN'
      ? ['一', '二', '三', '四', '五', '六', '日']
      : Array.from({length: 7}, (_, index) =>
        new Intl.DateTimeFormat(locale, {weekday: 'short'}).format(
          dateFromParts(2024, 0, index + 1),
        ),
      )
  const first = dateFromParts(year, month - 1, 1)
  const offset = (first.getDay() + 6) % 7
  const days = Array.from({length: 42}, (_, index) =>
    dateFromParts(year, month - 1, index + 1 - offset),
  )
  return (
    <div className={styles.field}>
      <FloatingField label={label}>
        <input
          ref={input}
          id={inputId}
          name={name}
          type="text"
          value={draft}
          disabled={disabled}
          required={required}
          autoComplete="bday"
          placeholder="YYYY-MM-DD"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={popupId}
          {...aria}
          onChange={(event) => {
            const next = event.target.value
            setDraft(next)
            const parsed = parse(next)
            event.target.setCustomValidity(
              next && (!parsed || parsed > limit) ? t(($) => $.picker.invalidDate) : '',
            )
            if (!next || (parsed && parsed <= limit)) onValueChange(parsed ?? '')
          }}
          onBlur={() => {
            const parsed = parse(draft)
            if (parsed && parsed <= limit) setDraft(parsed)
          }}
          onClick={() => {
            if (openOnInputClick) show(true, true)
          }}
          onFocus={() => {
            if (!restoringFocus.current) show(true, true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && popup.current?.matches(':popover-open')) {
              event.preventDefault()
              close(true)
            } else if (event.altKey && event.key === 'ArrowDown') {
              event.preventDefault()
              show(true)
            }
          }}
        />
      </FloatingField>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        disabled={disabled}
        aria-label={t(($) => $.picker.selectDate)}
        aria-expanded={open}
        aria-controls={popupId}
        onClick={() => (open ? close() : show())}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3"/>
          <path d="M7 3v4M17 3v4M3 10h18"/>
        </svg>
      </button>
      <div
        ref={popup}
        id={popupId}
        popover="auto"
        data-date-picker-popup=""
        className={styles.popup}
        role="dialog"
        aria-label={t(($) => $.picker.selectDate)}
        onToggle={(event) => {
          const next = event.currentTarget.matches(':popover-open')
          setOpen(next)
          if (next && focusPopup.current)
            requestAnimationFrame(() =>
              popup.current?.querySelector<HTMLButtonElement>('[data-current="true"]')?.focus(),
            )
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            close(true)
          }
        }}
      >
        <div className={styles.heading}>
          <button
            type="button"
            aria-label={
              view === 'years' ? t(($) => $.picker.previousYears) : t(($) => $.picker.previousMonth)
            }
            onClick={() =>
              view === 'years'
                ? setCursor(localDate(dateFromParts(Math.max(1, year - 12), month - 1, 1)))
                : shift(-1)
            }
          >
            ‹
          </button>
          <button
            type="button"
            className={styles.year}
            onClick={() => setView(view === 'years' ? 'days' : 'years')}
          >
            {view === 'years'
              ? `${yearStart}–${Math.min(yearStart + 11, Number(limit.slice(0, 4)))}`
              : monthTitle}
          </button>
          <button
            type="button"
            aria-label={
              view === 'years' ? t(($) => $.picker.nextYears) : t(($) => $.picker.nextMonth)
            }
            onClick={() =>
              view === 'years'
                ? setCursor(
                  localDate(
                    dateFromParts(Math.min(Number(limit.slice(0, 4)), year + 12), month - 1, 1),
                  ),
                )
                : shift(1)
            }
          >
            ›
          </button>
        </div>
        {view === 'days' ? (
          <>
            <div className={styles.week}>
              {weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div
              key={`${year}-${month}`}
              className={styles.days}
              data-direction={direction}
              role="grid"
              aria-label={monthTitle}
            >
              {Array.from({length: 6}, (_, row) => (
                <div key={row} role="row" className={styles.dayRow}>
                  {days.slice(row * 7, row * 7 + 7).map((date) => {
                    const day = localDate(date)
                    return (
                      <button
                        key={day}
                        type="button"
                        role="gridcell"
                        data-date={day}
                        data-current={day === cursor}
                        data-selected={day === value}
                        data-today={day === localDate()}
                        data-outside={date.getMonth() !== month - 1}
                        aria-label={day}
                        aria-selected={day === value}
                        disabled={date.getFullYear() < 1 || day > limit}
                        tabIndex={day === cursor ? 0 : -1}
                        onKeyDown={(event) => moveDay(event, date)}
                        onClick={() => choose(day)}
                      >
                        {date.getDate()}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </>
        ) : view === 'years' ? (
          <div className={styles.years}>
            {Array.from({length: 12}, (_, index) => yearStart + index).map((item) => (
              <button
                key={item}
                type="button"
                disabled={item > Number(limit.slice(0, 4))}
                onClick={() => {
                  setCursor(localDate(dateFromParts(item, 0, 1)))
                  setView('months')
                }}
              >
                {item}
              </button>
            ))}
          </div>
        ) : (
          <div className={styles.months}>
            {Array.from({length: 12}, (_, index) => index + 1).map((item) => (
              <button
                key={item}
                type="button"
                disabled={localDate(dateFromParts(year, item - 1, 1)) > limit}
                onClick={() => {
                  setCursor(localDate(dateFromParts(year, item - 1, 1)))
                  setView('days')
                }}
              >
                {new Intl.DateTimeFormat(locale, {month: 'short'}).format(
                  dateFromParts(2024, item - 1, 1),
                )}
              </button>
            ))}
          </div>
        )}
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.clearButton}
            onPointerEnter={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              event.currentTarget.style.setProperty(
                '--clear-hover-x',
                `${event.clientX - rect.left}px`,
              )
              event.currentTarget.style.setProperty(
                '--clear-hover-y',
                `${event.clientY - rect.top}px`,
              )
            }}
            onFocus={(event) => {
              if (!event.currentTarget.matches(':focus-visible')) return
              event.currentTarget.style.setProperty('--clear-hover-x', '50%')
              event.currentTarget.style.setProperty('--clear-hover-y', '50%')
            }}
            onClick={() => choose('')}
          >
            {t(($) => $.picker.clear)}
          </button>
        </div>
      </div>
    </div>
  )
}
