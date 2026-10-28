import { useState } from 'react'
import styles from './Avatar.module.css'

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
    <span aria-hidden="true">{Array.from(name)[0]?.toUpperCase() || '迹'}</span>
  )
}
