import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import type { ChatEvent } from '@/shared/jio/chatApi'
import {
  type AgentNavigationTarget,
  agentNavigationTarget,
  cancelAgentNavigation,
  canPromptAgentNavigation,
  isAgentOrigin,
  performAgentNavigation,
} from '@/shared/jio/agentOrigins'
import {
  dispatchWeeklyScheduleUpdated,
  isWeeklyPlanPreview,
  type WeeklyScheduleView,
} from '@/shared/training/weeklySchedule'
import { JioWeeklyPlanPreview, JioWeeklyScheduleSnapshot } from './JioWeeklyPlanPreview'
import {
  type AgentTool,
  type JioTask,
  agentToolFailureOutcome,
  mutation,
  readAgentQuestions,
  readResearchAdvice,
  taskPath,
  taskWrite,
} from './jioApi'
import { JioArtifact } from './JioArtifact'
import { JioAdvice } from './JioAdvice'
import { AgentQuestions } from './AgentQuestions'
import { JioProcess } from './JioProcess'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import { PlanEditor } from './PlanEditor'
import { planDetailRoute } from './planRoutes'
import { planningDraft } from './planningApi'
import { usePageExitWarning } from './usePageExitWarning'
import type { Plan } from './api'
import styles from './Jio.module.css'

type Run = (action: string, method: string, body: unknown) => Promise<JioTask | undefined>

export function AgentToolPanel({
  task,
  active,
  disabled,
  run,
  children,
}: {
  task: JioTask
  active: boolean
  disabled: boolean
  run: Run
  children?: (
    render: (entryId?: string | null, operationId?: string | null, settled?: boolean) => ReactNode,
    tools: AgentTool[],
    ready: boolean,
  ) => ReactNode
}) {
  const { t } = useTranslation('jio')
  const navigate = useNavigate()
  const toast = useToast()
  const { expandTools } = useOutputPreferences()
  const [savedTools, setSavedTools] = useState<{
    operationId?: string | null
    items: AgentTool[]
  }>({ items: [] })
  const tools = useMemo(
    () => (savedTools.operationId === task.lastTurnOperationId ? savedTools.items : []),
    [savedTools, task.lastTurnOperationId],
  )
  const [loadedVersion, setLoadedVersion] = useState(-1)
  const [error, setError] = useState<ErrorDescription>()
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')
  const link = useRef<HTMLAnchorElement>(null)
  const navigated = useRef(false)
  const programmaticClick = useRef(false)
  const taskVersionRef = useRef(task.version)
  const announced = useRef(new Set<string>())
  const requestSequence = useRef(0)
  const [history, setHistory] = useState<{ taskId: string; ids: Set<string> }>()
  useErrorNotification('agent-tools-' + task.id, error)
  useEffect(() => {
    const onVisibilityChange = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])
  useEffect(() => {
    taskVersionRef.current = task.version
  }, [task.version])
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    let pollTimer: ReturnType<typeof setTimeout> | undefined
    let eventTimer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      const sequence = ++requestSequence.current
      try {
        const items = await requestJson<AgentTool[]>(taskPath(task.id, 'tools'), {
          signal: abort.signal,
        })
        if (abort.signal.aborted || sequence !== requestSequence.current) return
        setHistory((previous) =>
          previous?.taskId === task.id
            ? previous
            : {
                taskId: task.id,
                ids: new Set(task.processing ? [] : items.map((item) => item.id)),
              },
        )
        setSavedTools({ operationId: task.lastTurnOperationId, items })
        setLoadedVersion(task.version)
        clearTimeout(pollTimer)
        if (task.processing && items.some((item) => item.state === 'NEW'))
          pollTimer = setTimeout(() => {
            void load()
          }, 1500)
      } catch (failure: unknown) {
        if (!abort.signal.aborted && sequence === requestSequence.current)
          setError(describeError(failure))
      }
    }
    void load()
    const onRefresh = () => {
      void load()
    }
    const onTaskUpdated = (raw: Event) => {
      const targetId = (raw as CustomEvent<string | undefined>).detail
      if (!targetId || targetId === task.id) void load()
    }
    const onStream = (raw: Event) => {
      const event = (raw as CustomEvent<ChatEvent>).detail
      if (!['TOOLS', 'STATE', 'RESET'].includes(event.kind)) return
      if (event.kind !== 'RESET' && event.taskId !== task.id) return
      clearTimeout(eventTimer)
      eventTimer = setTimeout(() => {
        void load()
      }, 120)
    }
    window.addEventListener('focus', onRefresh)
    window.addEventListener('ji:jio-task-updated', onTaskUpdated)
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      abort.abort()
      clearTimeout(pollTimer)
      clearTimeout(eventTimer)
      window.removeEventListener('focus', onRefresh)
      window.removeEventListener('ji:jio-task-updated', onTaskUpdated)
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [task.id, task.version, task.processing, task.lastTurnOperationId, active])
  const client = tools.find(
    (tool) => tool.state === 'CLIENT' && tool.operationId === task.lastTurnOperationId,
  )
  const clientRef = useRef(client)
  useEffect(() => {
    clientRef.current = client
  }, [client])
  const submitClientResult = useCallback(
    (clientTool: AgentTool, status: 'SUCCEEDED' | 'CANCELLED' | 'UNAVAILABLE') => {
      // This acknowledgment must survive route unmount after a successful navigation.
      void taskWrite<JioTask>(
        taskPath(task.id, 'tools/' + clientTool.id + '/client-result'),
        'POST',
        {
          ...mutation(taskVersionRef.current),
          previewVersion: clientTool.revision,
          originOperationId: clientTool.operationId,
          status,
        },
      )
        .then(() => {
          window.dispatchEvent(new CustomEvent('ji:jio-task-updated', { detail: task.id }))
        })
        .catch((failure: unknown) => {
          toast.showError({ id: 'agent-client-result', error: describeError(failure) })
        })
    },
    [task.id, toast],
  )
  useEffect(() => {
    const writes = tools.filter(
      (tool) =>
        tool.state === 'SUCCEEDED' &&
        tool.preview &&
        tool.name !== 'navigate' &&
        tool.operationId === task.lastTurnOperationId &&
        isAgentOrigin(tool.operationId) &&
        !announced.current.has(tool.id),
    )
    if (!writes.length) return
    writes.forEach((tool) => announced.current.add(tool.id))
    window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
    if (writes.some((tool) => tool.name.startsWith('workout_')))
      window.dispatchEvent(new CustomEvent('ji:workout-updated'))
    if (writes.some((tool) => tool.name.startsWith('weekly_'))) dispatchWeeklyScheduleUpdated()
  }, [tools, task.lastTurnOperationId])
  const clientId = client?.id
  const clientOperationId = client?.operationId
  const clientRevision = client?.revision
  const clientDestination = client?.preview?.destination
  useEffect(() => {
    if (
      !active ||
      disabled ||
      task.processing ||
      !clientId ||
      !clientOperationId ||
      clientRevision === undefined ||
      !clientDestination ||
      !visible ||
      !canPromptAgentNavigation(clientOperationId, clientId, active, visible)
    )
      return
    const targetTool = clientRef.current
    if (!targetTool || targetTool.id !== clientId) return
    const toastId = 'agent-navigate-' + clientId
    const target = agentNavigationTarget(clientDestination)
    let resolved = false
    const cancel = () => {
      if (resolved) return
      resolved = true
      toast.dismiss(toastId)
      const status = cancelAgentNavigation(clientOperationId, clientId)
      if (status) submitClientResult(targetTool, status)
    }
    const confirm = () => {
      if (resolved) return
      resolved = true
      toast.dismiss(toastId)
      const status = performAgentNavigation(clientOperationId, clientId, true, true, () => {
        if (link.current) {
          navigated.current = false
          programmaticClick.current = true
          try {
            link.current.click()
          } finally {
            programmaticClick.current = false
          }
          return navigated.current
        }
        void navigate(clientDestination)
        return true
      })
      if (status) submitClientResult(targetTool, status)
    }
    toast.show({
      id: toastId,
      tone: 'info',
      persistent: true,
      onUserDismiss: cancel,
      title: (
        <LocalizedText ns="jio">
          {(translate) =>
            translate(($) => $.navigationPrompt.title, {
              target: navigationTargetLabel(translate, target),
            })
          }
        </LocalizedText>
      ),
      description: (
        <LocalizedText ns="jio">
          {(translate) => translate(($) => $.navigationPrompt.description)}
        </LocalizedText>
      ),
      actions: (
        <>
          <Button size="sm" width="compact" onClick={confirm}>
            <LocalizedText ns="jio">
              {(translate) => translate(($) => $.navigationPrompt.confirm)}
            </LocalizedText>
          </Button>
          <Button size="sm" width="compact" variant="secondary" motion="rise" onClick={cancel}>
            <LocalizedText ns="jio">
              {(translate) => translate(($) => $.navigationPrompt.cancel)}
            </LocalizedText>
          </Button>
        </>
      ),
    })
    return () => {
      if (!resolved) {
        resolved = true
        toast.dismiss(toastId)
      }
    }
  }, [
    active,
    disabled,
    task.processing,
    clientId,
    clientOperationId,
    clientRevision,
    clientDestination,
    visible,
    navigate,
    toast,
    submitClientResult,
  ])
  const embedded = !!children
  const names = useMemo(
    () => t(($) => $.toolNames, { returnObjects: true }) as Record<string, string>,
    [t],
  )
  const render = useCallback(
    (entryId?: string | null, operationId?: string | null, settled = false) => {
      const toolsRunning = !settled && task.processing
      const selected = [...tools]
        .reverse()
        .filter(
          (tool) =>
            (entryId === undefined || (tool.assistantEntryId ?? null) === entryId) &&
            (!operationId || tool.operationId === operationId),
        )
      if (embedded && !selected.length) return null
      const sentQuestion = (tool: AgentTool) =>
        embedded && tool.name === 'ask_user' && tool.state === 'SUCCEEDED'
          ? readAgentQuestions(tool.arguments)
          : undefined
      const renderTool = (tool: AgentTool) => {
        const questions = sentQuestion(tool)
        if (questions)
          return (
            <JioProcess
              key={tool.id}
              title={t(($) => $.questionSent)}
              running={false}
              expand={false}
            >
              <div className={styles.sentQuestions}>
                {questions.map((question) => (
                  <section key={question.id}>
                    <p>{question.text}</p>
                    <ol>
                      {question.options.map((option) => (
                        <li key={option}>
                          {option}
                          {option === question.recommendedOption
                            ? t(($) => $.questionRecommendedSuffix)
                            : ''}
                        </li>
                      ))}
                    </ol>
                  </section>
                ))}
              </div>
            </JioProcess>
          )
        return (
          <article
            key={tool.id}
            className={styles.agentTool}
            data-state={tool.state}
            data-presentation={embedded ? 'text' : undefined}
          >
            <div className={styles.row}>
              <strong
                data-running-text={(embedded && tool.state === 'NEW' && toolsRunning) || undefined}
              >
                {names[tool.name] ?? t(($) => $.toolUnknown)}
              </strong>
              {!embedded && (
                <span className={styles.agentState} role="status">
                  {tool.name === 'ask_user' && tool.state === 'SUCCEEDED'
                    ? t(($) =>
                        tool.operationId === task.lastTurnOperationId &&
                        task.questions.length > 0 &&
                        task.displayState === 'WAITING'
                          ? $.questionWaiting
                          : $.questionClosed,
                      )
                    : t(($) => $.toolStates[tool.state])}
                </span>
              )}
            </div>
            {tool.name === 'ask_user' &&
              tool.state === 'SUCCEEDED' &&
              !(
                embedded &&
                tool.operationId === task.lastTurnOperationId &&
                task.questions.length > 0 &&
                task.displayState === 'WAITING'
              ) &&
              readAgentQuestions(tool.arguments) && (
                <AgentQuestions
                  questions={readAgentQuestions(tool.arguments)!}
                  task={task}
                  current={
                    tool.operationId === task.lastTurnOperationId &&
                    task.questions.length > 0 &&
                    task.displayState === 'WAITING' &&
                    task.status === 'OPEN'
                  }
                  disabled={disabled || task.processing}
                  run={run}
                />
              )}
            {tool.preview &&
              ['WAITING', 'SUGGESTED'].includes(tool.state) &&
              tool.name !== 'navigate' && (
                <div className={embedded ? styles.agentTextComparison : styles.comparison}>
                  <section>
                    <h4>{t(($) => $.before)}</h4>
                    <AgentValue value={tool.preview.before} plain={embedded} />
                  </section>
                  <section>
                    <h4>{t(($) => $.after)}</h4>
                    <AgentValue value={tool.preview.after} plain={embedded} />
                  </section>
                </div>
              )}
            {tool.state === 'WAITING' && (
              <div className={styles.actions}>
                <Button
                  disabled={
                    disabled ||
                    task.processing ||
                    task.status !== 'OPEN' ||
                    task.trustLevel === 'READ_ONLY'
                  }
                  onClick={() => {
                    void run('tools/' + tool.id + '/decision', 'POST', {
                      ...mutation(task.version),
                      previewVersion: tool.revision,
                      accept: true,
                    })
                  }}
                >
                  {t(($) => $.toolConfirm)}
                </Button>
                <Button
                  variant="secondary"
                  motion="rise"
                  disabled={disabled || task.processing || task.status !== 'OPEN'}
                  onClick={() => {
                    void run('tools/' + tool.id + '/decision', 'POST', {
                      ...mutation(task.version),
                      previewVersion: tool.revision,
                      accept: false,
                    })
                  }}
                >
                  {t(($) => $.toolReject)}
                </Button>
              </div>
            )}
            {tool.preview?.advice && ['WAITING', 'SUCCEEDED', 'SUGGESTED'].includes(tool.state) && (
              <JioAdvice advice={tool.preview.advice} />
            )}
            {tool.name === 'research_advice' && tool.state === 'SUCCEEDED' && (
              <JioAdvice advice={readResearchAdvice(tool.result)} />
            )}
            {tool.state === 'WAITING' && isPlan(tool.preview?.after) && (
              <AgentPlanEditor
                key={tool.id + ':' + tool.revision}
                task={task}
                tool={tool}
                plan={tool.preview.after}
                disabled={disabled || task.processing}
                run={run}
              />
            )}
            {tool.preview?.destination && (
              <a
                ref={tool.id === client?.id ? link : undefined}
                href={tool.preview.destination}
                onClick={(event) => {
                  if (event.defaultPrevented) return
                  event.preventDefault()
                  navigated.current = true
                  void navigate(tool.preview!.destination!)
                  if (
                    !programmaticClick.current &&
                    tool.id === client?.id &&
                    isAgentOrigin(tool.operationId)
                  ) {
                    toast.dismiss('agent-navigate-' + tool.id)
                    const status = performAgentNavigation(
                      tool.operationId,
                      tool.id,
                      true,
                      true,
                      () => true,
                    )
                    if (status) submitClientResult(tool, status)
                  }
                }}
              >
                {t(($) => $.toolOpen)} <ArrowIcon direction="up-right" />
              </a>
            )}
            {tool.state === 'CLIENT' && (
              <Button
                disabled={disabled || task.processing}
                onClick={() => {
                  void run('continue', 'POST', mutation(task.version))
                }}
              >
                {t(($) => $.toolContinue)}
              </Button>
            )}
            {toolResource(tool) && (
              <Link to={toolResource(tool)!}>
                {t(($) => $.toolOpen)} <ArrowIcon direction="up-right" />
              </Link>
            )}
          </article>
        )
      }
      const important = (tool: AgentTool) =>
        ['WAITING', 'CLIENT'].includes(tool.state) ||
        (tool.name === 'ask_user' &&
          tool.operationId === task.lastTurnOperationId &&
          task.questions.length > 0 &&
          task.displayState === 'WAITING')
      const groups = new Map<string, AgentTool[]>()
      for (const tool of selected) {
        const key = sentQuestion(tool) ? tool.id : (tool.assistantEntryId ?? tool.operationId)
        const group = groups.get(key) ?? []
        group.push(tool)
        groups.set(key, group)
      }
      return (
        <section className={styles.agentTools} aria-label={t(($) => $.toolProgress)}>
          {!embedded && <h3>{t(($) => $.toolProgress)}</h3>}
          {[...groups].map(([key, group]) =>
            sentQuestion(group[0]) ? (
              renderTool(group[0])
            ) : (
              <div key={key} className={embedded ? styles.agentToolGroup : undefined}>
                <JioProcess
                  expand={expandTools}
                  historical={group.every((tool) => history?.ids.has(tool.id))}
                  running={group.some((tool) => tool.state === 'NEW') && toolsRunning}
                  title={t(($) => $.toolGroup)}
                >
                  {group.map((tool) =>
                    important(tool) ? (
                      <div key={tool.id} className={styles.row}>
                        <strong>{names[tool.name] ?? t(($) => $.toolUnknown)}</strong>
                        <span>{t(($) => $.toolStates[tool.state])}</span>
                      </div>
                    ) : (
                      renderTool(tool)
                    ),
                  )}
                </JioProcess>
                {group.filter(important).map(renderTool)}
              </div>
            ),
          )}
          {!embedded && <AgentFailureNotice task={task} tools={tools} />}
          {!embedded && task.displayState === 'FAILED' && (
            <Button
              disabled={disabled || task.processing}
              onClick={() => {
                void run('continue', 'POST', mutation(task.version))
              }}
            >
              {t(($) => $.toolContinue)}
            </Button>
          )}
        </section>
      )
    },
    [
      tools,
      task,
      disabled,
      run,
      t,
      names,
      embedded,
      client,
      navigate,
      expandTools,
      history,
      toast,
      submitClientResult,
    ],
  )
  if (!children && tools.length === 0 && task.displayState !== 'FAILED') return null
  return children ? children(render, tools, loadedVersion === task.version) : render()
}

export function AgentFailureNotice({ task, tools }: { task: JioTask; tools: AgentTool[] }) {
  const { t } = useTranslation('jio')
  const outcome = agentToolFailureOutcome(tools, task)
  if (!outcome) return null
  return (
    <p className={styles.muted} role="status">
      {t(($) => $.toolFailure[outcome])}
    </p>
  )
}

function toolResource(tool: AgentTool): string | undefined {
  if (
    tool.state !== 'SUCCEEDED' ||
    !tool.result ||
    typeof tool.result !== 'object' ||
    !('data' in tool.result)
  )
    return
  const data = tool.result.data
  if (!data || typeof data !== 'object' || !('id' in data) || typeof data.id !== 'string') return
  if (['plan_create', 'plan_update', 'plan_copy'].includes(tool.name))
    return planDetailRoute(data.id)
  if (['weekly_plan_apply', 'weekly_schedule_update'].includes(tool.name))
    return '/training#schedule'
  if (tool.name.startsWith('workout_')) return '/training/workouts/' + encodeURIComponent(data.id)
  if (['exercise_create', 'exercise_update'].includes(tool.name))
    return '/exercises/' + encodeURIComponent(data.id)
}

function navigationTargetLabel(translate: TFunction<'jio'>, target: AgentNavigationTarget) {
  switch (target) {
    case 'home':
      return translate(($) => $.navigationTargets.home)
    case 'profile':
      return translate(($) => $.navigationTargets.profile)
    case 'account':
      return translate(($) => $.navigationTargets.account)
    case 'aiSettings':
      return translate(($) => $.navigationTargets.aiSettings)
    case 'exercises':
      return translate(($) => $.navigationTargets.exercises)
    case 'exercise':
      return translate(($) => $.navigationTargets.exercise)
    case 'training':
      return translate(($) => $.navigationTargets.training)
    case 'weeklySchedule':
      return translate(($) => $.navigationTargets.weeklySchedule)
    case 'plan':
      return translate(($) => $.navigationTargets.plan)
    case 'planEdit':
      return translate(($) => $.navigationTargets.planEdit)
    case 'history':
      return translate(($) => $.navigationTargets.history)
    case 'workout':
      return translate(($) => $.navigationTargets.workout)
    case 'memories':
      return translate(($) => $.navigationTargets.memories)
    case 'page':
      return translate(($) => $.navigationTargets.page)
  }
}

function AgentPlanEditor({
  task,
  tool,
  plan,
  disabled,
  run,
}: {
  task: JioTask
  tool: AgentTool
  plan: Plan
  disabled: boolean
  run: Run
}) {
  const { t } = useTranslation('jio')
  const [draft, setDraft] = useState(plan)
  const dirty = JSON.stringify(draft) !== JSON.stringify(plan)
  usePageExitWarning(
    dirty,
    t(($) => $.unsynced),
  )
  return (
    <details>
      <summary>{t(($) => $.editToolPlan)}</summary>
      <PlanEditor
        initial={plan}
        planning={{
          onChange: setDraft,
          onSave: () => {
            void run('tools/' + tool.id + '/draft', 'PUT', {
              ...mutation(task.version),
              previewVersion: tool.revision,
              draft: planningDraft(draft),
            })
          },
          disabled,
          canSave: dirty && !disabled,
        }}
      />
    </details>
  )
}

function AgentValue({ value, plain = false }: { value: unknown; plain?: boolean }) {
  const { t } = useTranslation('jio')
  const fields = t(($) => $.valueFields, { returnObjects: true }) as Record<string, string>
  if (value == null || (plain && Array.isArray(value) && !value.length))
    return <p>{t(($) => (plain ? $.toolNoContent : $.toolEmpty))}</p>
  if (isWeeklyPlanPreview(value)) return <JioWeeklyPlanPreview value={value} compact={plain} />
  if (isWeeklyScheduleSnapshot(value)) return <JioWeeklyScheduleSnapshot value={value} />
  if (!plain && isPlan(value)) return <JioArtifact value={value} />
  if (Array.isArray(value))
    return (
      <ol className={plain ? styles.agentTextList : undefined}>
        {value.map((item: unknown, index) => (
          <li key={index}>
            <AgentValue value={item} plain={plain} />
          </li>
        ))}
      </ol>
    )
  if (typeof value === 'object') {
    const envelope = plain && 'status' in value && ('data' in value || 'message' in value)
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([key]) => !envelope || key !== 'status',
    )
    if (plain && 'status' in value && value.status === 'SUCCEEDED' && 'data' in value)
      return <AgentValue value={value.data} plain />
    if (plain && !entries.length) return <p>{t(($) => $.toolNoContent)}</p>
    const titleKey = plain
      ? ['title', 'name'].find(
          (key) => typeof entries.find(([field]) => field === key)?.[1] === 'string',
        )
      : undefined
    const title = entries.find(([key]) => key === titleKey)?.[1]
    const textEntries = plain
      ? entries.filter(
          ([key, item]) =>
            ['content', 'text', 'summary', 'description', 'excerpt', 'message'].includes(key) &&
            typeof item === 'string',
        )
      : []
    const fieldsToShow = entries.filter(
      ([key]) => key !== titleKey && !!fields[key] && !textEntries.some(([field]) => field === key),
    )
    return (
      <section className={plain ? styles.agentTextValue : undefined}>
        {typeof title === 'string' && <h4>{title}</h4>}
        {textEntries.map(([key, item]) => (
          <p key={key}>{String(item)}</p>
        ))}
        {fieldsToShow.length > 0 && (
          <dl className={styles.agentValues}>
            {fieldsToShow.map(([key, item]) => (
              <div key={key}>
                <dt>{fields[key]}</dt>
                <dd>
                  <AgentValue value={item} plain={plain} />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    )
  }
  return (
    <p>
      {typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : ''}
    </p>
  )
}

function isPlan(value: unknown): value is Plan {
  return (
    typeof value === 'object' &&
    value !== null &&
    'exercises' in value &&
    'name' in value &&
    'version' in value &&
    !('status' in value)
  )
}

function isWeeklyScheduleSnapshot(value: unknown): value is WeeklyScheduleView {
  return (
    typeof value === 'object' &&
    value !== null &&
    'exists' in value &&
    'days' in value &&
    Array.isArray((value as { days?: unknown }).days) &&
    'todayDayOfWeek' in value
  )
}
