import { useMemo, useState } from 'react'
import { minidenticon } from 'minidenticons'
import styles from './Avatar.module.css'

export function Avatar({ seed, url }: { seed?: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const defaultUrl = useMemo(
    () =>
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(minidenticon(seed?.trim() || 'ji-default-avatar')),
    [seed],
  )
  return url && url !== failedUrl ? (
    <img
      className={styles.image}
      src={url}
      alt=""
      onError={() => setFailedUrl(url)}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span
      className={styles.fallback}
      aria-hidden="true"
      ref={(element) => {
        element?.style.setProperty('--avatar-pattern', `url("${defaultUrl}")`)
      }}
    />
  )
}
