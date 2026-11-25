import { useTranslation } from 'react-i18next'
import type { ProgressionItem, WeeklyProgressionView } from '@/shared/training/weeklySchedule'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButton } from '@/shared/ui/TextButton'
import styles from './WeeklyProgressionCard.module.css'

type WeeklyProgressionCardProps = {
  progression: WeeklyProgressionView | null | undefined
  applying: boolean
  dismissing: boolean
  onApply: (progression: WeeklyProgressionView) => void
  onDismiss: (progression: WeeklyProgressionView) => void
  compact?: boolean
}

function targetChangeLabel(item: ProgressionItem, kgUnit: string, repsUnit: string): string {
  if (
    item.action === 'INCREASE_WEIGHT' ||
    (item.action === 'DELOAD' && item.suggestedWeight != null)
  ) {
    const from = item.currentWeight != null ? `${item.currentWeight}` : '—'
    const to = item.suggestedWeight != null ? `${item.suggestedWeight}` : '—'
    return `${from} → ${to} ${kgUnit}`
  }
  const from = item.currentReps != null ? `${item.currentReps}` : '—'
  const to = item.suggestedReps != null ? `${item.suggestedReps}` : '—'
  return `${from} → ${to} ${repsUnit}`
}

export function WeeklyProgressionCard({
  progression,
  applying,
  dismissing,
  onApply,
  onDismiss,
  compact = false,
}: WeeklyProgressionCardProps) {
  const { t } = useTranslation('training')

  if (!progression || progression.status !== 'PENDING' || progression.items.length === 0) {
    return null
  }

  const visibleItems = compact ? progression.items.slice(0, 3) : progression.items

  return (
    <aside
      className={styles.card}
      data-compact={compact ? 'true' : undefined}
      aria-label={t(($) => $.weekly.progression.title)}
    >
      <div className={styles.head}>
        <div className={styles.titleGroup}>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>{t(($) => $.weekly.progression.badge)}</span>
            <span className={styles.weekText}>{progression.weekStartDate}</span>
          </div>
          <h3>{t(($) => $.weekly.progression.title)}</h3>
        </div>
        <div className={styles.actions}>
          <LoadingButton
            type="button"
            size="sm"
            width="auto"
            busy={applying}
            busyLabel={t(($) => $.weekly.progression.applying)}
            disabled={applying || dismissing}
            onClick={() => onApply(progression)}
          >
            {t(($) => $.weekly.progression.apply)}
          </LoadingButton>
          <TextButton
            type="button"
            tone="muted"
            size="sm"
            disabled={applying || dismissing}
            onClick={() => onDismiss(progression)}
          >
            {dismissing
              ? t(($) => $.weekly.progression.dismissing)
              : t(($) => $.weekly.progression.dismiss)}
          </TextButton>
        </div>
      </div>

      <ul className={styles.list}>
        {visibleItems.map((item) => (
          <li key={`${item.planId}:${item.exerciseId}`} className={styles.item}>
            <div className={styles.itemMain}>
              <strong className={styles.itemName}>{item.exerciseName}</strong>
              <span className={styles.itemPlan}>{item.planName}</span>
            </div>
            <div className={styles.itemMeta}>
              <span className={styles.diffBadge} data-action={item.action}>
                {targetChangeLabel(
                  item,
                  t(($) => $.kg),
                  t(($) => $.times),
                )}
              </span>
              {item.averageRpe != null && (
                <span className={styles.rpeBadge}>RPE {item.averageRpe.toFixed(1)}</span>
              )}
              {!compact && <span className={styles.reason}>{item.reason}</span>}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
