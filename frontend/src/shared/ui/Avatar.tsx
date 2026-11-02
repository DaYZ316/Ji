import { useState } from 'react'
import styles from './Avatar.module.css'

const tones = [styles.tone1, styles.tone2, styles.tone3, styles.tone4, styles.tone5, styles.tone6]

function hash(text: string) {
  let value = 2166136261
  for (const char of text) value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619)
  return value >>> 0
}

/** Local default avatar: bold initial on a soft tone picked deterministically from the name. */
function InitialAvatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '迹'
  const tone = tones[hash(name || initial) % tones.length]
  return (
    <svg className={`${styles.initial} ${tone}`} viewBox="0 0 40 40" aria-hidden="true">
      <circle className={styles.initialGround} cx="20" cy="20" r="20" />
      <text className={styles.initialText} x="20" y="20">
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
