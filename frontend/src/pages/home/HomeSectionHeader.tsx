import type { ReactNode, Ref } from 'react'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { type HeadingSegment, RollingNumber, SplitHeading } from './HomeMotion'
import styles from './HomeSectionHeader.module.css'

export type HomeSectionHeaderProps = {
  step: number
  total?: number
  label: string
  headingId: string
  headingSegments: readonly HeadingSegment[]
  headingBaseDelay?: number
  headingStepMs?: number
  headingMaxSpanMs?: number
  description: string
  revealed: boolean
  headerRef?: Ref<HTMLElement>
  align?: 'left' | 'center'
  size?: 'default' | 'display'
  icon?: ReactNode
  aside?: ReactNode
  children?: ReactNode
  className?: string
}

/**
 * Unified ordinal section header for landing-page capability modules (01-04),
 * pairing Welcome-style slanted kinetic numerals with a segmented track ruler.
 */
export function HomeSectionHeader({
  step,
  total = 4,
  label,
  headingId,
  headingSegments,
  headingBaseDelay = 80,
  headingStepMs = 30,
  headingMaxSpanMs = 460,
  description,
  revealed,
  headerRef,
  align = 'left',
  size = 'default',
  icon,
  aside,
  children,
  className,
}: HomeSectionHeaderProps) {
  const indexText = String(step).padStart(2, '0')
  const totalText = String(total).padStart(2, '0')
  const segmentIndices = Array.from({ length: total }, (_, idx) => idx + 1)

  return (
    <header
      ref={headerRef}
      className={`${styles.root}${className ? ` ${className}` : ''}`}
      data-align={align}
      data-size={size}
      data-has-aside={aside && align !== 'center' ? 'true' : undefined}
      data-revealed={revealed ? 'true' : undefined}
    >
      <div className={styles.copy}>
        <div className={styles.kicker}>
          <div className={styles.kickerRow}>
            <span className={styles.ordinal}>
              <span className={styles.index}>
                <RollingNumber
                  value={indexText}
                  active={revealed}
                  delay={30}
                  duration={520}
                  spin={false}
                />
              </span>
              <span className={styles.total}>/ {totalText}</span>
            </span>
            <span className={styles.divider} aria-hidden="true" />
            <span className={styles.meta}>
              {icon ? <span className={styles.icon}>{icon}</span> : null}
              <span className={styles.label}>{label}</span>
            </span>
          </div>

          <span className={styles.progressRail} aria-hidden="true">
            {segmentIndices.map((index) => {
              const state = index < step ? 'passed' : index === step ? 'active' : 'upcoming'
              return <span key={index} className={styles.progressSegment} data-state={state} />
            })}
          </span>
        </div>

        <SplitHeading
          as="h2"
          id={headingId}
          className={styles.heading}
          active={revealed}
          baseDelay={headingBaseDelay}
          stepMs={headingStepMs}
          maxSpanMs={headingMaxSpanMs}
          segments={headingSegments}
        />

        <p className={styles.description}>
          <GlossaryText text={description} />
        </p>

        {children ? <div className={styles.extra}>{children}</div> : null}
      </div>

      {aside ? <div className={styles.aside}>{aside}</div> : null}
    </header>
  )
}
