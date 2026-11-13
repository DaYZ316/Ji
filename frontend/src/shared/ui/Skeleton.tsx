import type {ReactNode} from 'react'
import styles from './Skeleton.module.css'

export function Skeleton({shape = 'text'}: { shape?: 'text' | 'circle' | 'rectangle' }) {
  return <span aria-hidden="true" className={`${styles.skeleton} ${styles[shape]}`}/>
}

export function LoadingRegion({
                                pending,
                                refreshing = false,
                                label,
                                fallback,
                                children,
                              }: {
  pending: boolean
  refreshing?: boolean
  label: string
  fallback: ReactNode
  children?: ReactNode
}) {
  return (
    <div aria-busy={pending || refreshing}>
      {(pending || refreshing) && (
        <span className={styles.srOnly} role="status">
          {label}
        </span>
      )}
      {pending ? fallback : children}
    </div>
  )
}

export function ContentSkeleton({
                                  label,
                                  variant = 'details',
                                }: {
  label: string
  variant?: 'details' | 'list' | 'editor'
}) {
  return (
    <LoadingRegion
      pending
      label={label}
      fallback={
        <div className={styles[variant]} aria-hidden="true">
          {Array.from({length: variant === 'list' ? 6 : variant === 'editor' ? 5 : 4}, (_, i) => (
            <div className={styles.row} key={i}>
              {variant === 'list' && <Skeleton shape="rectangle"/>}
              <div className={styles.lines}>
                <Skeleton/>
                <Skeleton/>
              </div>
            </div>
          ))}
        </div>
      }
    />
  )
}
