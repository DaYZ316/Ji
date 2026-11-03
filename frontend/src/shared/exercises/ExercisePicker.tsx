import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { getLocale } from '@/shared/i18n/i18n'
import { FloatingField } from '@/shared/ui/FloatingField'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Pagination } from '@/shared/ui/Pagination'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { searchExercises, type ChoicePage, type ExerciseChoice } from './catalog'
import styles from './ExercisePicker.module.css'

export function ExercisePicker({
  onSelect,
  disabled = false,
}: {
  onSelect: (choice: ExerciseChoice) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const [view, setView] = useState('OFFICIAL')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [page, setPage] = useState(0)
  const key = JSON.stringify([view, query, page, locale])
  const [result, setResult] = useState<{
    key: string
    data?: ChoicePage
    error?: ErrorDescription
  }>()
  useErrorNotification('training-exercise-picker', result?.key === key ? result.error : undefined)
  useEffect(() => {
    const controller = new AbortController()
    searchExercises(query, view, page, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ key, error: describeError(error) })
      })
    return () => controller.abort()
  }, [query, view, page, key])
  const data = result?.key === key ? result.data : undefined
  function search(event: FormEvent) {
    event.preventDefault()
    setQuery(draft.trim())
    setPage(0)
  }
  return (
    <div className={styles.picker} lang="zh-CN">
      <SegmentedControl
        label={t(($) => $.selectExercise)}
        value={view}
        options={[
          { value: 'OFFICIAL', label: t(($) => $.sourceOfficial) },
          { value: 'MINE', label: t(($) => $.sourceMine) },
          { value: 'FAVORITES', label: t(($) => $.sourceFavorites) },
        ]}
        onChange={(value) => {
          setView(value)
          setPage(0)
        }}
      />
      <form className={styles.search} onSubmit={search}>
        <FloatingField label={t(($) => $.search)}>
          <input maxLength={128} value={draft} onChange={(event) => setDraft(event.target.value)} />
        </FloatingField>
        <button type="submit">{t(($) => $.search)}</button>
      </form>
      {!data && !result?.error && <LoadingState label={t(($) => $.searching)} />}
      {data && (
        <ul className={styles.results}>
          {data.items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.name}</strong>
                {item.provenance && <span>{t(($) => $.copied)}</span>}
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(item)}
                aria-label={t(($) => $.choose) + ' ' + item.name}
              >
                {t(($) => $.choose)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {data?.items.length === 0 && <p>{t(($) => $.noResults)}</p>}
      {data && (
        <Pagination
          page={page}
          totalPages={data.totalPages}
          onPageChange={setPage}
          label={t(($) => $.selectExercise)}
        />
      )}
    </div>
  )
}
