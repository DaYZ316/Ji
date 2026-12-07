import { type AgentTool, type Entry, type Reasoning, readNavigationPayload } from './jioApi'

export type TurnThoughtStep = {
  kind: 'thought'
  id: string
  entryId: string
  reasoning: Reasoning
  settled: boolean
  interrupted: boolean
}

export type TurnNarrationStep = {
  kind: 'narration'
  id: string
  entryId: string
  text: string
  streaming: boolean
  interrupted: boolean
}

export type TurnToolGroupStep = {
  kind: 'tools'
  id: string
  tools: AgentTool[]
  running: boolean
}

export type TurnNoticeStep = {
  kind: 'notice'
  id: string
  entry: Entry
}

export type TurnErrorStep = {
  kind: 'error'
  id: string
  entry: Entry
}

export type TurnStep =
  TurnThoughtStep | TurnNarrationStep | TurnToolGroupStep | TurnNoticeStep | TurnErrorStep

export type TurnProcessSummary = {
  stepCount: number
  thoughtCount: number
  toolCount: number
  completedToolCount: number
  failedToolCount: number
  durationMs?: number
}

export type AgentTurnBlock = {
  kind: 'turn'
  id: string
  anchorEntryId?: string
  operationId: string | null
  running: boolean
  stopped: boolean
  steps: TurnStep[]
  wrapProcess: boolean
  processSummary: TurnProcessSummary
  finalReply?: {
    entry: Entry
    text: string
    streaming: boolean
    interrupted: boolean
  }
  navTools: AgentTool[]
  footerEntry?: Entry
  footerText: string
  showWorkingPlaceholder: boolean
  hasCompletedTools: boolean
}

export type UserBlock = {
  kind: 'user'
  id: string
  entry: Entry
}

export type ChatBlock = UserBlock | AgentTurnBlock

export type BuildChatBlocksOptions = {
  processing: boolean
  activeOperationId: string | null
  stoppedOperationId: string | null
}

function visibleEntriesFrom(entries: Entry[]): Entry[] {
  const failures = new Map(
    entries
      .filter((entry) => entry.kind === 'ERROR' && entry.operationId)
      .map((entry) => [entry.operationId, entry.id]),
  )
  return entries.filter((entry) => {
    if (!['USER', 'ASSISTANT', 'TOOL', 'ERROR'].includes(entry.kind)) return false
    if (entry.kind === 'TOOL' && (typeof entry.content === 'string' || !entry.content.message))
      return false
    if (entry.kind === 'ERROR' && entry.operationId && failures.get(entry.operationId) !== entry.id)
      return false
    return true
  })
}

function pushToolGroup(steps: TurnStep[], id: string, tools: AgentTool[], running: boolean) {
  if (!tools.length) return
  const previous = steps.at(-1)
  if (previous?.kind === 'tools') {
    const merged = [...previous.tools, ...tools]
    previous.tools = merged
    previous.running = running && merged.some((tool) => tool.state === 'NEW')
    return
  }
  steps.push({
    kind: 'tools',
    id,
    tools: [...tools],
    running: running && tools.some((tool) => tool.state === 'NEW'),
  })
}

function deduplicateNavTools(tools: AgentTool[]): AgentTool[] {
  const byDestination = new Map<string, AgentTool>()
  for (const tool of tools) {
    const payload = readNavigationPayload(tool)
    if (!payload) continue
    byDestination.delete(payload.destination)
    byDestination.set(payload.destination, tool)
  }
  return [...byDestination.values()]
}

function buildTurnBlock(
  groupEntries: Entry[],
  toolsByEntry: Map<string, AgentTool[]>,
  orphanToolsByOp: Map<string, AgentTool[]>,
  options: BuildChatBlocksOptions,
): AgentTurnBlock {
  const turnOperationId = groupEntries.find((entry) => entry.operationId)?.operationId ?? null
  const running =
    options.processing && !!turnOperationId && turnOperationId === options.activeOperationId
  const stopped = !!turnOperationId && turnOperationId === options.stoppedOperationId

  let lastAssistant: Entry | undefined
  for (let index = groupEntries.length - 1; index >= 0; index--) {
    const candidate = groupEntries[index]
    if (candidate?.kind === 'ASSISTANT' && typeof candidate.content !== 'string') {
      lastAssistant = candidate
      break
    }
  }

  let finalReplyEntry: Entry | undefined
  if (lastAssistant && typeof lastAssistant.content !== 'string') {
    const lastWorkTools = (toolsByEntry.get(lastAssistant.id) ?? []).filter(
      (tool) => tool.name !== 'navigate',
    )
    const lastText = lastAssistant.content.rationale ?? ''
    if (
      lastWorkTools.length === 0 &&
      (lastText.length > 0 || lastAssistant.content.streamState === 'INTERRUPTED')
    ) {
      finalReplyEntry = lastAssistant
    }
  }

  const steps: TurnStep[] = []
  const rawNavTools: AgentTool[] = []
  let finalReply: AgentTurnBlock['finalReply']
  let lastTextEntry: { entry: Entry; text: string } | undefined
  let hasActiveThought = false
  let hasActiveText = false
  let hasActiveTools = false

  groupEntries.forEach((entry, index) => {
    if (entry.kind === 'TOOL' && typeof entry.content !== 'string' && entry.content.message) {
      steps.push({ kind: 'notice', id: entry.id, entry })
      return
    }

    if (entry.kind === 'ERROR') {
      steps.push({ kind: 'error', id: entry.id, entry })
      return
    }

    if (entry.kind !== 'ASSISTANT' || typeof entry.content === 'string') return

    const entryTools = toolsByEntry.get(entry.id) ?? []
    for (const tool of entryTools) {
      if (tool.name === 'navigate') rawNavTools.push(tool)
    }
    const workTools = entryTools.filter((tool) => tool.name !== 'navigate')
    const text = entry.content.rationale ?? ''
    const isStreaming = running && entry.content.streamState === 'STREAMING'
    const hasLaterEntry = index < groupEntries.length - 1
    const interrupted =
      entry.content.streamState === 'INTERRUPTED' || (stopped && !text && !hasLaterEntry)

    if (entry.content.reasoning?.text) {
      const settled =
        !running ||
        hasLaterEntry ||
        text.length > 0 ||
        entryTools.length > 0 ||
        entry.content.streamState !== 'STREAMING'
      if (!settled && entry.content.reasoning.state === 'STREAMING') hasActiveThought = true
      steps.push({
        kind: 'thought',
        id: entry.id + ':thought',
        entryId: entry.id,
        reasoning: entry.content.reasoning,
        settled,
        interrupted,
      })
    }

    if (text) lastTextEntry = { entry, text }
    if (isStreaming && text.length > 0) hasActiveText = true

    if (entry === finalReplyEntry) {
      finalReply = {
        entry,
        text,
        streaming: isStreaming,
        interrupted,
      }
    } else if (text || entry.content.streamState === 'INTERRUPTED') {
      steps.push({
        kind: 'narration',
        id: entry.id + ':narration',
        entryId: entry.id,
        text,
        streaming: isStreaming,
        interrupted,
      })
    }

    if (workTools.length > 0) {
      if (running && workTools.some((tool) => tool.state === 'NEW')) hasActiveTools = true
      pushToolGroup(steps, entry.id + ':tools', workTools, running)
    }
  })

  if (turnOperationId) {
    const orphans = orphanToolsByOp.get(turnOperationId) ?? []
    const orphanWork: AgentTool[] = []
    for (const tool of orphans) {
      if (tool.name === 'navigate') rawNavTools.push(tool)
      else orphanWork.push(tool)
    }
    if (orphanWork.length > 0) {
      if (running && orphanWork.some((tool) => tool.state === 'NEW')) hasActiveTools = true
      pushToolGroup(steps, turnOperationId + ':orphan-tools', orphanWork, running)
    }
  }

  const navTools = deduplicateNavTools(rawNavTools)
  const canShowFooter = !running && !finalReply?.streaming
  const footerCandidate = finalReply?.text
    ? { entry: finalReply.entry, text: finalReply.text }
    : lastTextEntry
  const footerEntry = canShowFooter ? footerCandidate?.entry : undefined
  const footerText = canShowFooter ? (footerCandidate?.text ?? '') : ''

  const hasCompletedTools = steps.some(
    (step) => step.kind === 'tools' && step.tools.some((tool) => tool.state === 'SUCCEEDED'),
  )

  let stepCount = 0
  let thoughtCount = 0
  let toolCount = 0
  let completedToolCount = 0
  let failedToolCount = 0
  let thoughtDurationSum = 0
  const timestamps: number[] = []

  const pushTimestamp = (iso?: string) => {
    if (!iso) return
    const ms = Date.parse(iso)
    if (Number.isFinite(ms)) timestamps.push(ms)
  }

  for (const entry of groupEntries) {
    pushTimestamp(entry.createdAt)
  }

  for (const step of steps) {
    if (step.kind === 'notice' || step.kind === 'error') continue
    stepCount += 1
    if (step.kind === 'thought') {
      thoughtCount += 1
      if (
        typeof step.reasoning.startedAtMs === 'number' &&
        Number.isFinite(step.reasoning.startedAtMs)
      ) {
        timestamps.push(step.reasoning.startedAtMs)
      }
      if (
        typeof step.reasoning.durationMs === 'number' &&
        Number.isFinite(step.reasoning.durationMs)
      ) {
        thoughtDurationSum += step.reasoning.durationMs
      }
    } else if (step.kind === 'tools') {
      for (const tool of step.tools) {
        toolCount += 1
        if (tool.state === 'SUCCEEDED') completedToolCount += 1
        else if (tool.state === 'FAILED') failedToolCount += 1
        pushTimestamp(tool.createdAt)
      }
    }
  }

  let durationMs: number | undefined
  if (timestamps.length >= 2) {
    const minMs = Math.min(...timestamps)
    const maxMs = Math.max(...timestamps)
    if (maxMs - minMs >= 1000) durationMs = maxMs - minMs
  }
  if (durationMs === undefined && thoughtDurationSum >= 1000) {
    durationMs = thoughtDurationSum
  }

  const processSummary: TurnProcessSummary = {
    stepCount,
    thoughtCount,
    toolCount,
    completedToolCount,
    failedToolCount,
    ...(durationMs !== undefined ? { durationMs } : {}),
  }

  const anchorEntryId = finalReply?.entry.id ?? groupEntries.at(-1)?.id
  const turnId = turnOperationId
    ? 'turn-' + turnOperationId
    : 'turn-' + (groupEntries[0]?.id ?? 'empty')

  return {
    kind: 'turn',
    id: turnId,
    anchorEntryId,
    operationId: turnOperationId,
    running,
    stopped,
    steps,
    wrapProcess: !running && stepCount >= 2,
    processSummary,
    ...(finalReply ? { finalReply } : {}),
    navTools,
    ...(footerEntry ? { footerEntry } : {}),
    footerText,
    showWorkingPlaceholder: running && !hasActiveThought && !hasActiveText && !hasActiveTools,
    hasCompletedTools,
  }
}

export function buildChatBlocks(
  entries: Entry[],
  tools: AgentTool[],
  options: BuildChatBlocksOptions,
): ChatBlock[] {
  const visible = visibleEntriesFrom(entries)
  const chronologicalTools = [...tools].reverse()
  const toolsByEntry = new Map<string, AgentTool[]>()
  const assistantIds = new Set(
    visible.filter((entry) => entry.kind === 'ASSISTANT').map((e) => e.id),
  )
  const orphanToolsByOp = new Map<string, AgentTool[]>()

  for (const tool of chronologicalTools) {
    if (tool.assistantEntryId && assistantIds.has(tool.assistantEntryId)) {
      const list = toolsByEntry.get(tool.assistantEntryId) ?? []
      list.push(tool)
      toolsByEntry.set(tool.assistantEntryId, list)
    } else if (tool.operationId) {
      const list = orphanToolsByOp.get(tool.operationId) ?? []
      list.push(tool)
      orphanToolsByOp.set(tool.operationId, list)
    }
  }

  const blocks: ChatBlock[] = []
  let currentGroup: Entry[] = []
  let currentOp: string | null = null

  const flushGroup = () => {
    if (!currentGroup.length) return
    blocks.push(buildTurnBlock(currentGroup, toolsByEntry, orphanToolsByOp, options))
    currentGroup = []
    currentOp = null
  }

  for (const entry of visible) {
    if (entry.kind === 'USER') {
      flushGroup()
      blocks.push({ kind: 'user', id: entry.id, entry })
      continue
    }
    const entryOp = entry.operationId ?? null
    if (currentGroup.length > 0 && currentOp && entryOp && currentOp !== entryOp) {
      flushGroup()
    }
    currentGroup.push(entry)
    if (!currentOp && entryOp) currentOp = entryOp
  }
  flushGroup()

  if (options.processing && !blocks.some((block) => block.kind === 'turn' && block.running)) {
    blocks.push({
      kind: 'turn',
      id: 'pending-' + (options.activeOperationId ?? 'turn'),
      operationId: options.activeOperationId,
      running: true,
      stopped: false,
      steps: [],
      wrapProcess: false,
      processSummary: {
        stepCount: 0,
        thoughtCount: 0,
        toolCount: 0,
        completedToolCount: 0,
        failedToolCount: 0,
      },
      navTools: [],
      footerText: '',
      showWorkingPlaceholder: true,
      hasCompletedTools: false,
    })
  }

  return blocks
}
