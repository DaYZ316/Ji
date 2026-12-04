import type { ComponentProps, FocusEvent, PointerEvent } from 'react'
import { Link } from 'react-router'
import styles from './Button.module.css'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'brand-outline'
  | 'brand-soft'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-soft'

export type ButtonSize = 'sm' | 'md' | 'lg'
export type ButtonWidth = 'default' | 'compact' | 'full' | 'auto'
export type ButtonShape = 'pill' | 'circle'
export type ButtonMotion = 'expand' | 'rise' | 'sweep' | 'drop' | 'fade'

export type ButtonAppearanceProps = {
  variant?: ButtonVariant
  size?: ButtonSize
  width?: ButtonWidth
  shape?: ButtonShape
  motion?: ButtonMotion
}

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
  variant = 'primary',
  size = 'md',
  width = 'default',
  shape = 'pill',
  motion = 'expand',
  type = 'button',
  className,
  onPointerDown,
  onPointerEnter,
  onFocus,
  ...props
}: ComponentProps<'button'> & ButtonAppearanceProps) {
  return (
    <button
      {...props}
      type={type}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-button-variant={variant}
      data-button-size={size}
      data-button-width={width}
      data-button-shape={shape}
      data-button-motion={motion}
      onPointerDown={(event) => {
        setPointerOrigin(event)
        onPointerDown?.(event)
      }}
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
  variant = 'primary',
  size = 'md',
  width = 'default',
  shape = 'pill',
  motion = 'expand',
  className,
  onPointerDown,
  onPointerEnter,
  onFocus,
  ...props
}: ComponentProps<typeof Link> & ButtonAppearanceProps) {
  return (
    <Link
      {...props}
      className={`${styles.button} button${className ? ' ' + className : ''}`}
      data-button-variant={variant}
      data-button-size={size}
      data-button-width={width}
      data-button-shape={shape}
      data-button-motion={motion}
      onPointerDown={(event) => {
        setPointerOrigin(event)
        onPointerDown?.(event)
      }}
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
