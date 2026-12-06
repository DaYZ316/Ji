import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { type AgentTool, readNavigationPayload } from './jioApi'
import styles from './ChatToolActions.module.css'

export function ChatToolActions({ tools }: { tools: AgentTool[] }) {
  const { t } = useTranslation('jio')
  const jio = useJio()

  const actions = tools
    .map((tool) => {
      const payload = readNavigationPayload(tool)
      return payload ? { id: tool.id, ...payload } : undefined
    })
    .filter((item): item is NonNullable<typeof item> => item !== undefined)

  if (!actions.length) return null

  function handleNavigate(event?: MouseEvent<HTMLAnchorElement>) {
    if (
      event &&
      (event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey)
    )
      return
    jio.close()
  }

  return (
    <div className={styles.actions}>
      {actions.map((action) => (
        <ButtonLink
          key={action.id}
          to={action.destination}
          variant="accent"
          size="sm"
          width="auto"
          className={styles.actionLink}
          onClick={handleNavigate}
        >
          <span className={styles.label}>{action.label || t(($) => $.toolOpen)}</span>
          <ArrowIcon direction="up-right" />
        </ButtonLink>
      ))}
    </div>
  )
}
