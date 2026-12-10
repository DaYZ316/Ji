import { Link } from 'react-router'
import { useBackClick } from '@/shared/lib/backNavigation'
import { ArrowButtonContent } from './ArrowButtonContent'
import styles from './BackLink.module.css'

function Content({ label }: { label: string }) {
  return (
    <ArrowButtonContent
      direction="left"
      label={label}
      iconClassName={styles.arrow}
      viewBox="0 0 16 16"
    >
      <path
        d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </ArrowButtonContent>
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
  const handleClick = useBackClick()
  return (
    <Link
      className={`${styles.back}${className ? ' ' + className : ''}`}
      to={to}
      onClick={handleClick}
      data-navigate-back=""
      data-touch-hover-action=""
    >
      <Content label={label} />
    </Link>
  )
}
