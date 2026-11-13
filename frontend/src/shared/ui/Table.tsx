import type {ReactNode} from 'react'
import styles from './Table.module.css'

/**
 * Management table frame shared by list pages. The exercise browser sets the visual baseline:
 * one surface panel, a quiet column track and 64px rows. Pages keep their own cells and actions.
 */
export function Table({
                        label,
                        className,
                        children,
                      }: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`${styles.frame}${className ? ' ' + className : ''}`}>
      <table>
        <caption className={styles.caption}>{label}</caption>
        {children}
      </table>
    </div>
  )
}
