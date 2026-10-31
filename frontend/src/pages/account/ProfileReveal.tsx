import { useEffect, useState, type ReactNode } from 'react'
import { Skeleton } from '@/shared/ui/Skeleton'
import styles from './Profile.module.css'

// The placeholder leaves when this slot actually starts entering, including after startup pauses.
export function ProfileReveal({
  children,
  beat,
  shape = 'text',
}: {
  children: ReactNode
  beat?: 2 | 3
  shape?: 'text' | 'circle' | 'rectangle'
}) {
  const [entered, setEntered] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    function update() {
      if (motion.matches) setEntered(true)
    }
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])
  return (
    <div className={styles.reveal} data-beat={beat}>
      {!entered && (
        <span className={styles.revealPlaceholder}>
          <Skeleton shape={shape} />
        </span>
      )}
      <div
        className={styles.revealContent}
        onAnimationStart={(event) => {
          if (event.target === event.currentTarget) setEntered(true)
        }}
      >
        {children}
      </div>
    </div>
  )
}
