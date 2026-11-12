import { useMemo, useState } from 'react'
import { minidenticon } from 'minidenticons'
import styles from './Avatar.module.css'

// Brand-adjacent semantic tones and their deeper derivatives, chosen stably per seed.
const tones = ['primary', 'ai', 'info', 'primary-deep', 'ai-deep', 'info-deep'] as const

function toneFor(seed: string) {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1)
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  return tones[hash % tones.length]
}

export function Avatar({ seed, url }: { seed?: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const value = seed?.trim() || 'ji-default-avatar'
  const defaultUrl = useMemo(
    () => 'data:image/svg+xml;utf8,' + encodeURIComponent(minidenticon(value)),
    [value],
  )
  const tone = useMemo(() => toneFor(value), [value])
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
      data-tone={tone}
      aria-hidden="true"
      ref={(element) => {
        element?.style.setProperty('--avatar-pattern', `url("${defaultUrl}")`)
      }}
    />
  )
}
