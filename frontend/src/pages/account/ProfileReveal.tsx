import {type ReactNode, useContext, useEffect, useState} from 'react'
import {Skeleton} from '@/shared/ui/Skeleton'
import {ProfileEntrance} from './profileEntrance'
import styles from './Profile.module.css'

// The placeholder leaves when this slot actually starts entering, including after startup pauses.
export function ProfileReveal({
                                children,
                                beat,
                                shape = 'text',
                                placeholder,
                              }: {
  children: ReactNode
  beat?: 2 | 3
  shape?: 'text' | 'circle' | 'rectangle'
  placeholder?: ReactNode
}) {
  const ready = useContext(ProfileEntrance)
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
    <div
      className={styles.reveal}
      data-beat={beat}
      data-shape={shape}
      data-ready={ready || undefined}
      aria-busy={!ready}
    >
      {(!ready || !entered) && (
        <span className={styles.revealPlaceholder}>
          {placeholder ?? <Skeleton shape={shape}/>}
        </span>
      )}
      <div
        className={styles.revealContent}
        aria-hidden={!ready || undefined}
        onAnimationStart={(event) => {
          if (event.target === event.currentTarget) setEntered(true)
        }}
      >
        {children}
      </div>
    </div>
  )
}
