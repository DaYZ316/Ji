import type {ComponentProps} from 'react'
import styles from './Button.module.css'

export function Button({
                         motion = 'expand',
                         type = 'button',
                         className,
                         onPointerEnter,
                         onFocus,
                         ...props
                       }: ComponentProps<'button'> & { motion?: 'expand' | 'rise' | 'sweep' }) {
  return (
    <button
      {...props}
      type={type}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      data-button-motion={motion}
      onPointerEnter={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty('--button-hover-x', `${event.clientX - rect.left}px`)
        event.currentTarget.style.setProperty('--button-hover-y', `${event.clientY - rect.top}px`)
        onPointerEnter?.(event)
      }}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) {
          event.currentTarget.style.setProperty('--button-hover-x', '50%')
          event.currentTarget.style.setProperty('--button-hover-y', '50%')
        }
        onFocus?.(event)
      }}
    />
  )
}
