import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { getLocale } from '@/shared/i18n/i18n'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Shell } from '@/shared/layout/Shell'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Avatar } from '@/shared/ui/Avatar'
import { BackLink } from '@/shared/ui/BackLink'
import { Button } from '@/shared/ui/Button'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { TextButton } from '@/shared/ui/TextButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import {
  type PlanningPreview,
  PlanningRequirementsForm,
  type PlanningSubmission,
} from './PlanningRequirementsForm'
import { updateTrainingProfile } from './planningApi'
import { CycleWorkbench } from './CycleWorkbench'
import { usePageExitWarning } from './usePageExitWarning'
import styles from './AiPlanGuidePage.module.css'

const emptyPreview: PlanningPreview = {
  loading: true,
  facts: [],
  runway: { height: '', weight: '', habits: '', session: '' },
}

export function AiPlanGuidePage() {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const jio = useJio()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const modeParam = searchParams.get('mode')
  const mode: 'single' | 'weekly' | 'cycle' =
    modeParam === 'cycle' ? 'cycle' : modeParam === 'weekly' ? 'weekly' : 'single'
  const toast = useToast()
  const { user } = useCurrentUser()
  const topbarReveal = useReveal<HTMLElement>()
  const introReveal = useReveal<HTMLDivElement>()
  const desktopRunwayReveal = useReveal<HTMLElement>()
  const mobileRunwayReveal = useReveal<HTMLDetailsElement>()
  const pageRef = useRef<HTMLElement>(null)
  const { previewRef, avatarRef, factsRef } = useAvatarMotion()
  const infoCollapsed = useInfoCardAvoidance(previewRef, pageRef)
  const [step, setStep] = useState(0)
  const { panelRef, move } = useStepMotion(step)
  const [preview, setPreview] = useState<PlanningPreview>(emptyPreview)
  const [previewEditing, setPreviewEditing] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState<PlanningSubmission>()
  const [syncOpen, setSyncOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState<ErrorDescription>()
  useErrorNotification('ai-plan-profile-sync', syncError, 'save')
  usePageExitWarning(
    dirty,
    t(($) => $.ai.guide.leaveWarning),
  )
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const focusedStep = useRef(step)
  const closeJioOnEntry = useEffectEvent(() => {
    if (jio.open) jio.close()
  })

  useEffect(() => {
    closeJioOnEntry()
  }, [])

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (syncing || focusedStep.current === step) return
    focusedStep.current = step
    const target = panelRef.current?.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), button[aria-pressed]:not([disabled])',
    )
    target?.focus({ preventScroll: true })
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }, [panelRef, step, syncing])

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!syncOpen) {
      if (node.open) node.close()
      return
    }
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      if (node.open) node.close()
      document.documentElement.style.overflow = previousOverflow
    }
  }, [syncOpen])

  function requestStep(nextStep: number, direction: 1 | -1) {
    if (nextStep === step || nextStep < 0 || nextStep > 2 || syncing) return
    setPreviewEditing(false)
    void move(direction, () => {
      setStep(nextStep)
    })
  }

  function send(message: string) {
    jio.startTask(message, {})
    void navigate(mode === 'weekly' ? '/training#schedule' : '/training', { replace: true })
  }

  function submit(submission: PlanningSubmission) {
    if (!submission.changes.length) {
      send(submission.message)
      return
    }
    setSyncError(undefined)
    setPending(submission)
    setSyncOpen(true)
  }

  function cancelSync() {
    if (syncing) return
    setSyncOpen(false)
  }

  function sendOnlyThisTime() {
    if (!pending || syncing) return
    setSyncOpen(false)
    send(pending.message)
  }

  async function syncAndSend() {
    if (!pending || syncing) return
    const controller = new AbortController()
    request.current = controller
    setSyncing(true)
    setSyncError(undefined)
    try {
      await updateTrainingProfile(pending.update, controller.signal)
      if (controller.signal.aborted) return
      toast.show({
        id: 'ai-plan-profile-synced',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.ai.guide.synced)}
          </LocalizedText>
        ),
      })
      setSyncOpen(false)
      send(pending.message)
    } catch (failure) {
      if (!controller.signal.aborted) setSyncError(describeError(failure))
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setSyncing(false)
    }
  }

  const hasFacts = preview.facts.some((fact) => fact.value.trim() !== '')
  const previewCollapsed = infoCollapsed || !hasFacts

  return (
    <Shell
      fullWidth
      footer={false}
      hideHeader
      hideMobileNavigation
      disablePullToRefresh
      contentLang={getLocale()}
    >
      <section ref={pageRef} className={styles.page} aria-labelledby="ai-plan-guide-title">
        <header ref={topbarReveal} className={styles.topbar}>
          <BackLink
            className={styles.topbarBack}
            to={mode === 'single' ? '/training' : '/training#schedule'}
            label={t(($) => $.back)}
          />
          {mode !== 'cycle' && (
            <div
              ref={previewRef}
              className={styles.briefCard}
              data-collapsed={previewCollapsed}
              inert={previewCollapsed}
              aria-hidden={previewCollapsed}
            >
              <h2 className={styles.briefTitle}>{t(($) => $.ai.guide.summaryTitle)}</h2>
              <div ref={avatarRef} className={styles.briefAvatar}>
                <Avatar seed={user?.id} url={user?.avatarUrl} />
              </div>
              <div className={styles.briefDetails}>
                <dl ref={factsRef} className={styles.briefFacts}>
                  {preview.facts.map(({ label, value }) => (
                    <BriefFact key={label} label={label} value={value} editing={previewEditing} />
                  ))}
                </dl>
              </div>
            </div>
          )}
        </header>

        <div ref={introReveal} className={styles.intro}>
          <JioIcon
            state={syncing || preview.loading ? 'thinking' : 'idle'}
            className={styles.jioMark}
          />
          <h1 id="ai-plan-guide-title">
            <Trans
              ns="training"
              i18nKey={($) => $.ai.guide.heading}
              components={{ jio: <span className={styles.jioAccent} /> }}
            />
          </h1>
          <p>
            {mode === 'cycle'
              ? t(($) => $.weekly.cycleWorkbench.subtitle)
              : mode === 'weekly'
                ? t(($) => $.ai.guide.weeklyDescription)
                : t(($) => $.ai.guide.description)}
          </p>
          <div className={styles.modeSwitch}>
            <SegmentedControl
              label={t(($) => $.ai.guide.modeLabel)}
              value={mode}
              options={[
                { value: 'single', label: t(($) => $.ai.guide.modes.single) },
                { value: 'weekly', label: t(($) => $.ai.guide.modes.weekly) },
                { value: 'cycle', label: t(($) => $.weekly.cycleWorkbench.tabLabel) },
              ]}
              onChange={(nextMode) => {
                if (syncing) return
                setSearchParams(nextMode === 'single' ? {} : { mode: nextMode }, { replace: true })
              }}
            />
          </div>
        </div>

        {mode === 'cycle' ? (
          <div className={styles.workbenchSlot}>
            <CycleWorkbench />
          </div>
        ) : (
          <>
            <aside ref={desktopRunwayReveal} className={styles.desktopRunway}>
              <PlanRunway
                mode={mode}
                step={step}
                preview={preview}
                disabled={syncing}
                onSelectStep={(target) => requestStep(target, -1)}
              />
            </aside>

            <div ref={panelRef} className={styles.panel}>
              <PlanningRequirementsForm
                mode={mode}
                step={step}
                busy={syncing}
                disabled={syncing}
                submitDisabled={syncing}
                onStepRequest={requestStep}
                onPreviewChange={setPreview}
                onUserEdit={() => setPreviewEditing(true)}
                onSubmit={submit}
                onDirtyChange={setDirty}
              />
            </div>

            <details ref={mobileRunwayReveal} className={styles.mobileRunway}>
              <summary className={`${disclosureStyles.trigger} ${styles.mobileSummary}`}>
                <DisclosureLabel>{t(($) => $.ai.guide.viewProgress)}</DisclosureLabel>
              </summary>
              <div className={styles.mobileRunwayBody}>
                <PlanRunway
                  mode={mode}
                  step={step}
                  preview={preview}
                  disabled={syncing}
                  onSelectStep={(target) => requestStep(target, -1)}
                />
              </div>
            </details>
          </>
        )}
      </section>

      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="ai-plan-sync-title"
        aria-describedby="ai-plan-sync-description"
        onClick={(event) => {
          if (event.target === event.currentTarget) cancelSync()
        }}
        onCancel={(event) => {
          event.preventDefault()
          cancelSync()
        }}
      >
        <div className={styles.dialogBody}>
          <h2 id="ai-plan-sync-title">{t(($) => $.ai.guide.syncTitle)}</h2>
          <p id="ai-plan-sync-description">{t(($) => $.ai.guide.syncDescription)}</p>
          <dl className={styles.changes}>
            {pending?.changes.map((change) => (
              <div key={change.field} className={styles.change}>
                <dt>{change.label}</dt>
                <dd>
                  <span className={styles.changeBefore}>{change.before}</span>
                  <ArrowIcon direction="right" className={styles.changeArrow} />
                  <span className={styles.changeAfter}>{change.after}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className={styles.dialogActions}>
            <TextButton type="button" autoFocus disabled={syncing} onClick={cancelSync}>
              {common(($) => $.picker.cancel)}
            </TextButton>
            <div className={styles.dialogButtons}>
              <Button
                type="button"
                variant="secondary"
                width="auto"
                motion="rise"
                disabled={syncing}
                onClick={sendOnlyThisTime}
              >
                {t(($) => $.ai.guide.syncOnly)}
              </Button>
              <LoadingButton
                type="button"
                width="auto"
                busy={syncing}
                busyLabel={t(($) => $.ai.guide.syncing)}
                onClick={() => void syncAndSend()}
              >
                <ArrowButtonContent direction="right" label={t(($) => $.ai.guide.syncConfirm)} />
              </LoadingButton>
            </div>
          </div>
        </div>
      </dialog>
    </Shell>
  )
}

function PlanRunway({
  mode,
  step,
  preview,
  disabled,
  onSelectStep,
}: {
  mode: 'single' | 'weekly'
  step: number
  preview: PlanningPreview
  disabled: boolean
  onSelectStep: (target: number) => void
}) {
  const { t } = useTranslation('training')
  const stations = [
    {
      id: 'body' as const,
      code: '01',
      stepIndex: 0,
      title: t(($) => $.ai.guide.steps.body),
      note: t(($) => $.ai.guide.stepNotes.body),
    },
    {
      id: 'training' as const,
      code: '02',
      stepIndex: 1,
      title: t(($) => $.ai.guide.steps.training),
      note: t(($) => $.ai.guide.stepNotes.training),
    },
    {
      id: 'session' as const,
      code: '03',
      stepIndex: 2,
      title:
        mode === 'weekly' ? t(($) => $.ai.guide.steps.weekly) : t(($) => $.ai.guide.steps.session),
      note:
        mode === 'weekly'
          ? t(($) => $.ai.guide.stepNotes.weekly)
          : t(($) => $.ai.guide.stepNotes.session),
    },
    {
      id: 'send' as const,
      code: '04',
      stepIndex: 3,
      title: t(($) => $.ai.guide.steps.send),
      note:
        mode === 'weekly'
          ? t(($) => $.ai.guide.stepNotes.sendWeekly)
          : t(($) => $.ai.guide.stepNotes.send),
    },
  ]

  return (
    <nav className={styles.runway} aria-label={t(($) => $.ai.guide.stepsLabel)}>
      <ol className={styles.runwayList}>
        {stations.map((station) => {
          const state =
            station.stepIndex < step
              ? 'passed'
              : station.stepIndex === step
                ? 'current'
                : station.stepIndex === step + 1
                  ? 'next'
                  : 'pending'
          const tooltip = t(($) => $.ai.guide.nodeTooltip, {
            status: t(($) => $.ai.guide.nodeStatus[state]),
            description: station.note,
          })
          const hasBodyReadout = Boolean(preview.runway.height && preview.runway.weight)
          const body = (
            <>
              <span className={styles.stationHeader}>
                <span className={styles.stationCode} aria-hidden="true">
                  {station.code}
                </span>
                <strong className={styles.stationTitle}>{station.title}</strong>
              </span>
              {state === 'current' && <p className={styles.stationNote}>{station.note}</p>}
              {station.id === 'body' && hasBodyReadout && (
                <p className={styles.stationFigures}>
                  <span className={styles.stationFigure}>{preview.runway.height}</span>
                  <span className={styles.stationUnit}>CM</span>
                  <span className={styles.stationDotSeparator} aria-hidden="true">
                    ·
                  </span>
                  <span className={styles.stationFigure}>{preview.runway.weight}</span>
                  <span className={styles.stationUnit}>KG</span>
                </p>
              )}
              {station.id === 'training' && preview.runway.habits && (
                <p className={styles.stationReadout}>{preview.runway.habits}</p>
              )}
              {station.id === 'session' && preview.runway.session && (
                <p className={styles.stationReadout}>{preview.runway.session}</p>
              )}
            </>
          )

          return (
            <li
              key={station.id}
              className={styles.station}
              data-station-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className={styles.stationMarker} aria-hidden="true">
                <span className={styles.stationDot} />
              </span>
              <Tooltip content={tooltip}>
                {state === 'passed' ? (
                  <button
                    type="button"
                    className={styles.runwayButton}
                    disabled={disabled}
                    aria-label={t(($) => $.ai.guide.editStep, { step: station.title })}
                    onClick={() => onSelectStep(station.stepIndex)}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={styles.stationTrigger} tabIndex={0}>
                    {body}
                  </div>
                )}
              </Tooltip>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function useStepMotion(step: number) {
  const panelRef = useRef<HTMLDivElement>(null)
  const animation = useRef<Animation | null>(null)
  const direction = useRef<number | null>(null)
  const moving = useRef(false)

  useEffect(() => {
    const element = panelRef.current
    const sign = direction.current
    direction.current = null
    if (sign !== null && animation.current) {
      animation.current.cancel()
      animation.current = null
    }
    if (
      !element ||
      sign === null ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      moving.current = false
      return
    }
    const duration = durationFor(element)
    if (typeof element.animate !== 'function' || !duration) {
      moving.current = false
      return
    }
    const entrance = element.animate(
      [
        { opacity: 0, transform: `translateX(${sign * 24}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration, easing: easingFor(element) },
    )
    animation.current = entrance
    entrance.onfinish = () => {
      animation.current = null
      moving.current = false
    }
    const root = document.documentElement
    const startup = new MutationObserver(() => {
      if (root.hasAttribute('data-startup')) return
      startup.disconnect()
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        entrance.cancel()
        animation.current = null
        moving.current = false
      } else entrance.play()
    })
    if (root.hasAttribute('data-startup')) {
      entrance.pause()
      startup.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
    }
    return () => {
      startup.disconnect()
      if (animation.current !== entrance) return
      entrance.onfinish = null
      entrance.cancel()
      animation.current = null
    }
  }, [step])

  useEffect(
    () => () => {
      if (animation.current) {
        const current = animation.current
        animation.current = null
        current.onfinish = null
        current.cancel()
      }
      if (panelRef.current) panelRef.current.inert = false
    },
    [],
  )

  async function move(sign: 1 | -1, action: () => void | Promise<void>) {
    if (moving.current) return
    const element = panelRef.current
    if (
      !element ||
      typeof element.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      await action()
      return
    }
    const duration = durationFor(element)
    if (!duration) {
      await action()
      return
    }
    moving.current = true
    element.inert = true
    const exit = element.animate(
      [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-sign * 24}px)` },
      ],
      { duration, easing: easingFor(element), fill: 'forwards' },
    )
    animation.current = exit
    await new Promise<void>((resolve) => {
      exit.onfinish = () => resolve()
      exit.oncancel = () => resolve()
    })
    if (animation.current !== exit) return
    element.inert = false
    direction.current = sign
    try {
      await action()
    } catch (error) {
      exit.cancel()
      animation.current = null
      direction.current = null
      moving.current = false
      throw error
    }
  }

  return { panelRef, move }
}

function durationFor(element: HTMLElement) {
  const value = getComputedStyle(element).getPropertyValue('--motion-move').trim()
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed * (value.endsWith('ms') ? 1 : 1000) : 300
}

function easingFor(element: HTMLElement) {
  return getComputedStyle(element).getPropertyValue('--ease-out').trim() || 'ease-out'
}

function useInfoCardAvoidance(
  previewRef: RefObject<HTMLElement | null>,
  pageRef: RefObject<HTMLElement | null>,
) {
  const [collapsed, setCollapsed] = useState(false)

  useLayoutEffect(() => {
    const element = previewRef.current
    const content = pageRef.current
    if (!element || !content) return
    const targets = [
      ...content.querySelectorAll<HTMLElement>(
        `.${styles.intro} > *, .${styles.panel}, .${styles.desktopRunway}, .${styles.mobileRunway}`,
      ),
    ]
    let hidden = false
    let frame = 0

    function update() {
      frame = 0
      if (!element || !element.isConnected) return
      const rect = element.getBoundingClientRect()
      const transform = new DOMMatrixReadOnly(getComputedStyle(element).transform)
      // Compare against the expanded position, including while the card is sliding out.
      const left = rect.left - transform.m41
      const top = rect.top - transform.m42
      const right = left + rect.width
      const bottom = top + rect.height
      const gap = hidden ? 24 : 12
      const activeTargets = [
        ...targets,
        ...document.querySelectorAll<HTMLElement>(
          '[data-date-picker-popup]:popover-open, [data-number-picker-popup]:popover-open',
        ),
      ]
      const next = activeTargets.some((target) => {
        const bounds = target.getBoundingClientRect()
        return (
          bounds.width > 0 &&
          bounds.height > 0 &&
          bounds.left < right + gap &&
          bounds.right > left - gap &&
          bounds.top < bottom + gap &&
          bounds.bottom > top - gap
        )
      })
      if (next === hidden) return
      hidden = next
      setCollapsed(next)
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    observer.observe(content)
    targets.forEach((target) => observer.observe(target))
    window.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    document.addEventListener('toggle', schedule, true)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    update()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('toggle', schedule, true)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
    }
  }, [previewRef, pageRef])

  return collapsed
}

function useAvatarMotion() {
  const previewRef = useRef<HTMLDivElement>(null)
  const avatarRef = useRef<HTMLDivElement>(null)
  const factsRef = useRef<HTMLDListElement>(null)

  useLayoutEffect(() => {
    const element = avatarRef.current
    const container = previewRef.current
    const details = factsRef.current
    if (!element || !container || !details) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let position = { x: element.offsetLeft, y: element.offsetTop }
    let animation: Animation | undefined

    function stop() {
      if (!animation) return
      animation.onfinish = null
      animation.cancel()
      animation.effect = null
      animation = undefined
    }

    function update() {
      if (!element || !element.isConnected) return
      const next = { x: element.offsetLeft, y: element.offsetTop }
      if (motion.matches) {
        stop()
        position = next
        return
      }
      if (next.x === position.x && next.y === position.y) return
      const computed = getComputedStyle(element)
      const transform = new DOMMatrixReadOnly(computed.transform)
      const x = position.x - next.x + transform.m41
      const y = position.y - next.y + transform.m42
      position = next
      stop()
      if (typeof element.animate !== 'function') return
      const timing = computed.getPropertyValue('--motion-move').trim()
      const parsed = Number.parseFloat(timing) * (timing.endsWith('ms') ? 1 : 1000)
      animation = element.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }],
        {
          duration: Number.isFinite(parsed) ? parsed : 300,
          easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
        },
      )
      animation.onfinish = stop
    }

    const observer = new ResizeObserver(update)
    observer.observe(container)
    observer.observe(details)
    window.addEventListener('resize', update)
    motion.addEventListener('change', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      motion.removeEventListener('change', update)
      stop()
    }
  }, [])

  return { previewRef, avatarRef, factsRef }
}

function BriefFact({ label, value, editing }: { label: string; value: string; editing: boolean }) {
  const [text, setText] = useState({ value, previous: '', changing: false })
  const current = useRef<HTMLSpanElement>(null)
  const previous = useRef<HTMLSpanElement>(null)
  if (text.value !== value) setText({ value, previous: text.value, changing: editing })
  const before = Array.from(text.previous)
  const after = Array.from(value)
  let start = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start++
  let end = 0
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++
  const prefix = after.slice(0, start).join('')
  const suffix = end ? after.slice(-end).join('') : ''
  const added = after.slice(start, after.length - end).join('')
  const removed = before.slice(start, before.length - end).join('')

  useLayoutEffect(() => {
    if (!text.changing) return
    const finish = () =>
      setText((latest) => (latest === text ? { ...latest, changing: false } : latest))
    const element = current.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    const computed = getComputedStyle(element)
    const timing = computed.getPropertyValue('--motion-feedback').trim()
    const parsed = Number.parseFloat(timing) * (timing.endsWith('ms') ? 1 : 1000)
    const options: KeyframeAnimationOptions = {
      duration: Number.isFinite(parsed) ? parsed : 400,
      easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
      fill: 'forwards',
    }
    const entrance = element.animate([{ opacity: 0 }, { opacity: 1 }], options)
    const exit = previous.current?.animate([{ opacity: 1 }, { opacity: 0 }], options)
    entrance.onfinish = finish
    return () => {
      entrance.onfinish = null
      entrance.cancel()
      exit?.cancel()
    }
  }, [text])

  return value || text.changing ? (
    <div className={styles.briefFact} data-editing={editing} data-visible={!!value}>
      <dt>{label}</dt>
      <dd className={styles.briefFactValue}>
        <span>
          {prefix}
          <span ref={current}>{added}</span>
          {suffix}
        </span>
        {text.changing && removed && (
          <span className={styles.briefFactPrevious} aria-hidden="true">
            <span className={styles.briefFactUnchanged}>{prefix}</span>
            <span ref={previous}>{removed}</span>
            <span className={styles.briefFactUnchanged}>{suffix}</span>
          </span>
        )}
      </dd>
    </div>
  ) : null
}
