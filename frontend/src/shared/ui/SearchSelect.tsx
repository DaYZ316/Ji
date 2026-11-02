import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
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

type SearchSelectProps = ComponentProps<'select'> & { searchable?: boolean }

/** Short lists use the native picker; callers can override search for their context. */
export function SearchSelect({ children, searchable, ...props }: SearchSelectProps) {
  const optionCount = readOptions(children).filter(
    (option) => !option.disabled && option.value !== '',
  ).length
  if (!(searchable ?? optionCount > 8)) return <select {...props}>{children}</select>
  return <SearchableSelect {...props}>{children}</SearchableSelect>
}

/** Search only chooses existing options; the native select owns form data and validation. */
function SearchableSelect({ children, id, className = '', ...props }: ComponentProps<'select'>) {
  const { t } = useTranslation('common')
  const generatedId = useId()
  const inputId = id || generatedId
  const listId = generatedId + '-options'
  const native = useRef<HTMLSelectElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const [uncontrolled, setUncontrolled] = useState(String(props.defaultValue ?? ''))
  const options = readOptions(children)
  const value = String(props.value ?? uncontrolled)
  const chosen = options.find((option) => option.value === value)
  const matches = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  )
  const enabled = matches
    .map((option, index) => (option.disabled ? -1 : index))
    .filter((index) => index >= 0)
  const activeOption = matches[active]
  function close() {
    setOpen(false)
    setQuery('')
    setActive(-1)
  }
  function show() {
    if (native.current?.matches(':disabled')) return
    setPortalHost(root.current?.closest('dialog') ?? document.body)
    setQuery('')
    setActive(-1)
    setOpen(true)
  }
  function choose(option: Option) {
    const select = native.current
    if (!select || select.matches(':disabled') || option.disabled) return
    select.value = option.value
    setUncontrolled(option.value)
    select.dispatchEvent(new Event('input', { bubbles: true }))
    select.dispatchEvent(new Event('change', { bubbles: true }))
    close()
    input.current?.focus()
  }
  useLayoutEffect(() => {
    if (!open) return
    const position = () => {
      const rect = input.current?.getBoundingClientRect()
      const panel = popup.current
      if (!rect || !panel) return
      const below = window.innerHeight - rect.bottom - 12
      const above = rect.top - 12
      const height = Math.min(320, Math.max(below, above))
      const top =
        below >= Math.min(240, above)
          ? rect.bottom + 6
          : Math.max(6, rect.top - Math.min(panel.scrollHeight, height) - 6)
      panel.style.setProperty(
        '--select-left',
        Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)) + 'px',
      )
      panel.style.setProperty('--select-top', top + 'px')
      panel.style.setProperty('--select-width', Math.min(rect.width, window.innerWidth - 16) + 'px')
      panel.style.setProperty('--select-height', Math.max(44, height) + 'px')
    }
    popup.current?.showPopover?.()
    position()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open, query])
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
    if (open && active >= 0)
      document.getElementById(listId + '-' + active)?.scrollIntoView({ block: 'nearest' })
  }, [active, open, listId])
  return (
    <div ref={root} className={styles.root + ' ' + className} data-search-select>
      <select
        {...props}
        ref={native}
        className={styles.native}
        tabIndex={-1}
        aria-hidden="true"
        onInvalid={(event) => {
          props.onInvalid?.(event)
          event.preventDefault()
          input.current?.focus()
        }}
      >
        {children}
      </select>
      <input
        ref={input}
        id={inputId}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          open && activeOption && !activeOption.disabled ? listId + '-' + active : undefined
        }
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        aria-describedby={props['aria-describedby']}
        aria-invalid={props['aria-invalid']}
        aria-required={props.required}
        disabled={props.disabled}
        autoComplete="off"
        value={open ? query : chosen?.label || ''}
        placeholder={open ? t(($) => $.picker.searchOptions) : ' '}
        onClick={() => {
          if (!open) show()
        }}
        onBlur={() => close()}
        onChange={(event) => {
          if (!open) show()
          setQuery(event.target.value)
          setActive(-1)
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Escape') {
            if (open) {
              event.preventDefault()
              event.stopPropagation()
              close()
            }
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (!open) show()
            const current = enabled.indexOf(active)
            const next =
              event.key === 'ArrowDown'
                ? (current + 1) % enabled.length
                : (current <= 0 ? enabled.length : current) - 1
            setActive(enabled[next] ?? -1)
          } else if (open && (event.key === 'Home' || event.key === 'End')) {
            event.preventDefault()
            setActive((event.key === 'Home' ? enabled[0] : enabled.at(-1)) ?? -1)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            if (!open) show()
            else if (activeOption) choose(activeOption)
            else if (enabled.length === 1) choose(matches[enabled[0]])
          } else if (event.key === 'Tab') close()
        }}
      />
      <span className={styles.arrow} data-open={open} aria-hidden="true" />
      {open &&
        portalHost &&
        createPortal(
          <div
            ref={popup}
            popover="manual"
            className={styles.popup}
            onPointerDown={(event) => event.preventDefault()}
          >
            <div
              className={styles.options}
              id={listId}
              role="listbox"
              aria-label={props['aria-label'] || t(($) => $.picker.searchOptions)}
            >
              {matches.map((option, index) => (
                <div
                  role="option"
                  id={listId + '-' + index}
                  key={option.value}
                  aria-selected={value === option.value}
                  aria-disabled={option.disabled}
                  data-active={active === index}
                  onPointerMove={() => {
                    if (!option.disabled) setActive(index)
                  }}
                  onClick={() => choose(option)}
                >
                  {option.label}
                  <span aria-hidden="true">{value === option.value ? '✓' : ''}</span>
                </div>
              ))}
              {!matches.length && (
                <p className={styles.empty} role="status">
                  {t(($) => $.picker.noOptions)}
                </p>
              )}
            </div>
          </div>,
          portalHost,
        )}
    </div>
  )
}
