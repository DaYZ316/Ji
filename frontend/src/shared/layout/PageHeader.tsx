import type {ReactNode} from 'react'
import styles from './PageHeader.module.css'

/** 返回、标题与辅助操作分区，标题不受两侧内容宽度影响而偏向一边。 */
export function PageHeader({
                             back,
                             title,
                             description,
                             actions,
                           }: {
  back: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className={styles.header} data-actions={!!actions || undefined}>
      <div className={styles.back}>{back}</div>
      <div className={styles.title}>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
