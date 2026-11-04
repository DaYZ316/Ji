import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useTrainingResource } from './useTrainingResource'
import { planPath, type Plan } from './api'
import { PlanEditor } from './PlanEditor'
import { AiPlanBuilder } from './AiPlanBuilder'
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
          <section hidden={method !== 'manual'}>
            <PlanEditor
              initial={{ id: '', name: '', notes: '', version: 0, updatedAt: '', exercises: [] }}
            />
          </section>
          {aiOpened && (
            <section hidden={method !== 'ai'}>
              <AiPlanBuilder active={method === 'ai'} />
            </section>
          )}
        </>
      )}
      <Link className={styles.back} to="/training">
        {t(($) => $.back)}
      </Link>
    </Shell>
  )
}
function ExistingEditor({ id }: { id: string }) {
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Plan>(planPath(id))
  return resource.data ? (
    <PlanEditor key={id} initial={resource.data} />
  ) : !resource.loaded ? (
    <LoadingState label={t(($) => $.saving)} />
  ) : null
}
