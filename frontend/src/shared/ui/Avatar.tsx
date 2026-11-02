import { useState } from 'react'
import styles from './Avatar.module.css'

/** Local default avatar: handwritten initials with separate Latin and Chinese faces. */
function InitialAvatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '迹'
  const isLatin = /\p{Script=Latin}/u.test(initial)
  return (
    <svg className={styles.initial} viewBox="0 0 40 40" aria-hidden="true">
      <circle className={styles.initialGround} cx="20" cy="20" r="20" />
      <text
        className={isLatin ? `${styles.initialText} ${styles.initialLatin}` : styles.initialText}
        x="20"
        y="20"
      >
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
    <InitialAvatar name={name} />
  )
}
