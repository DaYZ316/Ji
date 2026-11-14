import type { ComponentProps } from 'react'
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
