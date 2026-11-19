import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import styles from './TextButton.module.css'

export function TextButton({ type = 'button', className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      {...props}
      type={type}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-text-button="true"
    />
  )
}

export function TextButtonLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-text-button="true"
    />
  )
}

export function TextButtonAnchor({ className, ...props }: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-text-button="true"
    />
  )
}
