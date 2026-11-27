import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getLocale } from '@/shared/i18n/i18n'
import styles from './Jio.module.css'

export type TrainingAdvice = {
  conditions?: { key: string; value: string; source: string }[]
  loadPolicies?: {
    exerciseIndex: number
    mode: 'USER_PROVIDED' | 'HISTORY_REFERENCE' | 'SELF_SELECT'
    historyId?: string
    steps?: string
    intensity?: string
    adjustment?: string
  }[]
  claims?: {
    claim: string
    applicability: string
    limitations: string
    sources: {
      id: string
      title: string
      url: string
      author?: string
      publishedDate?: string
      retrievedAt: string
      scope: string
      excerpt: string
    }[]
  }[]
}

export function JioAdvice({ advice }: { advice?: TrainingAdvice | null }) {
  const { t } = useTranslation('jio')
  const zh = getLocale() === 'zh-CN'
  if (!advice) return null
  const defaults = advice.conditions?.filter((condition) => condition.source === 'DEFAULT') ?? []
  return (
    <div>
      {defaults.length > 0 && (
        <p className={styles.muted}>
          {t(($) => $.advice.defaults, {
            values: defaults.map((item) => item.value).join(zh ? '；' : '; '),
          })}
        </p>
      )}
      {advice.loadPolicies?.map((policy) => {
        const selfSelectDetails = [policy.steps, policy.intensity, policy.adjustment]
          .filter(Boolean)
          .join(' ')
        return (
          <p key={policy.exerciseIndex} className={styles.muted}>
            {t(($) => $.advice.exercise, { number: policy.exerciseIndex + 1 })}
            {t(($) => $.advice.modes[policy.mode])}
            {policy.mode === 'HISTORY_REFERENCE' && policy.historyId && (
              <>
                {' '}
                ·{' '}
                <Link to={'/training/workouts/' + encodeURIComponent(policy.historyId)}>
                  {t(($) => $.advice.history)}
                </Link>
              </>
            )}
            {policy.mode === 'SELF_SELECT' &&
              selfSelectDetails &&
              `${zh ? '。' : '. '}${selfSelectDetails}`}
          </p>
        )
      })}
      {advice.claims?.map((claim, index) => (
        <div key={index}>
          <p>{claim.claim}</p>
          <details>
            <summary>{t(($) => $.advice.sources)}</summary>
            <p>{claim.applicability}</p>
            <p className={styles.muted}>{claim.limitations}</p>
            {claim.sources.map((source) => (
              <div key={source.id}>
                <a href={safeSourceUrl(source.url)} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
                <p className={styles.muted}>
                  {[
                    source.author,
                    source.publishedDate,
                    t(($) => $.advice.scopes, { returnObjects: true })[
                      source.scope as 'ABSTRACT' | 'CONTENT_EXTRACT' | 'TRANSCRIPT'
                    ] ?? source.scope,
                    t(($) => $.advice.retrieved, { date: source.retrievedAt }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <blockquote>{source.excerpt}</blockquote>
              </div>
            ))}
          </details>
        </div>
      ))}
    </div>
  )
}

function safeSourceUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}
