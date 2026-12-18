import { type FormEvent, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import {
  isTrainingAudioSupported,
  previewTrainingSound,
  previewTrainingVibration,
} from '@/shared/training/soundEngine'
import {
  defaultTrainingSoundPreferences,
  refreshTrainingPreferences,
  REST_ALERT_DURATION_PRESETS,
  REST_ALERT_MODES,
  type RestAlertMode,
  SOUND_PRESETS,
  type SoundPreset,
  type TrainingSoundPreferences,
  updateTrainingSoundPreferences,
  useTrainingPreferences,
} from '@/shared/training/soundPreferences'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
import { useToast } from '@/shared/ui/toast/toastContext'
import accountStyles from './AccountPage.module.css'
import workspace from './AccountWorkspace.module.css'
import styles from './TrainingSoundSettings.module.css'

type ToggleKey =
  'restEndEnabled' | 'countdownEnabled' | 'setCompleteEnabled' | 'workoutCompleteEnabled'

function areSoundPreferencesEqual(
  a: TrainingSoundPreferences,
  b: TrainingSoundPreferences,
): boolean {
  return (
    a.enabled === b.enabled &&
    a.preset === b.preset &&
    a.volume === b.volume &&
    a.restEndEnabled === b.restEndEnabled &&
    a.countdownEnabled === b.countdownEnabled &&
    a.setCompleteEnabled === b.setCompleteEnabled &&
    a.workoutCompleteEnabled === b.workoutCompleteEnabled &&
    a.vibrationEnabled === b.vibrationEnabled &&
    a.restAlertMode === b.restAlertMode &&
    a.restAlertDurationSeconds === b.restAlertDurationSeconds
  )
}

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
  const committed = saved?.sound ?? defaultTrainingSoundPreferences
  const [draftState, setDraftState] = useState<TrainingSoundPreferences>()
  const [loaded, setLoaded] = useState(() => saved !== undefined)
  const [busy, setBusy] = useState(false)
  const audioSupported = isTrainingAudioSupported()
  const mountedRef = useRef(true)
  const saveAbortRef = useRef<AbortController>(undefined)
  const pendingRef = useRef(false)
  const volumeChangedSincePreviewRef = useRef(false)
  const rangeRef = useRef<HTMLInputElement>(null)
  const draft = draftState ?? committed
  const dirty = draftState !== undefined && !areSoundPreferencesEqual(draftState, committed)

  const notifyBusyChange = useEffectEvent((nextBusy: boolean) => {
    onBusyChange?.(nextBusy)
  })

  usePageExitWarning(
    busy || dirty,
    busy ? t(($) => $.trainingSound.saving) : t(($) => $.trainingSound.unsavedWarning),
  )

  useEffect(() => {
    notifyBusyChange(busy)
  }, [busy])

  useEffect(() => {
    mountedRef.current = true
    const loadAbort = new AbortController()
    const saveAbort = new AbortController()
    saveAbortRef.current = saveAbort
    void refreshTrainingPreferences(loadAbort.signal)
      .catch((failure: unknown) => {
        if (!loadAbort.signal.aborted) {
          toast.showError({ id: 'training-sound-load', error: describeError(failure) })
        }
      })
      .finally(() => {
        if (!loadAbort.signal.aborted && mountedRef.current) setLoaded(true)
      })
    return () => {
      mountedRef.current = false
      loadAbort.abort()
      saveAbort.abort()
      notifyBusyChange(false)
    }
  }, [toast])

  useLayoutEffect(() => {
    const node = rangeRef.current
    if (!node) return
    const clamped = Math.min(100, Math.max(10, draft.volume))
    const progress = ((clamped - 10) / 90) * 100
    node.style.setProperty('--volume-progress', `${progress}%`)
  }, [draft.volume, loaded])

  function updateDraft(patch: Partial<TrainingSoundPreferences>) {
    setDraftState((current) => {
      const base = current ?? committed
      const next = { ...base, ...patch }
      return areSoundPreferencesEqual(next, committed) ? undefined : next
    })
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const signal = saveAbortRef.current?.signal
    if (!signal || signal.aborted || pendingRef.current || disabled || !dirty) return
    pendingRef.current = true
    setBusy(true)
    toast.dismiss('training-sound-save')
    try {
      await updateTrainingSoundPreferences(draft, signal)
      if (!signal.aborted && mountedRef.current) {
        setDraftState(undefined)
        volumeChangedSincePreviewRef.current = false
        toast.show({
          id: 'training-sound-saved',
          tone: 'success',
          title: t(($) => $.trainingSound.saved),
        })
      }
    } catch (failure) {
      if (!signal.aborted && mountedRef.current) {
        toast.showError({ id: 'training-sound-save', error: describeError(failure) })
      }
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setBusy(false)
    }
  }

  function handleDiscard() {
    if (disabled || busy || !dirty) return
    setDraftState(undefined)
    volumeChangedSincePreviewRef.current = false
    toast.dismiss('training-sound-save')
  }

  async function handlePreview(preset: SoundPreset = draft.preset, volume: number = draft.volume) {
    if (draft.vibrationEnabled) {
      previewTrainingVibration()
    }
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
      updateDraft({ preset })
    }
  }

  function handleAlertModeSelect(mode: RestAlertMode) {
    if (disabled || busy || (!draft.enabled && !draft.vibrationEnabled) || !draft.restEndEnabled) {
      return
    }
    if (mode !== draft.restAlertMode) {
      updateDraft({ restAlertMode: mode })
    }
  }

  function previewVolumeIfAdjusted() {
    if (disabled || busy || !draft.enabled || !volumeChangedSincePreviewRef.current) return
    volumeChangedSincePreviewRef.current = false
    void handlePreview(draft.preset, draft.volume)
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
  ]

  const soundControlsDisabled = disabled || busy || !draft.enabled
  const anyAlertChannelEnabled = draft.enabled || draft.vibrationEnabled
  const cueControlsDisabled = disabled || busy || !anyAlertChannelEnabled
  const alertBehaviorDisabled = cueControlsDisabled || !draft.restEndEnabled
  const durationDisabled = alertBehaviorDisabled || draft.restAlertMode === 'ONCE'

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
        <form
          className={styles.stack}
          aria-busy={busy}
          onSubmit={(event) => void handleSave(event)}
        >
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
              aria-describedby="training-sound-master-note"
              onCheckedChange={(checked) => {
                if (checked) void handlePreview(draft.preset, draft.volume)
                updateDraft({ enabled: checked })
              }}
            />
          </div>

          <div className={`${workspace.preferenceRow} ${accountStyles.preferenceRow}`}>
            <div>
              <label className={styles.rowTitle} htmlFor="training-sound-vibration">
                {t(($) => $.trainingSound.cues.vibration)}
              </label>
              <p id="training-sound-vibration-note">
                {t(($) => $.trainingSound.cues.vibrationNote)}
              </p>
            </div>
            <Switch
              id="training-sound-vibration"
              checked={draft.vibrationEnabled}
              disabled={disabled || busy}
              aria-describedby="training-sound-vibration-note"
              onCheckedChange={(checked) => {
                if (checked) previewTrainingVibration()
                updateDraft({ vibrationEnabled: checked })
              }}
            />
          </div>

          <fieldset
            className={styles.fieldset}
            disabled={soundControlsDisabled}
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
                  disabled={soundControlsDisabled}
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
                      disabled={soundControlsDisabled}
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
                  onChange={(event) => {
                    volumeChangedSincePreviewRef.current = true
                    updateDraft({ volume: Number(event.currentTarget.value) })
                  }}
                  onPointerUp={previewVolumeIfAdjusted}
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
                      previewVolumeIfAdjusted()
                    }
                  }}
                  onBlur={previewVolumeIfAdjusted}
                />
                <div className={styles.volumeScale} aria-hidden="true">
                  <span>10%</span>
                  <span>55%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>
          </fieldset>

          <fieldset
            className={styles.fieldset}
            disabled={alertBehaviorDisabled}
            data-muted={!anyAlertChannelEnabled || !draft.restEndEnabled || undefined}
          >
            <div className={styles.block}>
              <div className={styles.cuesHeader}>
                <h2 className={styles.blockTitle}>{t(($) => $.trainingSound.alertModeTitle)}</h2>
                <p className={styles.blockNote}>{t(($) => $.trainingSound.alertModeNote)}</p>
              </div>
              <div
                className={styles.modeGrid}
                role="radiogroup"
                aria-label={t(($) => $.trainingSound.alertModeTitle)}
              >
                {REST_ALERT_MODES.map((mode) => {
                  const selected = draft.restAlertMode === mode
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={styles.presetCard}
                      data-selected={selected || undefined}
                      disabled={alertBehaviorDisabled}
                      onClick={() => handleAlertModeSelect(mode)}
                    >
                      <span className={styles.presetHeader}>
                        <span className={styles.presetName}>
                          {t(($) => $.trainingSound.alertModes[mode].name)}
                        </span>
                        {selected && (
                          <span className={styles.activeBadge}>
                            {t(($) => $.trainingSound.currentBadge)}
                          </span>
                        )}
                      </span>
                      <span className={styles.presetDescription}>
                        {t(($) => $.trainingSound.alertModes[mode].description)}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className={styles.durationSection} data-muted={durationDisabled || undefined}>
                <div className={styles.cuesHeader}>
                  <h3 className={styles.subBlockTitle}>
                    {t(($) => $.trainingSound.alertDurationTitle)}
                  </h3>
                  <p className={styles.blockNote}>
                    {draft.restAlertMode === 'ONCE'
                      ? t(($) => $.trainingSound.alertDurationOnceHint)
                      : t(($) => $.trainingSound.alertDurationNote)}
                  </p>
                </div>
                <div
                  className={styles.durationGrid}
                  role="radiogroup"
                  aria-label={t(($) => $.trainingSound.alertDurationTitle)}
                >
                  {REST_ALERT_DURATION_PRESETS.map((seconds) => {
                    const selected = draft.restAlertDurationSeconds === seconds
                    return (
                      <button
                        key={seconds}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={styles.durationChip}
                        data-selected={selected || undefined}
                        disabled={durationDisabled}
                        onClick={() => updateDraft({ restAlertDurationSeconds: seconds })}
                      >
                        {seconds === 0
                          ? t(($) => $.trainingSound.alertDurationUntilDismiss)
                          : t(($) => $.trainingSound.alertDurationSeconds, { seconds })}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className={styles.shortcutBox}>
                <p className={styles.shortcutTitle}>
                  {t(($) => $.trainingSound.shortcutDismissTitle)}
                </p>
                <p className={styles.shortcutNote}>
                  {t(($) => $.trainingSound.shortcutDismissNote)}
                </p>
              </div>
            </div>
          </fieldset>

          <fieldset
            className={styles.fieldset}
            disabled={cueControlsDisabled}
            data-muted={!anyAlertChannelEnabled || undefined}
          >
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
                      disabled={cueControlsDisabled}
                      aria-describedby={`training-sound-note-${key}`}
                      onCheckedChange={(checked) => updateDraft({ [key]: checked })}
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

          <div className={styles.actionBar}>
            <span className={styles.dirtyHint} aria-live="polite">
              {dirty ? t(($) => $.trainingSound.unsavedHint) : ''}
            </span>
            <div className={styles.actionButtons}>
              <Button
                variant="secondary"
                width="compact"
                disabled={disabled || busy || !dirty}
                onClick={handleDiscard}
              >
                {t(($) => $.trainingSound.discard)}
              </Button>
              <LoadingButton
                width="auto"
                type="submit"
                busy={busy}
                disabled={disabled || busy || !dirty}
                busyLabel={t(($) => $.trainingSound.saving)}
              >
                {t(($) => $.trainingSound.save)}
              </LoadingButton>
            </div>
          </div>
        </form>
      )}
    </section>
  )
}
