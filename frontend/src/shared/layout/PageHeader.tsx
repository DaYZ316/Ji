import type { ReactNode } from 'react'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './PageHeader.module.css'

/** 返回、标题与辅助操作分区，标题不受两侧内容宽度影响而偏向一边。 */
export function PageHeader({
  back,
  title,
  description,
  actions,
  compactMobile = false,
}: {
  back: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  compactMobile?: boolean
}) {
  const header = useReveal<HTMLElement>()
  return (
    <header
      ref={header}
      className={styles.header}
      data-actions={!!actions || undefined}
      data-compact-mobile={compactMobile || undefined}
    >
      <div className={styles.back}>{back}</div>
      <div className={styles.title}>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
