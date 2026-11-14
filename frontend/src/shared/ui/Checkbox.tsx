import { type ComponentProps, type ReactNode, useId } from 'react'
import styles from './Checkbox.module.css'

type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'children'> & {
  children: ReactNode
}

export function Checkbox({ children, className, ...props }: CheckboxProps) {
  const filterId = useId()

  return (
    <label className={`${styles.checkbox}${className ? ' ' + className : ''}`}>
      <input {...props} className={styles.input} type="checkbox" />
      <span className={styles.control} aria-hidden="true">
        <svg className={styles.fluid} viewBox="-24 -24 72 72">
          <defs>
            <filter
              id={filterId}
              x="-100%"
              y="-100%"
              width="300%"
              height="300%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="1.8" result="blur" />
              <feColorMatrix
                in="blur"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"
              />
            </filter>
          </defs>
          <g filter={`url(#${filterId})`}>
            <circle className={styles.fill} cx="12" cy="12" r="11" />
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <g key={angle} transform={`rotate(${angle} 12 12)`}>
                <circle className={styles.droplet} cx="12" cy="12" r="3" />
              </g>
            ))}
          </g>
        </svg>
        <svg className={styles.mark} viewBox="0 0 20 20" fill="none">
          <path d="m5 10 3.25 3.25L15 6.5" pathLength="1" />
        </svg>
      </span>
      <span className={styles.label}>
        <span className={styles.text}>{children}</span>
      </span>
    </label>
  )
}
