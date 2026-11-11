import styles from './AiSettings.module.css'

export function AiSourceIcon({ action }: { action: 'use' | 'edit' | 'delete' }) {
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
      ) : action === 'edit' ? (
        <>
          {/* 复用品牌 ji-edit 图形，内联分组以响应主题和笔尖运动。 */}
          <g className={styles.pencil} fill="currentColor">
            <path
              className={styles.iconAccent}
              d="M55.4 12.7C58.2 9.6 61.7 9.1 64.6 11.8L70.5 17.5C73 19.9 73.2 23.4 70.7 26.1L64.6 32.7C65.1 28.6 63.3 26.5 61.1 24.3L54.6 18.2C52.6 16.4 53.1 15.1 55.4 12.7Z"
            />
            <path d="M52.4 19.2C54.3 17.2 56.8 17 58.9 18.9L64.3 24.1C66.5 26.1 66.7 28.9 64.4 31.2L31.4 63.2C30.6 64 29.6 64.5 28.5 64.3L20.3 60.8C18.4 60.1 17.6 58.5 18.9 56.5 25.3 46.3 41.1 30.7 52.4 19.2Z" />
            <path d="M17.4 58.4C17.7 59.7 18.7 61 20.2 61.7L27.1 64.8C22.2 67.8 15.5 70.6 10.5 71.1 11.9 67.1 14.6 62 17.4 58.4Z" />
          </g>
          <path
            className={`${styles.pencilStroke} ${styles.iconAccent}`}
            fill="currentColor"
            d="M10.4 70C9.8 73.2 14.5 75.1 22.3 73.5 36.2 70.8 50.7 63.4 61.5 62.5 67.5 62 71.7 64.4 72.2 68.7 70.1 65.3 65.6 65 60.8 66.4 48.6 70 36.7 76.1 23.3 77.3 14 78.2 8.7 75.7 10.4 70Z"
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
