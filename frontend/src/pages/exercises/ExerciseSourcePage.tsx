import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { ButtonLink } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useExerciseResource } from '@/shared/exercises/useExerciseResource'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from '@/shared/exercises/ExerciseDetail.module.css'

export function ExerciseSourcePage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('training')
  const reveal = useReveal<HTMLElement>()
  const linkReveal = useReveal<HTMLAnchorElement>(true)
  const { data, error } = useExerciseResource<{ id: string; name: string; status: string }>(
    '/api/v1/exercises/' + encodeURIComponent(id) + '/source',
  )
  return (
    <Shell wide contentLang="zh-CN">
      <article className={styles.detail}>
        <Link to={'/exercises/' + id}>{t(($) => $.sourceBack)}</Link>
        {!data && !error && <LoadingState label={t(($) => $.searching)} />}
        {data && (
          <>
            <h1 ref={reveal}>{data.name}</h1>
            {data.status === 'ACTIVE' ? (
              <ButtonLink ref={linkReveal} variant="primary" to={'/exercises/' + data.id}>
                {t(($) => $.source)}
              </ButtonLink>
            ) : (
              <p ref={reveal}>{t(($) => $.sourceArchived)}</p>
            )}
          </>
        )}
      </article>
    </Shell>
  )
}
