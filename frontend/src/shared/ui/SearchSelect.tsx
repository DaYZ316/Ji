import {
  Children,
  type ComponentProps,
  type FocusEvent as ReactFocusEvent,
  isValidElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { PageTransitionDots } from './PageTransition'
import { Skeleton } from './Skeleton'
import styles from './SearchSelect.module.css'

type Option = { value: string; label: string; disabled: boolean }

function readOptions(children: ReactNode, disabled = false): Option[] {
  return Children.toArray(children).flatMap((child): Option[] => {
    if (
      !isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>(child)
    )
      return []
    if (child.type === 'option') {
      const label = Children.toArray(child.props.children)
        .filter(
          (part): part is string | number => typeof part === 'string' || typeof part === 'number',
        )
        .join('')
      return [
        {
          value: String(child.props.value ?? label),
          label,
          disabled: disabled || !!child.props.disabled,
        },
      ]
    }
    return readOptions(child.props.children, disabled || !!child.props.disabled)
  })
}

function revealOption(listId: string, index: number) {
  if (index >= 0)
    document.getElementById(listId + '-' + index)?.scrollIntoView({ block: 'nearest' })
}

type SearchSelectProps = ComponentProps<'select'> & {
  /** Allows typing to match options; otherwise the picker is a button that only opens the list. */
  searchable?: boolean
  searchPlaceholder?: string
  popupClassName?: string
  /** Optional compact value or status text for the button. */
  selectedLabel?: string
  /** Starts loading options when the user opens the picker. */
  onOpen?: () => void
  loading?: boolean
  loadingLabel?: string
  loadingStyle?: 'dots' | 'shimmer'
}

/** One picker for both modes; the native select owns form data and validation. */
export function SearchSelect({
  children,
  searchable = false,
  searchPlaceholder,
  popupClassName = '',
  selectedLabel,
  onOpen,
  loading = false,
  loadingLabel,
  loadingStyle = 'dots',
  id,
  className = '',
  autoFocus,
  tabIndex,
  ...props
}: SearchSelectProps) {
  const { t } = useTranslation('common')
  const generatedId = useId()
  const inputId = id || generatedId
  const listId = generatedId + '-options'
  const native = useRef<HTMLSelectElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const triggerButton = useRef<HTMLButtonElement>(null)
  const asButton = !searchable
  const popup = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const revealOnOpen = useRef(-1)
  const [open, setOpen] = useState(false)
  const expanded = open && !loading
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const [uncontrolled, setUncontrolled] = useState(String(props.defaultValue ?? ''))
  const value = String(props.value ?? uncontrolled)
  const listOptions = readOptions(children).filter(
    (option) => option.value !== '' || !option.disabled,
  )
  const selectedIndex =
    value === '' ? -1 : listOptions.findIndex((option) => option.value === value)
  const selectedOption = listOptions[selectedIndex]
  const controlText = (asButton ? selectedLabel : undefined) ?? selectedOption?.label ?? ''
  const matches = searchable
    ? listOptions.filter((option) =>
        option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      )
    : listOptions
  const enabled = matches
    .map((option, index) => (option.disabled ? -1 : index))
    .filter((index) => index >= 0)
  const activeOption = matches[active]

  function control() {
    return input.current ?? triggerButton.current
  }

  function focusControl() {
    control()?.focus()
  }

  function close() {
    setOpen(false)
  }

  function show() {
    if (loading || native.current?.matches(':disabled')) return
    const openingIndex = selectedOption?.disabled ? -1 : selectedIndex
    onOpen?.()
    setPortalHost(root.current?.closest('dialog') ?? document.body)
    setQuery('')
    revealOnOpen.current = openingIndex
    setActive(openingIndex)
    setOpen(true)
  }

  function navigateTo(index: number) {
    setActive(index)
    revealOption(listId, index)
  }

  function choose(option: Option) {
    const select = native.current
    if (!select || loading || select.matches(':disabled') || option.disabled) return
    select.value = option.value
    setUncontrolled(option.value)
    select.dispatchEvent(new Event('input', { bubbles: true }))
    select.dispatchEvent(new Event('change', { bubbles: true }))
    close()
    focusControl()
  }

  useLayoutEffect(() => {
    const panel = popup.current
    if (!panel) return
    if (!expanded) {
      if (panel.hidePopover && panel.matches(':popover-open')) panel.hidePopover()
      return
    }
    const position = () => {
      const rect = control()?.getBoundingClientRect()
      if (!rect) return
      const below = window.innerHeight - rect.bottom - 12
      const above = rect.top - 12
      const opensBelow = below >= Math.min(240, above)
      const height = Math.max(44, Math.min(320, opensBelow ? below : above))
      panel.dataset.side = opensBelow ? 'bottom' : 'top'
      panel.style.setProperty('--select-width', Math.min(rect.width, window.innerWidth - 16) + 'px')
      panel.style.setProperty('--select-height', height + 'px')
      const width = panel.offsetWidth
      const left = width > rect.width ? rect.right - width : rect.left
      panel.style.setProperty(
        '--select-left',
        Math.max(8, Math.min(left, window.innerWidth - width - 8)) + 'px',
      )
      const top = opensBelow
        ? rect.bottom + 6
        : Math.max(6, rect.top - Math.min(panel.scrollHeight, height) - 6)
      panel.style.setProperty('--select-top', top + 'px')
    }
    if (panel.showPopover && !panel.matches(':popover-open')) panel.showPopover()
    position()
    const observer = new ResizeObserver(position)
    const triggerElement = control()
    if (triggerElement) observer.observe(triggerElement)
    observer.observe(panel)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      observer.disconnect()
    }
  }, [expanded, query, matches.length])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target) &&
        !popup.current?.contains(event.target)
      )
        close()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  useEffect(() => {
    if (!expanded) return
    const index = revealOnOpen.current
    revealOnOpen.current = -1
    revealOption(listId, index)
  }, [expanded, listId])
  useEffect(() => {
    const select = native.current
    const form = select?.form
    if (!select || !form) return
    let frame = 0
    const reset = (event: Event) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (event.defaultPrevented) return
        setUncontrolled(select.value)
        close()
      })
    }
    form.addEventListener('reset', reset)
    return () => {
      cancelAnimationFrame(frame)
      form.removeEventListener('reset', reset)
    }
  }, [])
  const handleClick = () => {
    if (loading) return
    if (open && !searchable) close()
    else if (!open) show()
  }
  const handleBlur = (event: ReactFocusEvent<HTMLInputElement | HTMLButtonElement>) => {
    if (!(event.relatedTarget instanceof Node) || !popup.current?.contains(event.relatedTarget))
      close()
  }
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement | HTMLButtonElement>) => {
    if (event.nativeEvent.isComposing) return
    if (loading) {
      if (event.key === 'Escape' || event.key === 'Tab') close()
      if (event.key !== 'Tab') event.preventDefault()
      if (event.key === 'Escape') event.stopPropagation()
      return
    }
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        event.stopPropagation()
        close()
      }
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        show()
        return
      }
      const current = enabled.indexOf(active)
      const next =
        event.key === 'ArrowDown'
          ? (current + 1) % enabled.length
          : (current <= 0 ? enabled.length : current) - 1
      navigateTo(enabled[next] ?? -1)
    } else if (open && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault()
      navigateTo((event.key === 'Home' ? enabled[0] : enabled.at(-1)) ?? -1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (!open) show()
      else if (activeOption) choose(activeOption)
      else if (enabled.length === 1) choose(matches[enabled[0]])
    } else if (event.key === ' ' && !searchable) {
      event.preventDefault()
      if (open && activeOption) choose(activeOption)
      else show()
    } else if (event.key === 'Tab') close()
  }
  return (
    <div
      ref={root}
      className={styles.root + ' ' + className}
      data-search-select
      data-searchable={searchable}
      data-filled={controlText !== '' || undefined}
      data-loading={loading || undefined}
    >
      <select
        {...props}
        ref={native}
        className={styles.native}
        tabIndex={-1}
        aria-hidden="true"
        onFocus={(event) => {
          props.onFocus?.(event)
          focusControl()
        }}
        onClick={(event) => {
          props.onClick?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
          focusControl()
          if (!open) show()
        }}
        onInvalid={(event) => {
          props.onInvalid?.(event)
          event.preventDefault()
        }}
      >
        {children}
      </select>
      {asButton ? (
        <button
          ref={triggerButton}
          id={inputId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-busy={loading || undefined}
          aria-activedescendant={
            expanded && activeOption && !activeOption.disabled ? listId + '-' + active : undefined
          }
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-invalid={props['aria-invalid']}
          aria-required={props.required || undefined}
          autoFocus={autoFocus}
          tabIndex={tabIndex}
          disabled={props.disabled}
          onClick={handleClick}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
        >
          <span>{controlText || '\u00a0'}</span>
        </button>
      ) : (
        <input
          ref={input}
          id={inputId}
          role="combobox"
          autoFocus={autoFocus}
          tabIndex={tabIndex}
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-busy={loading || undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            expanded && activeOption && !activeOption.disabled ? listId + '-' + active : undefined
          }
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-invalid={props['aria-invalid']}
          aria-required={props.required}
          disabled={props.disabled}
          readOnly={loading}
          autoComplete="off"
          value={open ? query : controlText}
          placeholder={open ? (searchPlaceholder ?? t(($) => $.picker.searchOptions)) : ' '}
          onClick={handleClick}
          onBlur={handleBlur}
          onChange={(event) => {
            if (loading) return
            if (!open) show()
            revealOnOpen.current = -1
            setQuery(event.target.value)
            setActive(-1)
          }}
          onKeyDown={handleKeyDown}
        />
      )}
      {loading &&
        (loadingStyle === 'shimmer' ? (
          <span className={styles.shimmerLoader} aria-hidden="true">
            <Skeleton />
          </span>
        ) : (
          <span className={styles.loader} aria-hidden="true">
            <PageTransitionDots size="button" count={3} />
          </span>
        ))}
      <span className={styles.announcement} role="status">
        {loading ? loadingLabel : ''}
      </span>
      <svg
        className={styles.arrow}
        data-open={expanded}
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path d="m5 7.5 5 5 5-5" />
      </svg>
      {portalHost &&
        createPortal(
          <div
            ref={popup}
            popover="manual"
            className={styles.popup + ' ' + popupClassName}
            data-open={expanded}
            inert={!expanded}
            aria-hidden={!expanded}
            onPointerDown={(event) => event.preventDefault()}
            onBlur={(event) => {
              if (event.relatedTarget === control()) return
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              )
                close()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                close()
                focusControl()
              }
            }}
          >
            <div className={styles.scrollFrame}>
              <div
                className={styles.options}
                id={listId}
                role="listbox"
                onPointerLeave={() => setActive(-1)}
                aria-label={props['aria-label']}
                aria-labelledby={
                  props['aria-labelledby'] || (!props['aria-label'] ? inputId : undefined)
                }
              >
                <div>
                  {matches.map((option, index) => (
                    <div
                      role="option"
                      id={listId + '-' + index}
                      key={option.value}
                      aria-selected={option === selectedOption}
                      aria-disabled={option.disabled}
                      data-active={active === index}
                      onPointerMove={(event) => {
                        if (event.pointerType !== 'touch') setActive(option.disabled ? -1 : index)
                      }}
                      onClick={() => {
                        if (open) choose(option)
                      }}
                    >
                      <span className={styles.optionLabel}>{option.label}</span>
                      <svg
                        className={styles.check}
                        viewBox="0 0 20 20"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path d="m4.5 10 3.5 3.5 7.5-7.5" pathLength="1" />
                      </svg>
                    </div>
                  ))}
                  {!matches.length && (
                    <p className={styles.empty} role="status">
                      {t(($) => $.picker.noOptions)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>,
          portalHost,
        )}
    </div>
  )
}
