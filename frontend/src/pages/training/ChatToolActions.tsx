import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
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

  function handleNavigate() {
    if (window.matchMedia('(max-width: 1099px)').matches) jio.close()
    else if (jio.displayMode === 'expanded') jio.setDisplayMode('docked')
  }

  return (
    <div className={styles.actions}>
      {actions.map((action) => (
        <Link
          key={action.id}
          to={action.destination}
          className={styles.actionLink}
          onClick={handleNavigate}
        >
          <span className={styles.label}>{action.label || t(($) => $.toolOpen)}</span>
          <ArrowIcon direction="up-right" className={styles.arrow} />
        </Link>
      ))}
    </div>
  )
}
