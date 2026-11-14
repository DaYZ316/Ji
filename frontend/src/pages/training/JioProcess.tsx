import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react'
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
  const [manual, setManual] = useState<{ open: boolean; running: boolean }>()
  const id = useId()
  const content = useRef<HTMLDivElement>(null)
  const [empty, setEmpty] = useState(false)
  const manualOpen =
    appearance === 'reading' && manual?.running !== running ? undefined : manual?.open
  const open =
    !empty &&
    (manualOpen ??
      (appearance === 'reading' ? running : !historical && expand && (running || !autoCollapse)))
  useLayoutEffect(() => {
    const node = content.current
    if (!node) return
    const update = () => {
      setEmpty(![...node.children].some((child) => child.getBoundingClientRect().height > 0))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <section
      className={styles.process}
      data-appearance={appearance}
      data-running={running || undefined}
    >
      {empty ? (
        <div className={styles.trigger}>
          <span data-running-text={(running && appearance !== 'reading') || undefined}>
            {title}
          </span>
          {running && <span className={styles.dot} aria-hidden="true" />}
        </div>
      ) : (
        <Button
          className={styles.trigger}
          motion="rise"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setManual({ open: !open, running })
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
          <span data-running-text={(running && appearance !== 'reading') || undefined}>
            {title}
          </span>
          {running && <span className={styles.dot} aria-hidden="true" />}
        </Button>
      )}
      <div className={styles.disclosure} data-open={open} onTransitionEnd={onProgress}>
        <div className={styles.clip}>
          <div ref={content} id={id} className={styles.content} inert={!open} aria-hidden={!open}>
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}
