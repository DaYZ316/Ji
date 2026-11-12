import styles from './AiSettings.module.css'

export function AiSourceIcon({ action }: { action: 'use' | 'delete' }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
      {action === 'use' ? (
        <>
          <path
            fill="currentColor"
            d="M47 13h13a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H47a3 3 0 0 1 0-6h13a2 2 0 0 0 2-2V21a2 2 0 0 0-2-2H47a3 3 0 0 1 0-6Z"
          />
          <path
            className={`${styles.useArrow} ${styles.iconAccent}`}
            fill="currentColor"
            d="M10 36h28.3l-8.1-8.1a4 4 0 0 1 5.6-5.6l15 14.9a4 4 0 0 1 0 5.6l-15 14.9a4 4 0 0 1-5.6-5.6l8.1-8.1H10a4 4 0 0 1 0-8Z"
          />
        </>
      ) : (
        <>
          <path
            className={styles.binBody}
            fill="currentColor"
            fillRule="evenodd"
            d="m20 30 3.2 34a7 7 0 0 0 7 6h19.6a7 7 0 0 0 7-6L60 30H20Zm13 8a3 3 0 0 0-3 3v17a3 3 0 0 0 6 0V41a3 3 0 0 0-3-3Zm14 0a3 3 0 0 0-3 3v17a3 3 0 0 0 6 0V41a3 3 0 0 0-3-3Z"
          />
          <path
            className={`${styles.binLid} ${styles.iconAccent}`}
            fill="currentColor"
            fillRule="evenodd"
            d="M31 10a6 6 0 0 0-6 6v5h-7a4 4 0 0 0 0 8h44a4 4 0 0 0 0-8h-7v-5a6 6 0 0 0-6-6H31Zm0 6h18v5H31v-5Z"
          />
        </>
      )}
    </svg>
  )
}
