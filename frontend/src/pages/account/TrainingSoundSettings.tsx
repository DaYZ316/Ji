import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import { isTrainingAudioSupported, previewTrainingSound } from '@/shared/training/soundEngine'
import {
  defaultTrainingSoundPreferences,
  refreshTrainingPreferences,
  SOUND_PRESETS,
  type SoundPreset,
  type TrainingSoundPreferences,
  updateTrainingSoundPreferences,
  useTrainingPreferences,
} from '@/shared/training/soundPreferences'
import { Button } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
import { useToast } from '@/shared/ui/toast/toastContext'
import accountStyles from './AccountPage.module.css'
import workspace from './AccountWorkspace.module.css'
import styles from './TrainingSoundSettings.module.css'

type ToggleKey =
  | 'restEndEnabled'
  | 'countdownEnabled'
  | 'setCompleteEnabled'
  | 'workoutCompleteEnabled'
  | 'vibrationEnabled'

export function TrainingSoundSettings({
  disabled = false,
  onBusyChange,
}: {
  disabled?: boolean
  onBusyChange?: (busy: boolean) => void
}) {
  const { t } = useTranslation('account')
  const toast = useToast()
  const saved = useTrainingPreferences()
  const [optimistic, setOptimistic] = useState<TrainingSoundPreferences>()
  const [loaded, setLoaded] = useState(() => saved !== undefined)
  const [busy, setBusy] = useState(false)
  const audioSupported = isTrainingAudioSupported()
  const abortRef = useRef<AbortController>(undefined)
  const pendingRef = useRef(false)
  const rangeRef = useRef<HTMLInputElement>(null)
  const draft = optimistic ?? saved?.sound ?? defaultTrainingSoundPreferences

  usePageExitWarning(
    busy,
    t(($) => $.trainingSound.saving),
  )

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  useEffect(() => {
    const abort = new AbortController()
    abortRef.current = abort
    void refreshTrainingPreferences(abort.signal)
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) {
          toast.showError({ id: 'training-sound-load', error: describeError(failure) })
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded(true)
      })
    return () => {
      abort.abort()
      onBusyChange?.(false)
    }
  }, [onBusyChange, toast])

  useLayoutEffect(() => {
    const node = rangeRef.current
    if (!node) return
    const clamped = Math.min(100, Math.max(10, draft.volume))
    const progress = ((clamped - 10) / 90) * 100
    node.style.setProperty('--volume-progress', `${progress}%`)
  }, [draft.volume])

  async function commitPatch(patch: Partial<TrainingSoundPreferences>) {
    const signal = abortRef.current?.signal
    if (!signal || signal.aborted || pendingRef.current) return
    pendingRef.current = true
    const previous = draft
    const next = { ...previous, ...patch }
    setOptimistic(next)
    setBusy(true)
    try {
      await updateTrainingSoundPreferences(patch, signal)
      if (!signal.aborted) setOptimistic(undefined)
    } catch (failure) {
      if (!signal.aborted) {
        setOptimistic(undefined)
        toast.showError({ id: 'training-sound-save', error: describeError(failure) })
        try {
          await refreshTrainingPreferences(signal)
        } catch {
          /* 已提示保存失败，读取失败时保留最后确认的配置。 */
        }
      }
    } finally {
      pendingRef.current = false
      if (!signal.aborted) setBusy(false)
    }
  }

  async function handlePreview(preset: SoundPreset = draft.preset, volume: number = draft.volume) {
    const played = await previewTrainingSound(preset, volume, 'restEnd')
    if (!played) {
      toast.show({
        id: 'training-sound-unavailable',
        tone: 'info',
        title: t(($) => $.trainingSound.audioUnavailable),
      })
    }
  }

  function handlePresetSelect(preset: SoundPreset) {
    if (disabled || busy || !draft.enabled) return
    void handlePreview(preset, draft.volume)
    if (preset !== draft.preset) {
      void commitPatch({ preset })
    }
  }

  function commitVolumeIfChanged() {
    if (disabled || busy || !draft.enabled) return
    const committed = saved?.sound.volume ?? defaultTrainingSoundPreferences.volume
    if (draft.volume === committed) return
    void handlePreview(draft.preset, draft.volume)
    void commitPatch({ volume: draft.volume })
  }

  const toggleRows: {
    key: ToggleKey
    label: string
    note: string
  }[] = [
    {
      key: 'restEndEnabled',
      label: t(($) => $.trainingSound.cues.restEnd),
      note: t(($) => $.trainingSound.cues.restEndNote),
    },
    {
      key: 'countdownEnabled',
      label: t(($) => $.trainingSound.cues.countdown),
      note: t(($) => $.trainingSound.cues.countdownNote),
    },
    {
      key: 'setCompleteEnabled',
      label: t(($) => $.trainingSound.cues.setComplete),
      note: t(($) => $.trainingSound.cues.setCompleteNote),
    },
    {
      key: 'workoutCompleteEnabled',
      label: t(($) => $.trainingSound.cues.workoutComplete),
      note: t(($) => $.trainingSound.cues.workoutCompleteNote),
    },
    {
      key: 'vibrationEnabled',
      label: t(($) => $.trainingSound.cues.vibration),
      note: t(($) => $.trainingSound.cues.vibrationNote),
    },
  ]

  const controlsDisabled = disabled || busy || !draft.enabled

  return (
    <section
      id="training-sound"
      className={accountStyles.settingsSection}
      aria-labelledby="tab-training-sound"
    >
      <p className={accountStyles.sectionIntro}>{t(($) => $.trainingSound.intro)}</p>
      {!loaded ? (
        <LoadingState label={t(($) => $.trainingSound.loading)} layout="block" />
      ) : (
        <div className={styles.stack}>
          <div className={`${workspace.preferenceRow} ${accountStyles.preferenceRow}`}>
            <div>
              <label className={styles.rowTitle} htmlFor="training-sound-master">
                {t(($) => $.trainingSound.enabled)}
              </label>
              <p id="training-sound-master-note">{t(($) => $.trainingSound.enabledNote)}</p>
            </div>
            <Switch
              id="training-sound-master"
              checked={draft.enabled}
              disabled={disabled || busy}
              aria-busy={busy}
              aria-describedby="training-sound-master-note"
              onCheckedChange={(checked) => {
                if (checked) void handlePreview(draft.preset, draft.volume)
                void commitPatch({ enabled: checked })
              }}
            />
          </div>

          <fieldset
            className={styles.fieldset}
            disabled={controlsDisabled}
            data-muted={!draft.enabled || undefined}
          >
            <div className={styles.block}>
              <div className={styles.blockHeader}>
                <div>
                  <h2 className={styles.blockTitle}>{t(($) => $.trainingSound.presetTitle)}</h2>
                  <p className={styles.blockNote}>{t(($) => $.trainingSound.presetNote)}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  width="compact"
                  disabled={controlsDisabled}
                  onClick={() => void handlePreview(draft.preset, draft.volume)}
                >
                  <svg className={styles.previewIcon} viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M18.5 5.5a9 9 0 0 1 0 13" />
                  </svg>
                  {t(($) => $.trainingSound.preview)}
                </Button>
              </div>
              <div
                className={styles.presetGrid}
                role="radiogroup"
                aria-label={t(($) => $.trainingSound.presetTitle)}
              >
                {SOUND_PRESETS.map((preset) => {
                  const selected = draft.preset === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={styles.presetCard}
                      data-selected={selected || undefined}
                      disabled={controlsDisabled}
                      onClick={() => handlePresetSelect(preset)}
                    >
                      <span className={styles.presetHeader}>
                        <span className={styles.presetName}>
                          {t(($) => $.trainingSound.presets[preset].name)}
                        </span>
                        {selected && (
                          <span className={styles.activeBadge}>
                            {t(($) => $.trainingSound.currentBadge)}
                          </span>
                        )}
                      </span>
                      <span className={styles.presetDescription}>
                        {t(($) => $.trainingSound.presets[preset].description)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className={styles.block}>
              <div className={styles.volumeHeader}>
                <div>
                  <label className={styles.blockTitle} htmlFor="training-sound-volume">
                    {t(($) => $.trainingSound.volumeTitle)}
                  </label>
                  <p className={styles.blockNote} id="training-sound-volume-note">
                    {t(($) => $.trainingSound.volumeNote)}
                  </p>
                </div>
                <span className={styles.volumeReadout} aria-live="polite">
                  {draft.volume}
                  <span className={styles.volumeUnit}>%</span>
                </span>
              </div>
              <div className={styles.sliderWrap}>
                <input
                  ref={rangeRef}
                  id="training-sound-volume"
                  className={styles.slider}
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={draft.volume}
                  aria-describedby="training-sound-volume-note"
                  aria-valuetext={`${draft.volume}%`}
                  onChange={(event) =>
                    setOptimistic({ ...draft, volume: Number(event.currentTarget.value) })
                  }
                  onPointerUp={commitVolumeIfChanged}
                  onKeyUp={(event) => {
                    if (
                      [
                        'ArrowLeft',
                        'ArrowRight',
                        'ArrowUp',
                        'ArrowDown',
                        'Home',
                        'End',
                        'PageUp',
                        'PageDown',
                      ].includes(event.key)
                    ) {
                      commitVolumeIfChanged()
                    }
                  }}
                  onBlur={commitVolumeIfChanged}
                />
                <div className={styles.volumeScale} aria-hidden="true">
                  <span>10%</span>
                  <span>55%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>

            <div className={styles.block}>
              <div className={styles.cuesHeader}>
                <h2 className={styles.blockTitle}>{t(($) => $.trainingSound.cuesTitle)}</h2>
                <p className={styles.blockNote}>{t(($) => $.trainingSound.cuesNote)}</p>
              </div>
              <div className={styles.cueList}>
                {toggleRows.map(({ key, label, note }) => (
                  <div key={key} className={`${workspace.preferenceRow} ${styles.cueRow}`}>
                    <div>
                      <label className={styles.rowTitle} htmlFor={`training-sound-${key}`}>
                        {label}
                      </label>
                      <p id={`training-sound-note-${key}`}>{note}</p>
                    </div>
                    <Switch
                      id={`training-sound-${key}`}
                      checked={draft[key]}
                      disabled={controlsDisabled}
                      aria-busy={busy}
                      aria-describedby={`training-sound-note-${key}`}
                      onCheckedChange={(checked) => void commitPatch({ [key]: checked })}
                    />
                  </div>
                ))}
              </div>
            </div>
          </fieldset>

          <p className={styles.footerNote}>
            {audioSupported
              ? t(($) => $.trainingSound.foregroundNote)
              : t(($) => $.trainingSound.audioUnavailable)}
          </p>
        </div>
      )}
    </section>
  )
}
