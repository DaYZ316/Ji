import { useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { TextButton } from '@/shared/ui/TextButton'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import type { WorkoutSubstituteOption } from './api'
import {
  getAvailableEquipmentFilters,
  getSubstituteBatch,
  orderSubstitutesForFilter,
  SUBSTITUTE_ALL_EQUIPMENT,
} from './substitutePool'
import styles from './WorkoutPage.module.css'

type Props = {
  open: boolean
  sessionKey: string
  loading: boolean
  error?: string
  options: WorkoutSubstituteOption[]
  currentEquipment?: string[]
  onSelect: (option: WorkoutSubstituteOption) => void
  onRetry: () => void
  onClose: () => void
}

function ShuffleIcon({ spinCount }: { spinCount: number }) {
  return (
    <svg
      className={styles.substituteShuffleIcon}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
      data-spin={spinCount > 0 ? String(spinCount % 2) : undefined}
    >
      <path
        d="M13.5 6.5A5.5 5.5 0 0 0 3.7 4.2M2.5 2.5v2.7h2.7M2.5 9.5a5.5 5.5 0 0 0 9.8 2.3M13.5 13.5v-2.7h-2.7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function equipmentLabel(
  code: string,
  t: ReturnType<typeof useTranslation<'training'>>['t'],
): string {
  switch (code) {
    case 'BARBELL':
      return t(($) => $.equipment.BARBELL)
    case 'DUMBBELL':
      return t(($) => $.equipment.DUMBBELL)
    case 'CABLE':
      return t(($) => $.equipment.CABLE)
    case 'SMITH':
      return t(($) => $.equipment.SMITH)
    case 'MACHINE':
      return t(($) => $.equipment.MACHINE)
    case 'BODYWEIGHT':
      return t(($) => $.equipment.BODYWEIGHT)
    case 'KETTLEBELL':
      return t(($) => $.equipment.KETTLEBELL)
    case 'BAND':
      return t(($) => $.equipment.BAND)
    case 'BENCH':
      return t(($) => $.equipment.BENCH)
    case 'PULL_UP_BAR':
      return t(($) => $.equipment.PULL_UP_BAR)
    case 'PARALLETTES':
      return t(($) => $.equipment.PARALLETTES)
    case 'RINGS':
      return t(($) => $.equipment.RINGS)
    case 'SUSPENSION':
      return t(($) => $.equipment.SUSPENSION)
    case 'MEDICINE_BALL':
      return t(($) => $.equipment.MEDICINE_BALL)
    case 'STABILITY_BALL':
      return t(($) => $.equipment.STABILITY_BALL)
    case 'AB_WHEEL':
      return t(($) => $.equipment.AB_WHEEL)
    case 'FOAM_ROLLER':
      return t(($) => $.equipment.FOAM_ROLLER)
    case 'BOX':
      return t(($) => $.equipment.BOX)
    case 'CARDIO_MACHINE':
      return t(($) => $.equipment.CARDIO_MACHINE)
    case 'ROPE':
      return t(($) => $.equipment.ROPE)
    case 'LANDMINE':
      return t(($) => $.equipment.LANDMINE)
    case 'TRAP_BAR':
      return t(($) => $.equipment.TRAP_BAR)
    case 'PLATE':
      return t(($) => $.equipment.PLATE)
    case 'EZ_BAR':
      return t(($) => $.equipment.EZ_BAR)
    case 'OTHER':
      return t(($) => $.equipment.OTHER)
    default:
      return code
  }
}

export function WorkoutSubstitutePanel({
  open,
  sessionKey,
  loading,
  error,
  options,
  currentEquipment,
  onSelect,
  onRetry,
  onClose,
}: Props) {
  const { t } = useTranslation('training')
  const { mounted, closing } = usePresence(open, 240)
  const [selection, setSelection] = useState({
    key: sessionKey,
    equipment: SUBSTITUTE_ALL_EQUIPMENT,
    batchIndex: 0,
    spinCount: 0,
  })

  if (!mounted) {
    return null
  }

  const sameSession = selection.key === sessionKey
  const availableFilters = getAvailableEquipmentFilters(options)
  const rawEquipment = sameSession ? selection.equipment : SUBSTITUTE_ALL_EQUIPMENT
  const activeEquipment =
    rawEquipment === SUBSTITUTE_ALL_EQUIPMENT || availableFilters.includes(rawEquipment)
      ? rawEquipment
      : SUBSTITUTE_ALL_EQUIPMENT
  const batchIndex = sameSession ? selection.batchIndex : 0
  const spinCount = sameSession ? selection.spinCount : 0

  const ordered = orderSubstitutesForFilter(options, currentEquipment, activeEquipment)
  const batch = getSubstituteBatch(ordered, batchIndex)

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  function handleSelectEquipment(code: string) {
    setSelection({
      key: sessionKey,
      equipment: code,
      batchIndex: 0,
      spinCount,
    })
  }

  function handleShuffle() {
    setSelection({
      key: sessionKey,
      equipment: activeEquipment,
      batchIndex: batchIndex + 1,
      spinCount: spinCount + 1,
    })
  }

  function formatLoad(option: WorkoutSubstituteOption): string | null {
    if (option.suggestedWeight !== null && option.suggestedReps !== null) {
      return t(($) => $.inlineAi.substituteTarget, {
        weight: option.suggestedWeight,
        reps: option.suggestedReps,
      })
    }
    if (option.suggestedReps !== null) {
      return t(($) => $.inlineAi.substituteRepsOnly, {
        reps: option.suggestedReps,
      })
    }
    if (option.suggestedWeight !== null) {
      return t(($) => $.inlineAi.substituteWeightOnly, {
        weight: option.suggestedWeight,
      })
    }
    return null
  }

  return (
    <div
      className={styles.substitutePopoverWrap}
      data-closing={closing ? '' : undefined}
      inert={closing}
    >
      <div className={styles.substitutePopoverInner}>
        <section
          className={styles.substitutePopover}
          aria-label={t(($) => $.inlineAi.substituteTitle)}
          onKeyDown={handleKeyDown}
        >
          <div className={styles.substituteHeader}>
            <h3>{t(($) => $.inlineAi.substituteTitle)}</h3>
            <div className={styles.substituteHeaderActions}>
              {!loading && !error && batch.canShuffle && (
                <button type="button" className={styles.substituteShuffle} onClick={handleShuffle}>
                  <ShuffleIcon spinCount={spinCount} />
                  <span>{t(($) => $.inlineAi.substituteShuffle)}</span>
                  <span className={styles.substitutePageIndicator}>
                    {batch.pageIndex + 1}/{batch.totalPages}
                  </span>
                </button>
              )}
              <Button
                variant="ghost"
                size="sm"
                shape="circle"
                aria-label={t(($) => $.inlineAi.closePopover)}
                onClick={onClose}
              >
                <CloseIcon />
              </Button>
            </div>
          </div>

          {!loading && !error && availableFilters.length > 1 && (
            <div
              className={styles.substituteChips}
              role="group"
              aria-label={t(($) => $.inlineAi.substituteFilterLabel)}
            >
              <button
                type="button"
                className={styles.substituteChip}
                data-active={activeEquipment === SUBSTITUTE_ALL_EQUIPMENT ? '' : undefined}
                aria-pressed={activeEquipment === SUBSTITUTE_ALL_EQUIPMENT}
                onClick={() => handleSelectEquipment(SUBSTITUTE_ALL_EQUIPMENT)}
              >
                {t(($) => $.inlineAi.substituteAllEquipment)}
              </button>
              {availableFilters.map((code) => {
                const active = activeEquipment === code
                return (
                  <button
                    key={code}
                    type="button"
                    className={styles.substituteChip}
                    data-active={active ? '' : undefined}
                    aria-pressed={active}
                    onClick={() => handleSelectEquipment(code)}
                  >
                    {equipmentLabel(code, t)}
                  </button>
                )
              })}
            </div>
          )}

          {loading ? (
            <p className={styles.substituteStatus}>{t(($) => $.inlineAi.substituteLoading)}</p>
          ) : batch.items.length > 0 ? (
            <ul className={styles.substituteList}>
              {batch.items.map((option) => {
                const loadLabel = formatLoad(option)
                return (
                  <li key={option.exerciseId}>
                    <button
                      type="button"
                      className={styles.substituteOption}
                      onClick={() => onSelect(option)}
                    >
                      <span className={styles.substituteMain}>
                        <strong>{option.name}</strong>
                        <span className={styles.substituteReason}>{option.reason}</span>
                      </span>
                      {loadLabel && (
                        <span className={styles.substituteLoadGroup}>
                          {option.hasHistory && (
                            <span className={styles.substituteHistoryTag}>
                              {t(($) => $.inlineAi.substituteHistoryBadge)}
                            </span>
                          )}
                          <span className={styles.substituteLoad}>{loadLabel}</span>
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : error ? (
            <div className={styles.substituteStatusRow}>
              <p className={styles.substituteStatus}>{error}</p>
              <TextButton className={styles.substituteRetry} onClick={onRetry}>
                {t(($) => $.inlineAi.substituteRetry)}
              </TextButton>
            </div>
          ) : (
            <p className={styles.substituteStatus}>{t(($) => $.inlineAi.substituteEmpty)}</p>
          )}
        </section>
      </div>
    </div>
  )
}
