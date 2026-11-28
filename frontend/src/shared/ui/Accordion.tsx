import { type ReactNode, useId, useState } from 'react'
import styles from './Accordion.module.css'

export type AccordionItem = {
  id: string
  title: ReactNode
  content: ReactNode
}

type AccordionProps = {
  items: readonly AccordionItem[]
  defaultOpenIds?: readonly string[]
  multiple?: boolean
  headingLevel?: 'h2' | 'h3' | 'h4'
  size?: 'md' | 'lg'
  className?: string
}

/** 可访问的折叠手风琴组件，提供成对平滑展开与收起动画。 */
export function Accordion({
  items,
  defaultOpenIds = [],
  multiple = true,
  headingLevel = 'h3',
  size = 'md',
  className,
}: AccordionProps) {
  const idPrefix = useId()
  const [openIds, setOpenIds] = useState<string[]>(() => [...defaultOpenIds])
  const Heading = headingLevel

  function toggle(id: string) {
    setOpenIds((prev) => {
      const exists = prev.includes(id)
      if (multiple) {
        return exists ? prev.filter((item) => item !== id) : [...prev, id]
      }
      return exists ? [] : [id]
    })
  }

  return (
    <div className={className ? `${styles.root} ${className}` : styles.root} data-size={size}>
      {items.map((item, index) => {
        const open = openIds.includes(item.id)
        const triggerId = `${idPrefix}-trigger-${index}`
        const panelId = `${idPrefix}-panel-${index}`
        return (
          <div key={item.id} className={styles.item} data-open={open || undefined}>
            <Heading className={styles.heading}>
              <button
                id={triggerId}
                type="button"
                className={styles.trigger}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
              >
                <span>{item.title}</span>
                <span className={styles.toggle} aria-hidden="true">
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  >
                    <path d="M8 3.5v9M3.5 8h9" />
                  </svg>
                </span>
              </button>
            </Heading>
            <div
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              className={styles.body}
              data-open={open || undefined}
              inert={!open || undefined}
            >
              <div className={styles.bodyInner}>
                <div className={styles.content}>
                  {typeof item.content === 'string' ? <p>{item.content}</p> : item.content}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
