import type { ComponentProps } from 'react'
import { Button } from './Button'
import styles from './EditIconButton.module.css'

/* 编辑图标按钮：沿用大模型服务页的铅笔图形、橙色笔尖与书写下划线。 */
export function EditIconButton({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      shape="circle"
      {...props}
      className={`${styles.button}${className ? ' ' + className : ''}`}
    >
      <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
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
      </svg>
    </Button>
  )
}
