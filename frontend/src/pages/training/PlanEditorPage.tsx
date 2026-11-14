import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { Button } from '@/shared/ui/Button'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useJio } from '@/shared/jio/context'
import { useTrainingResource } from './useTrainingResource'
import { type Plan, planPath } from './api'
import { PlanEditor } from './PlanEditor'
import { BackLink } from '@/shared/ui/BackLink'
import { showAiPlanEntry } from './aiPlanEntry'
import styles from './Training.module.css'

export function PlanEditorPage() {
  const { id } = useParams()
  const { t } = useTranslation('training')
  return (
    <Shell wide contentLang="zh-CN">
      {id ? (
        <ExistingEditor id={id} />
      ) : (
        <>
          <PageHeader
            back={<BackLink to="/training" label={t(($) => $.back)} />}
            title={t(($) => $.newPlan)}
            description={t(($) => $.manualDescription)}
            actions={showAiPlanEntry ? <AiPlanEntry /> : undefined}
          />
          <PlanEditor
            initial={{ id: '', name: '', notes: '', version: 0, updatedAt: '', exercises: [] }}
          />
        </>
      )}
    </Shell>
  )
}

function AiPlanEntry() {
  const { t } = useTranslation('training')
  const jio = useJio()
  return (
    <Button
      className={styles.aiPlanEntry}
      aria-haspopup="dialog"
      aria-expanded={jio.open}
      aria-controls="jio-panel"
      onClick={() => jio.show()}
    >
      {t(($) => $.ai.title)}
      <span className={styles.aiPlanArrow} aria-hidden="true">
        {[0, 1].map((index) => (
          <svg
            key={index}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M7 17 17 7M7 7h10v10" />
          </svg>
        ))}
      </span>
    </Button>
  )
}

function ExistingEditor({ id }: { id: string }) {
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Plan>(planPath(id))
  return (
    <>
      <PageHeader
        back={<BackLink to="/training" label={t(($) => $.back)} />}
        title={t(($) => $.editPlan)}
        description={t(($) => $.editDescription)}
      />
      {resource.data ? (
        <PlanEditor key={id} initial={resource.data} />
      ) : !resource.loaded ? (
        <ContentSkeleton label={t(($) => $.loadingPlan)} variant="editor" />
      ) : null}
    </>
  )
}
