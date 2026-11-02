import { useState } from 'react'
import styles from './Avatar.module.css'

/**
 * Local default avatar: a "sprint" initial in brand orange — forward-leaning heavy glyph,
 * an outlined after-image trailing behind it and three speed streaks of decreasing length.
 */
function SprintAvatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '迹'
  return (
    <svg className={styles.sprint} viewBox="0 0 40 40" aria-hidden="true">
      <circle className={styles.sprintGround} cx="20" cy="20" r="20" />
      <path className={styles.sprintStreak} d="M5 15.5h6M3.5 20h5.5M6 24.5h3.5" />
      <text className={styles.sprintEcho} x="19" y="20.5">
        {initial}
      </text>
      <text className={styles.sprintInitial} x="22" y="20">
        {initial}
      </text>
    </svg>
  )
}

export function Avatar({ name, url }: { name: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  return url && url !== failedUrl ? (
    <img
      className={styles.image}
      src={url}
      alt=""
      onError={() => setFailedUrl(url)}
      referrerPolicy="no-referrer"
    />
  ) : (
    <SprintAvatar name={name} />
  )
}
