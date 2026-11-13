import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useTrainingResource } from './useTrainingResource'
import { type Plan, planPath } from './api'
import { PlanEditor } from './PlanEditor'
import { AiPlanBuilder } from './AiPlanBuilder'
import { BackLink } from '@/shared/ui/BackLink'
import styles from './Training.module.css'

export function PlanEditorPage() {
  const { id } = useParams()
  const { t } = useTranslation('training')
  const [params] = useSearchParams()
  const startsWithAi = params.get('method') === 'ai'
  const [method, setMethod] = useState(startsWithAi ? 'ai' : 'manual')
  const [aiOpened, setAiOpened] = useState(startsWithAi)
  return (
    <Shell wide contentLang="zh-CN">
      {id ? (
        <ExistingEditor id={id} />
      ) : (
        <>
          <PageHeader
            back={<BackLink to="/training" label={t(($) => $.back)} />}
            title={t(($) => $.newPlan)}
            description={
              method === 'ai' ? t(($) => $.ai.description) : t(($) => $.manualDescription)
            }
            actions={
              <div className={styles.methodSwitch}>
                <SegmentedControl
                  label={t(($) => $.ai.method)}
                  value={method}
                  options={[
                    { value: 'manual', label: t(($) => $.ai.manual) },
                    { value: 'ai', label: t(($) => $.ai.title) },
                  ]}
                  onChange={(value) => {
                    setMethod(value)
                    if (value === 'ai') setAiOpened(true)
                  }}
                />
              </div>
            }
          />
          <section className={styles.methodPanel} data-method="manual" hidden={method !== 'manual'}>
            <PlanEditor
              initial={{ id: '', name: '', notes: '', version: 0, updatedAt: '', exercises: [] }}
            />
          </section>
          {aiOpened && (
            <section className={styles.methodPanel} data-method="ai" hidden={method !== 'ai'}>
              <AiPlanBuilder active={method === 'ai'} />
            </section>
          )}
        </>
      )}
    </Shell>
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
