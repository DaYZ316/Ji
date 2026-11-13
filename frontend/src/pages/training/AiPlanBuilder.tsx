import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { JioStart } from './JioStart'
import { JioTask } from './JioTask'
import styles from './AiPlanBuilder.module.css'

export function AiPlanBuilder({ active }: { active: boolean }) {
  const { user } = useCurrentUser()
  return <PlanningAgent key={user?.id ?? 'anonymous'} active={active} userId={user?.id ?? ''} />
}

function PlanningAgent({ active, userId }: { active: boolean; userId: string }) {
  const { t } = useTranslation('training')
  const jio = useJio()
  const key = 'ji:plan-agent:' + userId
  const [taskId, setTaskId] = useState<string | undefined>(() => {
    try {
      return sessionStorage.getItem(key) || undefined
    } catch {
      return undefined
    }
  })

  function select(id: string | undefined) {
    setTaskId(id)
    if (id) jio.select(id)
    try {
      if (id) sessionStorage.setItem(key, id)
      else sessionStorage.removeItem(key)
    } catch {
      /* Persistence is optional. */
    }
  }

  return (
    <>
      {taskId && (
        <div className={styles.toolbar}>
          <Button
            onClick={() => {
              if (window.confirm(t(($) => $.ai.resetConfirm))) select(undefined)
            }}
          >
            {t(($) => $.ai.reset)}
          </Button>
        </div>
      )}
      {taskId ? (
        <JioTask id={taskId} active={active} />
      ) : (
        <JioStart context={{}} initialMessage={t(($) => $.ai.agentStart)} onCreated={select} />
      )}
    </>
  )
}
