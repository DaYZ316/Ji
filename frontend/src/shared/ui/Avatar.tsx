import { useState } from 'react'
import styles from './Avatar.module.css'

/** Neutral fallback while the replacement default-avatar style is being selected. */
function DefaultAvatar() {
  return (
    <svg className={styles.fallback} viewBox="0 0 40 40" aria-hidden="true">
      <circle className={styles.ground} cx="20" cy="20" r="20" />
      <circle className={styles.person} cx="20" cy="15" r="5" />
      <path className={styles.person} d="M10 32a10 10 0 0 1 20 0Z" />
    </svg>
  )
}

export function Avatar({ url }: { url?: string | null }) {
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
    <DefaultAvatar />
  )
}
