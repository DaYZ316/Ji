import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { AddIcon } from '@/shared/ui/AddIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'
import {
  exercisePath,
  exerciseReturn,
  saveExercise,
  type Credit,
  type ExerciseDetail,
  type ExerciseInput,
  type ExerciseTranslation,
  type Media,
  type Metadata,
} from '@/shared/exercises/api'
import { useExerciseMutation, useExerciseResource } from '@/shared/exercises/useExerciseResource'
import styles from './Exercises.module.css'

const emptyCredit: Credit = {
  sourceName: '',
  sourceUrl: '',
  author: '',
  license: '',
  licenseUrl: '',
  changes: '',
}
const blank: ExerciseInput = {
  name: '',
  englishName: '',
  aliases: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  equipment: [],
  category: 'STRENGTH',
  recordType: 'WEIGHT_REPS',
  instructions: '',
  tips: '',
  mistakes: '',
}

export function ExerciseEditorPage({ admin = false }: { admin?: boolean }) {
  return (
    <Shell wide>
      {admin ? (
        <ExerciseAdminGuard>
          <EditorResource admin />
        </ExerciseAdminGuard>
      ) : (
        <EditorResource admin={false} />
      )}
    </Shell>
  )
}
function EditorResource({ admin }: { admin: boolean }) {
  const { t } = useTranslation('exercises')
  const { id } = useParams()
  const [params] = useSearchParams()
  const copy = !admin && !id ? params.get('copy') : null
  const returnTo = exerciseReturn(params.get('returnTo'), admin)
  const { data: metadata, error: metadataError } = useExerciseResource<Metadata>(
    '/api/v1/exercises/metadata',
    getLocale(),
  )
  const { data: source, error } = useExerciseResource<ExerciseDetail>(
    id || copy ? exercisePath(id || copy || '', admin) : undefined,
  )
  const content =
    !metadata || ((id || copy) && !source) ? (
      !error && !metadataError && <ContentSkeleton label={t(($) => $.loading)} variant="editor" />
    ) : (
      <Editor
        key={(id || copy || 'new') + String(admin)}
        id={id}
        admin={admin}
        returnTo={returnTo}
        metadata={metadata}
        source={source}
        copy={copy || undefined}
      />
    )
  return (
    <>
      {admin && <AdminNavigation />}
      {content}
    </>
  )
}

function Editor({
  id,
  admin,
  returnTo,
  metadata,
  source,
  copy,
}: {
  id?: string
  admin: boolean
  returnTo: string
  metadata: Metadata
  source?: ExerciseDetail
  copy?: string
}) {
  const { t } = useTranslation('exercises')
  const navigate = useNavigate()
  const [editorParams] = useSearchParams()
  const requestedField = editorParams.get('field') || ''
  const [section, setSection] = useState(() =>
    admin && requestedField.startsWith('credit.')
      ? 'media'
      : ['instructions', 'tips', 'mistakes'].includes(requestedField)
        ? 'teaching'
        : 'basic',
  )
  useEffect(() => {
    if (!requestedField) return
    const controls = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[name]')
    Array.from(controls)
      .find(
        (node) =>
          node.name ===
          (admin && !requestedField.startsWith('credit.')
            ? 'exercise.' + requestedField
            : requestedField),
      )
      ?.focus()
  }, [requestedField, admin])
  const [input, setInput] = useState<ExerciseInput>(() =>
    source
      ? {
          name: source.name,
          englishName: source.englishName,
          aliases: source.aliases,
          primaryMuscles: source.primaryMuscles,
          secondaryMuscles: source.secondaryMuscles,
          equipment: source.equipment,
          category: source.category,
          recordType: source.recordType,
          instructions: source.instructions,
          tips: source.tips,
          mistakes: source.mistakes,
          copiedFromId: copy,
        }
      : blank,
  )
  const [aliases, setAliases] = useState(input.aliases.join('\n'))
  const [credit, setCredit] = useState(source?.credit || emptyCredit)
  const [media, setMedia] = useState<Media[]>(source?.media || [])
  const [translations, setTranslations] = useState<Record<string, ExerciseTranslation>>(() => ({
    'zh-CN': source?.translations?.['zh-CN'] || {
      name: '',
      instructions: '',
      tips: '',
      mistakes: '',
    },
    en: source?.translations?.en || {
      name: source?.englishName || '',
      instructions: '',
      tips: '',
      mistakes: '',
    },
  }))
  const creditKeys = ['sourceName', 'sourceUrl', 'author', 'license', 'licenseUrl', 'changes']
  const fieldName = (key: string) => (admin ? 'exercise.' + key : key)
  const { busy, fields, run, props, clear, onInvalid, onInput } = useExerciseMutation([
    ...[
      'name',
      'englishName',
      'aliases',
      'primaryMuscles',
      'secondaryMuscles',
      'equipment',
      'category',
      'recordType',
      'instructions',
      'tips',
      'mistakes',
    ].map(fieldName),
    ...(admin
      ? [
          ...creditKeys.map((key) => 'credit.' + key),
          ...media.flatMap((_, index) =>
            ['path', 'caption', ...creditKeys.map((key) => 'credit.' + key)].map(
              (key) => `media[${index}].${key}`,
            ),
          ),
        ]
      : []),
  ])
  const base = admin ? '/admin/exercises' : '/exercises'
  const cancelTo = id ? base + '/' + id + '?returnTo=' + encodeURIComponent(returnTo) : returnTo
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const exercise = {
      ...input,
      aliases: aliases
        .split('\n')
        .map((value) => value.trim())
        .filter(Boolean),
    }
    void run(
      (signal) =>
        saveExercise(exercise, id, admin, credit, media, signal, admin ? translations : undefined),
      (result) => {
        void navigate(base + '/' + result.id + '?returnTo=' + encodeURIComponent(returnTo))
      },
      <LocalizedText ns="exercisesFeedback">{(text) => text(($) => $.saved)}</LocalizedText>,
    )
  }
  const update = <K extends keyof ExerciseInput>(key: K, value: ExerciseInput[K]) => {
    setInput((current) => ({ ...current, [key]: value }))
    if (admin && typeof value === 'string') {
      const language = key === 'englishName' ? 'en' : 'zh-CN'
      const field = key === 'englishName' ? 'name' : key
      if (['name', 'instructions', 'tips', 'mistakes'].includes(field))
        setTranslations((current) => ({
          ...current,
          [language]: { ...current[language], [field]: value },
        }))
    }
  }
  const feedback = (key: string) => <FieldFeedback name={key} error={fields[key]} />
  const creditFields = [
    ['sourceName', t(($) => $.sourceName)],
    ['sourceUrl', t(($) => $.sourceUrl)],
    ['author', t(($) => $.author)],
    ['license', t(($) => $.license)],
    ['licenseUrl', t(($) => $.licenseUrl)],
    ['changes', t(($) => $.changes)],
  ] as const
  return (
    <>
      <Link className={styles.back} to={cancelTo}>
        {t(($) => $.cancel)}
      </Link>
      <div className={styles.heading}>
        <div>
          <h1>
            {id
              ? t(($) => $.editTitle)
              : admin
                ? t(($) => $.createSystem)
                : t(($) => $.createTitle)}
          </h1>
          <p>{admin ? t(($) => $.publishHelp) : t(($) => $.customHelp)}</p>
        </div>
      </div>
      <form
        className={styles.editor}
        onSubmit={submit}
        onInputCapture={onInput}
        onInvalidCapture={(event) => {
          const target = event.target
          if (target instanceof HTMLElement) {
            const panel = target.closest<HTMLElement>('[data-editor-section]')
            if (panel?.dataset.editorSection) setSection(panel.dataset.editorSection)
            requestAnimationFrame(() => target.focus())
          }
          onInvalid(event)
        }}
      >
        <SegmentedControl
          label={t(($) => $.editTitle)}
          value={section}
          options={['basic', 'teaching', ...(admin ? ['translations', 'media'] : [])].map(
            (value) => ({
              value,
              label:
                value === 'basic'
                  ? t(($) => $.basicSection)
                  : value === 'teaching'
                    ? t(($) => $.teachingSection)
                    : value === 'translations'
                      ? t(($) => $.translations)
                      : t(($) => $.attribution),
            }),
          )}
          onChange={(key) => {
            setSection(key)
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLElement>(
                  '[data-editor-section="' +
                    key +
                    '"] input, [data-editor-section="' +
                    key +
                    '"] textarea',
                )
                ?.focus(),
            )
          }}
        />
        <fieldset disabled={busy}>
          <section data-editor-section="basic" hidden={section !== 'basic'}>
            <h2>{t(($) => $.basicSection)}</h2>
            <div className={styles.formGrid}>
              <div data-field>
                <FloatingField label={t(($) => $.name)}>
                  <input
                    {...props(fieldName('name'))}
                    autoFocus
                    required
                    maxLength={100}
                    value={input.name}
                    onChange={(event) => update('name', event.target.value)}
                  />
                </FloatingField>
                {feedback(fieldName('name'))}
              </div>
              <div data-field>
                <FloatingField label={t(($) => $.englishName)}>
                  <input
                    {...props(fieldName('englishName'))}
                    maxLength={160}
                    value={input.englishName}
                    onChange={(event) => update('englishName', event.target.value)}
                  />
                </FloatingField>
                {feedback(fieldName('englishName'))}
              </div>
            </div>
            <h2>{t(($) => $.classificationSection)}</h2>
            <div className={styles.formGrid}>
              {(
                [
                  ['primaryMuscles', t(($) => $.primaryMuscles), metadata.muscles],
                  ['secondaryMuscles', t(($) => $.secondaryMuscles), metadata.muscles],
                  ['equipment', t(($) => $.equipment), metadata.equipment],
                ] as const
              ).map(([key, label, options]) => (
                <div data-field key={key}>
                  <fieldset
                    className={styles.choices}
                    aria-invalid={!!fields[fieldName(key)]}
                    aria-describedby={
                      fields[fieldName(key)] ? 'field-error-' + fieldName(key) : undefined
                    }
                  >
                    <legend>{label}</legend>
                    {Object.entries(options).map(([code, text], index) => (
                      <label key={code}>
                        <input
                          type="checkbox"
                          name={fieldName(key)}
                          checked={input[key].includes(code)}
                          required={
                            key !== 'secondaryMuscles' && input[key].length === 0 && index === 0
                          }
                          onChange={(event) => {
                            clear(fieldName(key))
                            update(
                              key,
                              event.target.checked
                                ? [...input[key], code]
                                : input[key].filter((value) => value !== code),
                            )
                          }}
                        />
                        <span>{text}</span>
                      </label>
                    ))}
                  </fieldset>
                  {feedback(fieldName(key))}
                </div>
              ))}
              <div className={styles.selectStack}>
                {(
                  [
                    ['category', t(($) => $.category), metadata.categories],
                    ['recordType', t(($) => $.recordType), metadata.recordTypes],
                  ] as const
                ).map(([key, label, options]) => (
                  <div data-field key={key}>
                    <FloatingField label={label}>
                      <SearchSelect
                        {...props(fieldName(key))}
                        value={input[key]}
                        onChange={(event) => update(key, event.target.value)}
                      >
                        {Object.entries(options).map(([code, text]) => (
                          <option key={code} value={code}>
                            {text}
                          </option>
                        ))}
                      </SearchSelect>
                    </FloatingField>
                    {feedback(fieldName(key))}
                  </div>
                ))}
              </div>
            </div>
            <p id="exercise-multi-help" className={styles.help}>
              {t(($) => $.multiHelp)}
            </p>
            <p className={styles.help}>{t(($) => $.recordHelp)}</p>
            <div data-field>
              <FloatingField label={t(($) => $.aliases)}>
                <textarea
                  {...props(fieldName('aliases'))}
                  rows={3}
                  value={aliases}
                  onChange={(event) => setAliases(event.target.value)}
                  aria-describedby={
                    fields[fieldName('aliases')]
                      ? 'field-error-' + fieldName('aliases') + ' exercise-alias-help'
                      : 'exercise-alias-help'
                  }
                />
              </FloatingField>
              {feedback(fieldName('aliases'))}
              <small id="exercise-alias-help">{t(($) => $.aliasesHelp)}</small>
            </div>
          </section>
          <section data-editor-section="teaching" hidden={section !== 'teaching'}>
            <h2>{t(($) => $.teachingSection)}</h2>
            <div className={styles.formGrid}>
              {(
                [
                  ['instructions', t(($) => $.instructions), 5000],
                  ['tips', t(($) => $.tips), 3000],
                  ['mistakes', t(($) => $.mistakes), 3000],
                ] as const
              ).map(([key, label, maxLength]) => (
                <div data-field key={key}>
                  <FloatingField label={label}>
                    <textarea
                      {...props(fieldName(key))}
                      rows={6}
                      maxLength={maxLength}
                      value={input[key]}
                      onChange={(event) => update(key, event.target.value)}
                    />
                  </FloatingField>
                  {feedback(fieldName(key))}
                </div>
              ))}
            </div>
            <p className={styles.help}>{t(($) => $.linesHelp)}</p>
          </section>
          {admin && (
            <section data-editor-section="translations" hidden={section !== 'translations'}>
              <h2>{t(($) => $.translations)}</h2>
              <p className={styles.help}>{t(($) => $.translationHelp)}</p>
              {(['zh-CN', 'en'] as const).map((language) => (
                <fieldset key={language}>
                  <legend>{t(($) => $.languages[language])}</legend>
                  <div className={styles.formGrid}>
                    {(
                      [
                        ['name', t(($) => $.localizedName), 160],
                        ['instructions', t(($) => $.instructions), 5000],
                        ['tips', t(($) => $.tips), 3000],
                        ['mistakes', t(($) => $.mistakes), 3000],
                      ] as const
                    ).map(([field, label, maxLength]) => (
                      <FloatingField key={field} label={label}>
                        <textarea
                          name={`translations.${language}.${field}`}
                          lang={language}
                          rows={field === 'name' ? 1 : 5}
                          maxLength={maxLength}
                          value={translations[language][field]}
                          onChange={(event) =>
                            setTranslations((current) => ({
                              ...current,
                              [language]: { ...current[language], [field]: event.target.value },
                            }))
                          }
                        />
                      </FloatingField>
                    ))}
                  </div>
                </fieldset>
              ))}
            </section>
          )}
          {admin && (
            <section data-editor-section="media" hidden={section !== 'media'}>
              <h2>{t(($) => $.attribution)}</h2>
              <div className={styles.formGrid}>
                {creditFields.map(([key, label]) => (
                  <div data-field key={key}>
                    <FloatingField label={label}>
                      <input
                        {...props('credit.' + key)}
                        type={key.endsWith('Url') ? 'url' : 'text'}
                        maxLength={
                          key === 'author'
                            ? 300
                            : key === 'license'
                              ? 120
                              : key === 'sourceName'
                                ? 160
                                : 1000
                        }
                        value={credit[key]}
                        onChange={(event) =>
                          setCredit((current) => ({ ...current, [key]: event.target.value }))
                        }
                      />
                    </FloatingField>
                    {feedback('credit.' + key)}
                  </div>
                ))}
              </div>
              <h2>{t(($) => $.media)}</h2>
              <p className={styles.help}>{t(($) => $.mediaHelp)}</p>
              {media.map((item, index) => (
                <fieldset key={index} className={styles.mediaEditor}>
                  <legend>
                    {t(($) => $.media)} {index + 1}
                  </legend>
                  <div className={styles.formGrid}>
                    <div data-field>
                      <FloatingField label={t(($) => $.mediaPath)}>
                        <input
                          required
                          pattern="/exercise-media/[a-zA-Z0-9/_-]+\.webp"
                          maxLength={300}
                          {...props(`media[${index}].path`)}
                          value={item.path}
                          onChange={(event) =>
                            setMedia((current) =>
                              current.map((m, i) =>
                                i === index ? { ...m, path: event.target.value } : m,
                              ),
                            )
                          }
                        />
                      </FloatingField>
                      {feedback(`media[${index}].path`)}
                    </div>
                    <div data-field>
                      <FloatingField label={t(($) => $.caption)}>
                        <input
                          required
                          maxLength={200}
                          {...props(`media[${index}].caption`)}
                          value={item.caption}
                          onChange={(event) =>
                            setMedia((current) =>
                              current.map((m, i) =>
                                i === index ? { ...m, caption: event.target.value } : m,
                              ),
                            )
                          }
                        />
                      </FloatingField>
                      {feedback(`media[${index}].caption`)}
                    </div>
                    {creditFields.map(([key, label]) => (
                      <div data-field key={key}>
                        <FloatingField label={label}>
                          <input
                            required={key !== 'changes'}
                            type={key.endsWith('Url') ? 'url' : 'text'}
                            maxLength={
                              key === 'author'
                                ? 300
                                : key === 'license'
                                  ? 120
                                  : key === 'sourceName'
                                    ? 160
                                    : 1000
                            }
                            {...props(`media[${index}].credit.${key}`)}
                            value={item.credit[key]}
                            onChange={(event) =>
                              setMedia((current) =>
                                current.map((m, i) =>
                                  i === index
                                    ? { ...m, credit: { ...m.credit, [key]: event.target.value } }
                                    : m,
                                ),
                              )
                            }
                          />
                        </FloatingField>
                        {feedback(`media[${index}].credit.${key}`)}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      clear()
                      setMedia((current) => current.filter((_, i) => i !== index))
                    }}
                  >
                    {t(($) => $.removeMedia)}
                  </button>
                </fieldset>
              ))}
              <button
                type="button"
                className="secondary"
                disabled={media.length >= 8}
                onClick={() =>
                  setMedia((current) => [
                    ...current,
                    { path: '', caption: '', credit: { ...emptyCredit } },
                  ])
                }
              >
                {t(($) => $.addMedia)} <AddIcon />
              </button>
            </section>
          )}
        </fieldset>
        <div className={styles.editorActions}>
          <LoadingButton type="submit" busy={busy} busyLabel={t(($) => $.saving)}>
            {t(($) => $.save)}
          </LoadingButton>
          <Link to={cancelTo}>{t(($) => $.cancel)}</Link>
        </div>
      </form>
    </>
  )
}
