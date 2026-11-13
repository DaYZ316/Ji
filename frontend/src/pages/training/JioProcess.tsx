import { type ReactNode, useId, useState } from 'react'
import { Button } from '@/shared/ui/Button'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import styles from './JioProcess.module.css'

export function JioProcess({
  title,
  running,
  expand,
  children,
  appearance,
  onProgress,
  historical: initialHistorical,
}: {
  title: ReactNode
  running: boolean
  expand: boolean
  children: ReactNode
  appearance?: 'reading'
  onProgress?: () => void
  historical?: boolean
}) {
  const { autoCollapse } = useOutputPreferences()
  const [historical] = useState(initialHistorical ?? !running)
  const [manual, setManual] = useState<boolean>()
  const id = useId()
  const open = manual ?? (!historical && expand && (running || !autoCollapse))
  return (
    <section
      className={styles.process}
      data-appearance={appearance}
      data-running={running || undefined}
    >
      <Button
        className={styles.trigger}
        motion="rise"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setManual(!open)
        }}
      >
        <svg
          className={styles.chevron}
          data-open={open}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="m7 5 5 5-5 5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{title}</span>
        {running && <span className={styles.dot} aria-hidden="true" />}
      </Button>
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
