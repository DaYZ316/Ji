import { useEffect, useState } from 'react'
import styles from './Avatar.module.css'

export function Avatar({ name, url }: { name: string; url?: string | null }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  return url && !failed ? (
    <img
      className={styles.image}
      src={url}
      alt=""
      onError={() => setFailed(true)}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span aria-hidden="true">{Array.from(name)[0]?.toUpperCase() || '迹'}</span>
  )
}
