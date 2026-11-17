import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Button } from './Button'
import { Tooltip } from './tooltip/Tooltip'
import styles from './ServiceList.module.css'

export function ServiceList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>
}

function OverflowText({ text, className }: { text: string; className: string }) {
  const node = useRef<HTMLSpanElement>(null)
  const [truncated, setTruncated] = useState(false)
  useEffect(() => {
    const element = node.current
    if (!element) return
    const update = () => setTruncated(element.scrollWidth > element.clientWidth + 1)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [text, truncated])
  const content = (
    <span ref={node} className={className}>
      {text}
    </span>
  )
  return truncated ? <Tooltip content={text}>{content}</Tooltip> : content
}

export function ServiceListItem({
  mark,
  name,
  model,
  address,
  active = false,
  activeLabel,
  modelWarning = false,
  actions,
  confirmation,
  confirming = false,
}: {
  mark: ReactNode
  name: string
  model: string
  address?: string
  active?: boolean
  activeLabel?: string
  modelWarning?: boolean
  actions: ReactNode
  confirmation?: ReactNode
  confirming?: boolean
}) {
  return (
    <li className={styles.entry}>
      <div className={styles.source} data-active={active || undefined}>
        {mark}
        <div className={styles.details}>
          <div className={styles.identity}>
            <OverflowText className={styles.name} text={name} />
            <span className={styles.tag} data-tone={modelWarning ? 'warning' : undefined}>
              <OverflowText className={styles.modelName} text={model} />
            </span>
          </div>
          {address && <OverflowText className={styles.url} text={address} />}
        </div>
        <div className={styles.actionStage} data-confirming={confirming || undefined}>
          <div
            className={styles.actions}
            aria-hidden={confirming || undefined}
            inert={confirming || undefined}
          >
            {active && activeLabel && <span className={styles.currentTag}>{activeLabel}</span>}
            {actions}
          </div>
          {confirmation && (
            <div
              className={`${styles.actions} ${styles.confirmActions}`}
              role="group"
              aria-label={name}
              aria-hidden={!confirming || undefined}
              inert={!confirming || undefined}
            >
              {confirmation}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export function ServiceIconButton({
  action,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'className'> & {
  action: 'use' | 'disable' | 'delete' | 'check'
}) {
  return (
    <Button
      {...props}
      className={`${styles.iconAction}${action === 'delete' ? ' ' + styles.deleteAction : ''}`}
    >
      {action === 'check' ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path className={styles.iconAccent} d="M5.5 12h3l2-4 3 8 2-4h3" />
        </svg>
      ) : (
        <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
          {action === 'use' || action === 'disable' ? (
            <>
              <path
                fill="currentColor"
                d="M47 13h13a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H47a3 3 0 0 1 0-6h13a2 2 0 0 0 2-2V21a2 2 0 0 0-2-2H47a3 3 0 0 1 0-6Z"
              />
              <g transform={action === 'disable' ? 'translate(61 0) scale(-1 1)' : undefined}>
                <path
                  className={`${styles.useArrow} ${styles.iconAccent}`}
                  fill="currentColor"
                  d="M10 36h28.3l-8.1-8.1a4 4 0 0 1 5.6-5.6l15 14.9a4 4 0 0 1 0 5.6l-15 14.9a4 4 0 0 1-5.6-5.6l8.1-8.1H10a4 4 0 0 1 0-8Z"
                />
              </g>
            </>
          ) : (
            <>
              <path
                className={styles.binBody}
                fill="currentColor"
                fillRule="evenodd"
                d="m20 30 3.2 34a7 7 0 0 0 7 6h19.6a7 7 0 0 0 7-6L60 30H20Zm13 8a3 3 0 0 0-3 3v17a3 3 0 0 0 6 0V41a3 3 0 0 0-3-3Zm14 0a3 3 0 0 0-3 3v17a3 3 0 0 0 6 0V41a3 3 0 0 0-3-3Z"
              />
              <path
                className={`${styles.binLid} ${styles.iconAccent}`}
                fill="currentColor"
                fillRule="evenodd"
                d="M31 10a6 6 0 0 0-6 6v5h-7a4 4 0 0 0 0 8h44a4 4 0 0 0 0-8h-7v-5a6 6 0 0 0-6-6H31Zm0 6h18v5H31v-5Z"
              />
            </>
          )}
        </svg>
      )}
    </Button>
  )
}
