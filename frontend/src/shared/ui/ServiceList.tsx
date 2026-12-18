import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { Button } from './Button'
import { CircleOrbitLoader } from './CircleOrbitLoader'
import { Tooltip } from './tooltip/Tooltip'
import { TrashIcon } from './TrashIcon'
import styles from './ServiceList.module.css'

export function ServiceList({
  children,
  selectionKey,
}: {
  children: ReactNode
  selectionKey?: string
}) {
  const listRef = useRef<HTMLUListElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || selectionKey === undefined) return
    const measure = () => {
      const selected = list.querySelector<HTMLElement>(':scope > li > [data-active]')
      if (!selected) {
        delete list.dataset.selectionReady
        return
      }
      list.style.setProperty('--source-selection-top', selected.offsetTop + 'px')
      list.style.setProperty('--source-selection-height', selected.offsetHeight + 'px')
      if (!list.dataset.selectionReady) {
        // 首次直接定位；后续由同一块底色承接切换，中断时从当前帧反向。
        getComputedStyle(list, '::before').getPropertyValue('transform')
        list.dataset.selectionReady = 'true'
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    for (const row of list.children) observer.observe(row)
    return () => observer.disconnect()
  }, [selectionKey, children])

  return (
    <ul
      className={styles.list}
      ref={listRef}
      data-selection-motion={selectionKey !== undefined || undefined}
    >
      {children}
    </ul>
  )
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
  capabilityLabel,
  address,
  active = false,
  activeLabel,
  activeControl,
  modelWarning = false,
  actions,
  selectionAction,
  confirmation,
  confirming = false,
  inline = false,
}: {
  mark: ReactNode
  name: string
  model: string
  capabilityLabel?: string
  address?: string
  active?: boolean
  activeLabel?: string
  activeControl?: ReactNode
  modelWarning?: boolean
  actions: ReactNode
  selectionAction?: ReactNode
  confirmation?: ReactNode
  confirming?: boolean
  /** 无地址的单行服务：手机端操作留在首行右侧，不单独占底栏 */
  inline?: boolean
}) {
  return (
    <li className={styles.entry}>
      <div
        className={styles.source}
        data-active={active || undefined}
        data-inline={inline || undefined}
      >
        {mark}
        <div className={styles.details}>
          <div className={styles.identity}>
            <OverflowText className={styles.name} text={name} />
            <span className={styles.tag} data-tone={modelWarning ? 'warning' : undefined}>
              <OverflowText className={styles.modelName} text={model} />
            </span>
            {capabilityLabel && (
              <span className={`${styles.tag} ${styles.capabilityTag}`}>{capabilityLabel}</span>
            )}
          </div>
          {address && <OverflowText className={styles.url} text={address} />}
        </div>
        <div className={styles.actionStage} data-confirming={confirming || undefined}>
          <div
            className={styles.actions}
            aria-hidden={confirming || undefined}
            inert={confirming || undefined}
          >
            {selectionAction ? (
              <div className={styles.selectionSwitch} data-active={active || undefined}>
                {activeControl ? (
                  <div
                    className={styles.selectionCurrent}
                    aria-hidden={!active || undefined}
                    inert={!active || undefined}
                  >
                    {activeControl}
                  </div>
                ) : (
                  <span
                    className={`${styles.currentTag} ${styles.selectionCurrent}`}
                    aria-hidden={!active || undefined}
                  >
                    {activeLabel}
                  </span>
                )}
                <div
                  className={styles.selectionAction}
                  aria-hidden={active || undefined}
                  inert={active || undefined}
                >
                  {selectionAction}
                </div>
              </div>
            ) : (
              active &&
              (activeControl ||
                (activeLabel && <span className={styles.currentTag}>{activeLabel}</span>))
            )}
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
  busy = false,
  disabled,
  ...props
}: Omit<
  ComponentProps<typeof Button>,
  'children' | 'className' | 'variant' | 'size' | 'width' | 'shape'
> & {
  action: 'use' | 'disable' | 'delete' | 'check'
  busy?: boolean
}) {
  return (
    <Button
      {...props}
      shape="circle"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${styles.iconAction}${action === 'delete' ? ' ' + styles.deleteAction : ''}`}
    >
      <CircleOrbitLoader busy={busy}>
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
        ) : action === 'delete' ? (
          <TrashIcon
            lidClassName={styles.binLid}
            bodyClassName={styles.binBody}
            accentClassName={styles.iconAccent}
          />
        ) : (
          <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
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
          </svg>
        )}
      </CircleOrbitLoader>
    </Button>
  )
}
