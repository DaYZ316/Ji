import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { ButtonLink } from '@/shared/ui/Button'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useJio } from '@/shared/jio/context'
import { AiEditButton } from '@/shared/jio/aiEdit/AiEditButton'
import { useTrainingResource } from './useTrainingResource'
import { type Plan, planPath } from './api'
import { PlanEditor } from './PlanEditor'
import { BackLink } from '@/shared/ui/BackLink'
import { showAiPlanEntry } from './aiPlanEntry'
import styles from './PlanEditor.module.css'

export function PlanEditorPage() {
  const { id } = useParams()
  const jio = useJio()
  const { t } = useTranslation('training')
  return (
    <Shell wide hideMobileNavigation disablePullToRefresh>
      {id ? (
        <ExistingEditor id={id} />
      ) : (
        <>
          <PageHeader
            back={<BackLink to="/training" label={t(($) => $.back)} />}
            title={t(($) => $.newPlan)}
            description={t(($) => $.manualDescription)}
            actions={showAiPlanEntry && jio.aiEnabled ? <AiPlanEntry /> : undefined}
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
  return (
    <ButtonLink variant="brand-outline" className={styles.aiPlanEntry} to="/training/plans/ai">
      {t(($) => $.ai.title)}
      <ArrowIcon direction="up-right" />
    </ButtonLink>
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
        actions={
          resource.data ? (
            <AiEditButton
              targetType="TRAINING_PLAN"
              targetId={resource.data.id}
              targetName={resource.data.name}
            />
          ) : undefined
        }
      />
      {resource.data ? (
        <PlanEditor key={`${id}:${resource.data.version}`} initial={resource.data} />
      ) : !resource.loaded ? (
        <ContentSkeleton label={t(($) => $.loadingPlan)} variant="editor" />
      ) : null}
    </>
  )
}
