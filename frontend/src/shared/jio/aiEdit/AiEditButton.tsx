import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { type AiEditTargetType } from './api'
import { useAiEdit } from './context'
import styles from './AiEditButton.module.css'

export function AiEditButton({
  targetType,
  targetId,
  targetName,
  timeZone,
  variant = 'pill',
  size = 'sm',
  disabled = false,
  className,
  label,
}: {
  targetType: AiEditTargetType
  targetId?: string | null
  targetName: string
  timeZone?: string
  variant?: 'pill' | 'icon'
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
  label?: string
}) {
  const { t } = useTranslation('jio')
  const jio = useJio()
  const aiEdit = useAiEdit()
  const buttonRef = useRef<HTMLButtonElement>(null)

  const enabled = jio.fastAiEnabled ?? jio.aiEnabled
  if (!enabled) return null

  const pending = aiEdit.getPendingFor(targetType, targetId)
  const isActive =
    aiEdit.open &&
    (aiEdit.proposal?.targetType ?? aiEdit.target?.targetType) === targetType &&
    (aiEdit.proposal?.targetId ?? aiEdit.target?.targetId ?? null) === (targetId ?? null)
  const textLabel = label ?? t(($) => $.aiEdit.button)
  const fullLabel = pending ? `${textLabel} (${t(($) => $.aiEdit.pendingShort)})` : textLabel

  const handleClick = () => {
    if (isActive) {
      aiEdit.closeDialog()
      return
    }
    aiEdit.openForTarget({
      targetType,
      targetId: targetId ?? null,
      targetName,
      timeZone,
      anchorEl: buttonRef.current,
    })
  }

  if (variant === 'icon') {
    return (
      <Tooltip content={fullLabel}>
        <Button
          ref={buttonRef}
          type="button"
          variant="ghost"
          shape="circle"
          size="sm"
          disabled={disabled}
          aria-label={fullLabel}
          aria-expanded={isActive}
          data-ai-edit-active={isActive || undefined}
          className={`${styles.iconOnly}${className ? ' ' + className : ''}`}
          onClick={handleClick}
        >
          <JioIcon
            state={pending?.status === 'GENERATING' ? 'thinking' : 'idle'}
            className={styles.mark}
          />
        </Button>
      </Tooltip>
    )
  }

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="brand-outline"
      size={size}
      width="compact"
      motion="rise"
      disabled={disabled}
      aria-expanded={isActive}
      data-ai-edit-active={isActive || undefined}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      onClick={handleClick}
    >
      <JioIcon
        state={pending?.status === 'GENERATING' ? 'thinking' : 'idle'}
        className={styles.mark}
      />
      <span>{textLabel}</span>
      {pending && <span className={styles.pendingBadge}>{t(($) => $.aiEdit.pendingShort)}</span>}
    </Button>
  )
}
