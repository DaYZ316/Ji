import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePresence } from './reveal/usePresence'
import styles from './FieldFeedback.module.css'
import { signalFieldError } from './fieldFeedbackMotion'

/** Places validation feedback in the field it describes, including nested controls. */
export function FieldMessage({
  id,
  children,
  anchor,
  signal,
}: {
  id: string
  children?: ReactNode
  anchor?: RefObject<HTMLInputElement | null> | HTMLInputElement
  signal?: unknown
}) {
  const marker = useRef<HTMLSpanElement>(null)
  const [previous, setPrevious] = useState<ReactNode>(null)
  const [host, setHost] = useState<Element | null>(null)
  const { mounted, closing } = usePresence(!!children, 300)
  if (children && children !== previous) setPrevious(children)
  useLayoutEffect(() => {
    if (!children) return
    const input = anchor && ('current' in anchor ? anchor.current : anchor)
    const scope = marker.current?.closest('form') ?? document
    const control =
      input ??
      Array.from(scope.querySelectorAll('[aria-describedby]')).find((element) =>
        element.getAttribute('aria-describedby')?.split(/\s+/).includes(id),
      )
    setHost(
      control?.closest('[data-floating-field]')?.querySelector('[data-field-feedback]') ?? null,
    )
  }, [anchor, children, id])

  useLayoutEffect(() => {
    const field = host?.closest('[data-floating-field]')
    if (signal && field instanceof HTMLElement) signalFieldError(field)
  }, [host, signal])

  const message = mounted ? (
    <span
      id={id}
      className={styles.message}
      role={closing ? undefined : 'alert'}
      data-field-error={!closing || undefined}
      data-closing={closing || undefined}
      aria-hidden={closing || undefined}
    >
      {children ?? previous}
    </span>
  ) : null
  return (
    <>
      <span ref={marker} hidden />
      {host ? createPortal(message, host) : message}
    </>
  )
}
