import { type ReactNode, useId, useState } from 'react'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import styles from './JioProcess.module.css'

export function JioProcess({
  title,
  running,
  expand,
  defaultOpen,
  children,
  variant = 'thought',
  icon,
  collapsible = true,
  onProgress,
  historical: initialHistorical,
}: {
  title: ReactNode
  running: boolean
  expand: boolean
  defaultOpen?: boolean
  children: ReactNode
  variant?: 'thought' | 'card' | 'turn'
  icon?: ReactNode
  collapsible?: boolean
  onProgress?: () => void
  historical?: boolean
}) {
  const { autoCollapse } = useOutputPreferences()
  const [historical] = useState(initialHistorical ?? !running)
  const [manual, setManual] = useState<boolean>()
  const id = useId()
  const autoOpen = defaultOpen ?? (!historical && expand && (running || !autoCollapse))
  const open = collapsible && (manual ?? autoOpen)

  const triggerBody = (
    <>
      {icon && (
        <span className={styles.leadingIcon} aria-hidden="true">
          {icon}
        </span>
      )}
      <span className={styles.title} data-shimmer={running || undefined}>
        {title}
      </span>
      {collapsible && (
        <span className={styles.chevronBox} data-open={open} aria-hidden="true">
          <svg className={styles.chevron} data-open={open} viewBox="0 0 20 20" fill="none">
            <path
              d="m6 8 4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </>
  )

  return (
    <section
      className={styles.process}
      data-variant={variant}
      data-running={running || undefined}
      data-open={open || undefined}
    >
      {collapsible ? (
        <button
          type="button"
          className={styles.trigger}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setManual(!open)
          }}
        >
          {triggerBody}
        </button>
      ) : (
        <div className={styles.trigger}>{triggerBody}</div>
      )}
      <div className={styles.disclosure} data-open={open} onTransitionEnd={onProgress}>
        <div className={styles.clip}>
          <div id={id} className={styles.content} inert={!open} aria-hidden={!open}>
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}
