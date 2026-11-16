import { Link } from 'react-router'
import { ArrowIcon } from './ArrowIcon'
import styles from './BackLink.module.css'

function Arrow({ className }: { className: string }) {
  return (
    <ArrowIcon direction="left" className={className} viewBox="0 0 16 16">
      <path
        d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </ArrowIcon>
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
      <Arrow className={styles.arrow} />
      <span>{label}</span>
    </Link>
  )
}
