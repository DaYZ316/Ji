import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import styles from './TextButton.module.css'

export type TextButtonTone = 'muted' | 'brand' | 'ink' | 'danger'
export type TextButtonSize = 'sm' | 'md'

export type TextButtonAppearanceProps = {
  tone?: TextButtonTone
  size?: TextButtonSize
}

export function TextButton({
  tone = 'muted',
  size = 'md',
  type = 'button',
  className,
  ...props
}: ComponentProps<'button'> & TextButtonAppearanceProps) {
  return (
    <button
      {...props}
      type={type}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-text-button="true"
      data-text-button-tone={tone}
      data-text-button-size={size}
    />
  )
}

export function TextButtonLink({
  tone = 'muted',
  size = 'md',
  className,
  ...props
}: ComponentProps<typeof Link> & TextButtonAppearanceProps) {
  return (
    <Link
      {...props}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-text-button="true"
      data-text-button-tone={tone}
      data-text-button-size={size}
    />
  )
}

export function TextButtonAnchor({
  tone = 'muted',
  size = 'md',
  className,
  ...props
}: ComponentProps<'a'> & TextButtonAppearanceProps) {
  return (
    <a
      {...props}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-text-button="true"
      data-text-button-tone={tone}
      data-text-button-size={size}
    />
  )
}
