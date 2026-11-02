import { useState } from 'react'
import styles from './Avatar.module.css'

const center = 20
const radius = 15

function hash(text: string) {
  let value = 2166136261
  for (const char of text) value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619)
  return value >>> 0
}

function point(degrees: number) {
  const radians = ((degrees - 90) * Math.PI) / 180
  return [center + radius * Math.cos(radians), center + radius * Math.sin(radians)] as const
}

/** Local default avatar: slanted initial on a track arc whose angle and length follow the name. */
function TrackAvatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '迹'
  const seed = hash(name || initial)
  const start = seed % 360
  const sweep = 110 + ((seed >>> 9) % 130)
  const [startX, startY] = point(start)
  const [endX, endY] = point(start + sweep)
  return (
    <svg className={styles.track} viewBox="0 0 40 40" aria-hidden="true">
      <circle className={styles.trackGround} cx={center} cy={center} r={center} />
      <circle className={styles.trackLane} cx={center} cy={center} r={radius} />
      <path
        className={styles.trackArc}
        d={`M ${startX} ${startY} A ${radius} ${radius} 0 ${sweep > 180 ? 1 : 0} 1 ${endX} ${endY}`}
      />
      <circle className={styles.trackDot} cx={endX} cy={endY} r="2.25" />
      <text className={styles.trackInitial} x={center} y={center}>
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
    <TrackAvatar name={name} />
  )
}
