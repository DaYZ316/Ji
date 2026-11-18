import type { ComponentProps, FocusEvent, PointerEvent } from 'react'
import { Link } from 'react-router'
import styles from './Button.module.css'

type ButtonMotion = 'expand' | 'rise' | 'sweep' | 'drop' | 'fade'

function setPointerOrigin(event: PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--button-hover-x', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--button-hover-y', `${event.clientY - rect.top}px`)
}

function setFocusOrigin(event: FocusEvent<HTMLElement>) {
  if (event.currentTarget.matches(':focus-visible')) {
    event.currentTarget.style.setProperty('--button-hover-x', '50%')
    event.currentTarget.style.setProperty('--button-hover-y', '50%')
  }
}

export function Button({
  motion = 'expand',
  type = 'button',
  className,
  onPointerEnter,
  onFocus,
  ...props
}: ComponentProps<'button'> & { motion?: ButtonMotion }) {
  return (
    <button
      {...props}
      type={type}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-button-motion={motion}
      onPointerEnter={(event) => {
        setPointerOrigin(event)
        onPointerEnter?.(event)
      }}
      onFocus={(event) => {
        setFocusOrigin(event)
        onFocus?.(event)
      }}
    />
  )
}

export function ButtonLink({
  motion = 'expand',
  className,
  onPointerEnter,
  onFocus,
  ...props
}: ComponentProps<typeof Link> & { motion?: ButtonMotion }) {
  return (
    <Link
      {...props}
      className={`${styles.button} button${className ? ' ' + className : ''}`}
      data-button-motion={motion}
      onPointerEnter={(event) => {
        setPointerOrigin(event)
        onPointerEnter?.(event)
      }}
      onFocus={(event) => {
        setFocusOrigin(event)
        onFocus?.(event)
      }}
    />
  )
}
