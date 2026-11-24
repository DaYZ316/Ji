import { useCallback, useLayoutEffect, useRef } from 'react'
import { useRevealState } from '@/shared/ui/reveal/useReveal'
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
  const { ref: revealRef, revealed } = useRevealState<HTMLDivElement>()
  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      barRef.current = node
      return revealRef(node)
    },
    [revealRef],
  )

  useLayoutEffect(() => {
    const node = barRef.current
    if (!node) return
    node.style.setProperty('--split-protein', `${proteinPct}%`)
    node.style.setProperty('--split-carbs', `${carbsPct}%`)
    node.style.setProperty('--split-fat', `${fatPct}%`)
  }, [proteinPct, carbsPct, fatPct])

  return (
    <div
      ref={setRef}
      className={className ? `${styles.bar} ${className}` : styles.bar}
      data-revealed={revealed || undefined}
      aria-hidden="true"
    >
      {proteinPct > 0 && <div className={styles.protein} />}
      {carbsPct > 0 && <div className={styles.carbs} />}
      {fatPct > 0 && <div className={styles.fat} />}
    </div>
  )
}
