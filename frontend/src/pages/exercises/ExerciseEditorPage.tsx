import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { AddIcon } from '@/shared/ui/AddIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { Checkbox } from '@/shared/ui/Checkbox'
import { Button } from '@/shared/ui/Button'
import { type FormEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { BackLink } from '@/shared/ui/BackLink'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'
import {
  type Credit,
  type ExerciseDetail,
  type ExerciseInput,
  exercisePath,
  exerciseReturn,
  type ExerciseTranslation,
  type Media,
  type Metadata,
  saveExercise,
} from '@/shared/exercises/api'
import { useExerciseMutation, useExerciseResource } from '@/shared/exercises/useExerciseResource'
import styles from './ExerciseEditor.module.css'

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
  const editorReveal = useReveal<HTMLFormElement>()
  const panels = useRef<HTMLDivElement>(null)
  const [editorParams] = useSearchParams()
  const requestedField = editorParams.get('field') || ''
  const [section, setSection] = useState(() =>
    admin && requestedField.startsWith('credit.')
      ? 'media'
      : ['instructions', 'tips', 'mistakes'].includes(requestedField)
        ? 'teaching'
        : ['primaryMuscles', 'secondaryMuscles', 'equipment', 'category', 'recordType'].includes(
              requestedField,
            )
          ? 'classification'
          : 'basic',
  )
  useLayoutEffect(() => {
    const container = panels.current
    const active = container?.querySelector<HTMLElement>('[data-editor-section="' + section + '"]')
    if (!container || !active) return
    const measure = () => {
      container.style.setProperty('--editor-panel-height', active.offsetHeight + 'px')
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(active)
    return () => observer.disconnect()
  }, [section])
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
  const sectionOptions = [
    { value: 'basic', label: t(($) => $.basicSection) },
    { value: 'classification', label: t(($) => $.classificationSection) },
    { value: 'teaching', label: t(($) => $.teachingSection) },
    ...(admin
      ? [
          { value: 'translations', label: t(($) => $.translations) },
          { value: 'media', label: t(($) => $.attribution) },
        ]
      : []),
  ]

  function changeSection(key: string) {
    setSection(key)
    requestAnimationFrame(() =>
      panels.current
        ?.querySelector<HTMLElement>('[data-editor-section="' + key + '"] h2')
        ?.focus({ preventScroll: true }),
    )
  }

  return (
    <>
      <PageHeader
        back={<BackLink to={cancelTo} label={t(($) => $.cancel)} />}
        title={
          id ? t(($) => $.editTitle) : admin ? t(($) => $.createSystem) : t(($) => $.createTitle)
        }
        description={admin ? t(($) => $.publishHelp) : t(($) => $.customHelp)}
      />
      <form
        ref={editorReveal}
        className={styles.editor}
        onSubmit={submit}
        onInputCapture={onInput}
        onInvalidCapture={(event) => {
          const target = event.target
          if (
            target instanceof HTMLElement &&
            event.currentTarget.querySelector('input:invalid, select:invalid, textarea:invalid') ===
              target
          ) {
            const panel = target.closest<HTMLElement>('[data-editor-section]')
            if (panel?.dataset.editorSection) setSection(panel.dataset.editorSection)
            requestAnimationFrame(() => target.focus())
          }
          onInvalid(event)
        }}
      >
        <aside className={styles.overview} aria-label={t(($) => $.editor.overview)}>
          <span className={styles.origin}>
            {admin ? t(($) => $.origins.SYSTEM) : t(($) => $.origins.CUSTOM)}
          </span>
          <h2 className={styles.exerciseName}>{input.name.trim() || t(($) => $.editor.unnamed)}</h2>
          {input.englishName.trim() && <p className={styles.englishName}>{input.englishName}</p>}
          <dl className={styles.summary}>
            {(
              [
                [t(($) => $.category), metadata.categories[input.category]],
                [t(($) => $.recordType), metadata.recordTypes[input.recordType]],
                [
                  t(($) => $.primaryMuscles),
                  input.primaryMuscles.map((code) => metadata.muscles[code]).join('、'),
                ],
                [
                  t(($) => $.equipment),
                  input.equipment.map((code) => metadata.equipment[code]).join('、'),
                ],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd data-empty={!value || undefined}>{value || t(($) => $.editor.unselected)}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.overviewHelp}>{t(($) => $.editor.overviewHelp)}</p>
        </aside>
        <div className={styles.workspace}>
          <nav className={styles.navigation} aria-label={t(($) => $.editTitle)}>
            <SegmentedControl
              label={t(($) => $.editTitle)}
              value={section}
              options={sectionOptions}
              onChange={changeSection}
            />
          </nav>
          <fieldset className={styles.formBody} disabled={busy}>
            <div ref={panels} className={styles.panels}>
              <EditorPanel name="basic" active={section === 'basic'}>
                <header className={styles.sectionHeading}>
                  <h2 id="exercise-editor-basic" tabIndex={-1}>
                    {t(($) => $.basicSection)}
                  </h2>
                  <p>{t(($) => $.editor.basicHelp)}</p>
                </header>
                <div className={styles.formGrid}>
                  <div data-field>
                    <FloatingField
                      label={
                        <>
                          {t(($) => $.name)}{' '}
                          <span className={styles.required} aria-hidden="true">
                            *
                          </span>
                        </>
                      }
                    >
                      <input
                        {...props(fieldName('name'))}
                        autoFocus={section === 'basic' && !requestedField}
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
                  <small id="exercise-alias-help" className={styles.fieldHelp}>
                    {t(($) => $.aliasesHelp)}
                  </small>
                </div>
              </EditorPanel>
              <EditorPanel name="classification" active={section === 'classification'}>
                <header className={styles.sectionHeading}>
                  <h2 id="exercise-editor-classification" tabIndex={-1}>
                    {t(($) => $.classificationSection)}
                  </h2>
                  <p id="exercise-multi-help">{t(($) => $.multiHelp)}</p>
                </header>
                <div className={styles.formGrid}>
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
                <div className={styles.choiceGroups}>
                  {(
                    [
                      ['primaryMuscles', t(($) => $.primaryMuscles), metadata.muscles],
                      ['secondaryMuscles', t(($) => $.secondaryMuscles), metadata.muscles],
                      ['equipment', t(($) => $.equipment), metadata.equipment],
                    ] as const
                  ).map(([key, label, options]) => (
                    <div
                      data-field
                      key={key}
                      className={key === 'equipment' ? styles.equipmentGroup : undefined}
                    >
                      <fieldset
                        className={styles.choices}
                        aria-invalid={!!fields[fieldName(key)]}
                        aria-describedby={
                          (fields[fieldName(key)] ? 'field-error-' + fieldName(key) + ' ' : '') +
                          'exercise-multi-help'
                        }
                      >
                        <legend>
                          {label}
                          {key !== 'secondaryMuscles' && (
                            <span className={styles.required} aria-hidden="true">
                              {' '}
                              *
                            </span>
                          )}
                          <span className={styles.choiceCount}>{input[key].length}</span>
                        </legend>
                        <div className={styles.choiceList}>
                          {Object.entries(options).map(([code, text], index) => (
                            <Checkbox
                              key={code}
                              className={styles.choice}
                              name={fieldName(key)}
                              value={code}
                              aria-invalid={!!fields[fieldName(key)]}
                              aria-describedby={
                                fields[fieldName(key)] ? 'field-error-' + fieldName(key) : undefined
                              }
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
                            >
                              {text}
                            </Checkbox>
                          ))}
                        </div>
                      </fieldset>
                      {feedback(fieldName(key))}
                    </div>
                  ))}
                </div>
              </EditorPanel>
              <EditorPanel name="teaching" active={section === 'teaching'}>
                <header className={styles.sectionHeading}>
                  <h2 id="exercise-editor-teaching" tabIndex={-1}>
                    {t(($) => $.teachingSection)}
                  </h2>
                  <p>{t(($) => $.editor.teachingHelp)}</p>
                </header>
                <div className={styles.formGrid}>
                  {(
                    [
                      ['instructions', t(($) => $.instructions), 5000],
                      ['tips', t(($) => $.tips), 3000],
                      ['mistakes', t(($) => $.mistakes), 3000],
                    ] as const
                  ).map(([key, label, maxLength]) => (
                    <div
                      data-field
                      key={key}
                      className={key === 'instructions' ? styles.fullWidth : undefined}
                    >
                      <FloatingField label={label}>
                        <textarea
                          {...props(fieldName(key))}
                          rows={key === 'instructions' ? 7 : 5}
                          maxLength={maxLength}
                          value={input[key]}
                          onChange={(event) => update(key, event.target.value)}
                          aria-describedby={
                            (fields[fieldName(key)] ? 'field-error-' + fieldName(key) + ' ' : '') +
                            'exercise-lines-help'
                          }
                        />
                      </FloatingField>
                      {feedback(fieldName(key))}
                      <small className={styles.characterCount}>
                        {input[key].length} / {maxLength}
                      </small>
                    </div>
                  ))}
                </div>
                <p id="exercise-lines-help" className={styles.help}>
                  {t(($) => $.linesHelp)}
                </p>
              </EditorPanel>
              {admin && (
                <EditorPanel name="translations" active={section === 'translations'}>
                  <h2 id="exercise-editor-translations" tabIndex={-1}>
                    {t(($) => $.translations)}
                  </h2>
                  <p className={styles.help}>{t(($) => $.translationHelp)}</p>
                  {(['zh-CN', 'en'] as const).map((language) => (
                    <fieldset key={language} className={styles.translationGroup}>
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
                </EditorPanel>
              )}
              {admin && (
                <EditorPanel name="media" active={section === 'media'}>
                  <h2 id="exercise-editor-media" tabIndex={-1}>
                    {t(($) => $.attribution)}
                  </h2>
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
                                        ? {
                                            ...m,
                                            credit: { ...m.credit, [key]: event.target.value },
                                          }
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
                      <Button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => {
                          clear()
                          setMedia((current) => current.filter((_, i) => i !== index))
                        }}
                      >
                        {t(($) => $.removeMedia)}
                      </Button>
                    </fieldset>
                  ))}
                  <Button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={media.length >= 8}
                    onClick={() =>
                      setMedia((current) => [
                        ...current,
                        { path: '', caption: '', credit: { ...emptyCredit } },
                      ])
                    }
                  >
                    {t(($) => $.addMedia)} <AddIcon />
                  </Button>
                </EditorPanel>
              )}
            </div>
          </fieldset>
          <div className={styles.editorActions}>
            <span className={styles.saveHint}>{t(($) => $.editor.saveHelp)}</span>
            <LoadingButton
              type="submit"
              busy={busy}
              busyLabel={t(($) => $.saving)}
              className={styles.saveButton}
            >
              {t(($) => $.save)}
              <span className={styles.saveArrow} aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none">
                  <path d="M4 10h12m-5-5 5 5-5 5" />
                </svg>
                <svg viewBox="0 0 20 20" fill="none">
                  <path d="M4 10h12m-5-5 5 5-5 5" />
                </svg>
              </span>
            </LoadingButton>
          </div>
        </div>
      </form>
    </>
  )
}

function EditorPanel({
  name,
  active,
  children,
}: {
  name: string
  active: boolean
  children: ReactNode
}) {
  const { mounted, closing } = usePresence(active)
  return (
    <section
      className={styles.panel}
      data-editor-section={name}
      data-closing={closing || undefined}
      hidden={!active && !mounted}
      inert={!active}
      aria-labelledby={'exercise-editor-' + name}
    >
      <div className={styles.panelContent}>{children}</div>
    </section>
  )
}
