import { useLayoutEffect, useRef } from 'react'
import styles from './MacroSplitBar.module.css'

export function MacroSplitBar({
  proteinPct,
  carbsPct,
  fatPct,
  className,
}: {
  proteinPct: number
  carbsPct: number
  fatPct: number
  className?: string
}) {
  const barRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const node = barRef.current
    if (!node) return
    node.style.setProperty('--split-protein', `${proteinPct}%`)
    node.style.setProperty('--split-carbs', `${carbsPct}%`)
    node.style.setProperty('--split-fat', `${fatPct}%`)
  }, [proteinPct, carbsPct, fatPct])

  return (
    <div
      ref={barRef}
      className={className ? `${styles.bar} ${className}` : styles.bar}
      aria-hidden="true"
    >
      {proteinPct > 0 && <div className={styles.protein} />}
      {carbsPct > 0 && <div className={styles.carbs} />}
      {fatPct > 0 && <div className={styles.fat} />}
    </div>
  )
}
