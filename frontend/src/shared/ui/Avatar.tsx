import { useState } from 'react'
import BoringAvatar from 'boring-avatars'
import styles from './Avatar.module.css'

const avatarColors = ['var(--primary)', 'var(--ink)', 'var(--raised)', 'var(--selected)']

export function Avatar({ seed, url }: { seed?: string; url?: string | null }) {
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
    <BoringAvatar
      className={styles.fallback}
      name={seed?.trim() || 'ji-default-avatar'}
      variant="bauhaus"
      colors={avatarColors}
      size="100%"
      aria-hidden="true"
      focusable="false"
    />
  )
}
