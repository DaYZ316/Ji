import {Link} from 'react-router'
import styles from './BackLink.module.css'

function Arrow({className}: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

// In-page Back capsule shared by training and exercise details.
export function BackLink({
                           to,
                           label,
                           className,
                         }: {
  to: string
  label: string
  className?: string
}) {
  return (
    <Link className={`${styles.back}${className ? ' ' + className : ''}`} to={to}>
      <Arrow className={styles.arrow}/>
      <span className={styles.text}>{label}</span>
      <Arrow className={styles.arrowNext}/>
    </Link>
  )
}
