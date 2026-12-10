import { type FormEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ApiError, requestJson } from '@/shared/api/client'
import { FloatingField } from '@/shared/ui/FloatingField'
import { NumberField } from '@/shared/ui/NumberField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { TextButton } from '@/shared/ui/TextButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import type { ExerciseChoice } from '@/shared/exercises/catalog'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useBackClick } from '@/shared/lib/backNavigation'
import { usePageExitWarning } from './usePageExitWarning'
import { useTrainingMutation } from './useTrainingResource'
import {
  defaultTarget,
  type Plan,
  planBody,
  type PlanItem,
  planPath,
  type Target,
  write,
} from './api'
import { RecordLabel, ValuesFields, ValuesText } from './ValuesFields'
import { exerciseName } from './exerciseName'
import { type ValueField, valueFields } from './values'
import styles from './PlanEditor.module.css'

const reorderMotion = { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
const removalDuration = 300
const padded = (value: number) => String(value).padStart(2, '0')

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function buildSetKeyMap(exercises: PlanItem[]): Record<string, string[]> {
  const keys: Record<string, string[]> = {}
  for (const item of exercises) {
    keys[item.id] = item.sets.map(() => crypto.randomUUID())
  }
  return keys
}

function hasAnySetValue(item: PlanItem, set: Target | undefined) {
  if (!set) return false
  return valueFields(item.recordType).some((field) => set.values[field] !== null)
}

function hasSetDifference(item: PlanItem) {
  if (item.sets.length <= 1) return false
  const first = item.sets[0]
  const fields = valueFields(item.recordType)
  const firstHasValues = hasAnySetValue(item, first) || first.restSeconds !== null
  if (!firstHasValues) return false
  return item.sets.slice(1).some((set) => {
    if (set.restSeconds !== first.restSeconds) return true
    return fields.some((field) => set.values[field] !== first.values[field])
  })
}

type EditorState = {
  plan: Plan
  setKeys: Record<string, string[]>
}

type PlanningEditor = {
  onChange: (draft: Plan) => void
  onSave: () => void
  disabled: boolean
  canSave: boolean
}

export function PlanEditor({ initial, planning }: { initial: Plan; planning?: PlanningEditor }) {
  const { t: common } = useTranslation('common')
  const { t } = useTranslation('training')
  const reveal = useReveal<HTMLDivElement>()
  const toast = useToast()
  const navigate = useNavigate()
  const handleBackClick = useBackClick()
  const [editor, setEditor] = useState<EditorState>(() => ({
    plan: initial,
    setKeys: buildSetKeyMap(initial.exercises),
  }))
  const draft = editor.plan
  const setKeys = editor.setKeys
  const [baseline, setBaseline] = useState(JSON.stringify(initial))
  const [pending, setPending] = useState<ReturnType<typeof planBody>>()
  const [conflict, setConflict] = useState(false)
  const { busy: saving, run } = useTrainingMutation()
  const busy = saving || !!planning?.disabled
  const form = useRef<HTMLFormElement>(null)
  const dirty = JSON.stringify(draft) !== baseline
  const formId = useId()
  const list = useRef<HTMLOListElement>(null)
  const outlineRef = useRef<HTMLOListElement>(null)
  const mobileOutlineListRef = useRef<HTMLDivElement>(null)
  const mobileOutlineRefs = useRef(new Map<string, HTMLButtonElement>())
  const pickerDialog = useRef<HTMLDialogElement>(null)
  const positions = useRef<{ moved: string; focused: boolean; tops: Map<string, number> }>(null)
  const timers = useRef(new Set<number>())
  const bannerTimer = useRef<number | undefined>(undefined)
  const focusEmptyAfterRemove = useRef(false)

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() =>
    !planning &&
    initial.exercises.length >= 2 &&
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 767px)').matches
      ? new Set(initial.exercises.slice(1).map((item) => item.id))
      : new Set(),
  )
  const [enteringItemId, setEnteringItemId] = useState('')
  const [enteringSetKey, setEnteringSetKey] = useState('')
  const [removingItemIds, setRemovingItemIds] = useState<Set<string>>(() => new Set())
  const [removingSetKeys, setRemovingSetKeys] = useState<Set<string>>(() => new Set())
  const [movedItemId, setMovedItemId] = useState('')
  const [highlightedItemId, setHighlightedItemId] = useState('')
  const [syncedItemId, setSyncedItemId] = useState('')
  const [srAnnouncement, setSrAnnouncement] = useState('')
  const [activeItemId, setActiveItemId] = useState(initial.exercises[0]?.id ?? '')

  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerMounted, setPickerMounted] = useState(false)
  const [sessionAddedIds, setSessionAddedIds] = useState<string[]>([])
  const [addedBannerName, setAddedBannerName] = useState('')
  const [addedBannerVisible, setAddedBannerVisible] = useState(false)
  const addedPill = usePresence(addedBannerVisible, removalDuration)
  const conflictNotice = usePresence(conflict, removalDuration)
  const pendingNotice = usePresence(!!pending && !busy, removalDuration)

  function scheduleTimer(fn: () => void, delay: number) {
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      fn()
    }, delay)
    timers.current.add(id)
    return id
  }

  useEffect(() => {
    const activeTimers = timers.current
    return () => {
      activeTimers.forEach((id) => window.clearTimeout(id))
      activeTimers.clear()
    }
  }, [])

  const setDraft = (updater: (old: Plan) => Plan) => {
    setEditor((old) => ({ ...old, plan: updater(old.plan) }))
  }

  const activeExercises = draft.exercises.filter((item) => !removingItemIds.has(item.id))
  const totalSets = activeExercises.reduce((sum, item) => {
    const keys = setKeys[item.id] ?? []
    const active = item.sets.filter((_, i) => !removingSetKeys.has(keys[i] ?? '')).length
    return sum + active
  }, 0)
  const restSeconds = activeExercises
    .flatMap((item) => {
      const keys = setKeys[item.id] ?? []
      return item.sets
        .filter((_, i) => !removingSetKeys.has(keys[i] ?? ''))
        .map((set) => set.restSeconds ?? item.restSeconds)
    })
    .slice(0, -1)
    .reduce((sum, value) => sum + value, 0)
  const restInMinutes = restSeconds >= 60
  const order = draft.exercises.map((item) => item.id).join('|')
  const allCollapsed =
    activeExercises.length > 0 && activeExercises.every((item) => collapsedIds.has(item.id))
  const activeOutlineId = activeExercises.some((item) => item.id === activeItemId)
    ? activeItemId
    : (activeExercises[0]?.id ?? '')

  useLayoutEffect(() => {
    const before = positions.current
    positions.current = null
    const node = list.current
    if (!before || !node) return
    const moved = node.querySelector<HTMLElement>(`[data-item-id="${before.moved}"]`)
    const active = document.activeElement
    const lostFocus = !active || !moved?.contains(active) || active.matches(':disabled')
    if (before.focused && moved && lostFocus) {
      moved.querySelector<HTMLButtonElement>('[data-move]:enabled')?.focus({ preventScroll: true })
    }
    moved?.scrollIntoView({ block: 'nearest' })
    if (prefersReducedMotion()) return
    const animations: Animation[] = []
    node.querySelectorAll<HTMLElement>('[data-item-id]').forEach((element) => {
      const id = element.dataset.itemId ?? ''
      const top = before.tops.get(id)
      if (top === undefined) return
      const delta = top - element.getBoundingClientRect().top
      if (Math.abs(delta) < 1) return
      const keyframes =
        id === before.moved
          ? [{ transform: `translateY(${delta}px) scale(1.012)` }, { transform: 'none' }]
          : [{ transform: `translateY(${delta}px)` }, { transform: 'none' }]
      animations.push(element.animate(keyframes, reorderMotion))
    })
    return () => animations.forEach((animation) => animation.cancel())
  }, [order])

  const onDraftChange = planning?.onChange
  useEffect(() => {
    onDraftChange?.(draft)
  }, [draft, onDraftChange])

  usePageExitWarning(
    !planning && (dirty || !!pending),
    t(($) => $.leavePlan),
  )

  useEffect(() => {
    if (planning || draft.exercises.length === 0) return
    const container = list.current
    if (!container) return
    let frame = 0
    const syncActive = () => {
      frame = 0
      const cards = Array.from(container.querySelectorAll<HTMLElement>('[data-item-id]')).filter(
        (card) => !card.hasAttribute('data-removing'),
      )
      if (cards.length === 0) return
      const readingLine = Math.min(200, window.innerHeight * 0.3)
      let current = cards[0]
      for (const card of cards) {
        if (card.getBoundingClientRect().top > readingLine) break
        current = card
      }
      const last = cards.at(-1)
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (
        last &&
        maxScroll > 4 &&
        window.scrollY >= maxScroll - 4 &&
        last.getBoundingClientRect().top < window.innerHeight
      ) {
        current = last
      }
      const nextId = current.dataset.itemId ?? ''
      if (nextId) {
        setActiveItemId((old) => (old === nextId ? old : nextId))
      }
    }
    const schedule = () => {
      if (frame) return
      frame = window.requestAnimationFrame(syncActive)
    }
    syncActive()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [order, planning, draft.exercises.length, removingItemIds])

  useEffect(() => {
    const nav = outlineRef.current
    if (!nav || !activeOutlineId) return
    const currentLink = nav.querySelector<HTMLElement>('[aria-current="location"]')
    if (!currentLink) return
    const navRect = nav.getBoundingClientRect()
    const linkRect = currentLink.getBoundingClientRect()
    if (linkRect.top < navRect.top + 4) {
      nav.scrollTop += linkRect.top - navRect.top - 4
    } else if (linkRect.bottom > navRect.bottom - 4) {
      nav.scrollTop += linkRect.bottom - navRect.bottom + 4
    }
  }, [activeOutlineId])

  useEffect(() => {
    const container = mobileOutlineListRef.current
    if (!container || !activeOutlineId) return
    const pill = mobileOutlineRefs.current.get(activeOutlineId)
    if (!pill) return
    const cRect = container.getBoundingClientRect()
    const pRect = pill.getBoundingClientRect()
    if (pRect.left < cRect.left + 8) {
      container.scrollLeft += pRect.left - cRect.left - 8
    } else if (pRect.right > cRect.right - 8) {
      container.scrollLeft += pRect.right - cRect.right + 8
    }
  }, [activeOutlineId])

  useEffect(() => {
    const dialog = pickerDialog.current
    if (!pickerOpen || !dialog) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    const focusFrame = window.requestAnimationFrame(() => {
      dialog.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true })
    })
    return () => {
      window.cancelAnimationFrame(focusFrame)
      if (dialog.open) dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) {
        trigger.focus({ preventScroll: true })
      }
    }
  }, [pickerOpen])

  useEffect(() => {
    if (draft.exercises.length === 0 && focusEmptyAfterRemove.current) {
      focusEmptyAfterRemove.current = false
      window.requestAnimationFrame(() => {
        form.current?.querySelector<HTMLElement>('[data-empty-add]')?.focus({ preventScroll: true })
      })
    }
  }, [draft.exercises.length])

  function triggerHighlight(itemId: string) {
    if (prefersReducedMotion()) return
    setHighlightedItemId(itemId)
    scheduleTimer(() => setHighlightedItemId((cur) => (cur === itemId ? '' : cur)), 880)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const formEl = form.current
    if (!formEl) return
    const invalidElements = Array.from(formEl.querySelectorAll<HTMLElement>(':invalid'))
    const collapsedInvalidIds = new Set<string>()
    for (const element of invalidElements) {
      const card = element.closest<HTMLElement>('[data-item-id]')
      const itemId = card?.dataset.itemId
      if (itemId && collapsedIds.has(itemId)) {
        collapsedInvalidIds.add(itemId)
      }
    }
    if (collapsedInvalidIds.size > 0) {
      setCollapsedIds((old) => {
        const next = new Set(old)
        collapsedInvalidIds.forEach((id) => next.delete(id))
        return next
      })
      window.requestAnimationFrame(() => {
        form.current?.reportValidity()
      })
      return
    }
    if (!formEl.reportValidity()) return
    if (planning) {
      planning.onSave()
      return
    }
    const body = pending ?? planBody(draft)
    setPending(body)
    void run(
      async (signal) => {
        try {
          return await write<Plan>(
            planPath(draft.id || undefined),
            draft.id ? 'PUT' : 'POST',
            body,
            signal,
          )
        } catch (error: unknown) {
          if (error instanceof ApiError && error.status === 409 && draft.id) {
            const latest = await requestJson<Plan>(planPath(draft.id), { signal })
            if (!signal.aborted) {
              setDraft((old) => ({ ...old, version: latest.version }))
              setPending(undefined)
              setConflict(true)
            }
          }
          throw error
        }
      },
      (saved) => {
        toast.show({ tone: 'success', title: t(($) => $.saved) })
        setPending(undefined)
        setConflict(false)
        setBaseline(JSON.stringify(saved))
        setCollapsedIds((prev) => {
          const next = new Set<string>()
          saved.exercises.forEach((savedItem, idx) => {
            const oldId = draft.exercises[idx]?.id
            if (oldId && prev.has(oldId)) next.add(savedItem.id)
          })
          return next
        })
        setEditor({
          plan: saved,
          setKeys: buildSetKeyMap(saved.exercises),
        })
        if (!initial.id) void navigate('/training/plans/' + saved.id, { replace: true })
      },
      (error) => {
        if (error instanceof ApiError && error.status < 500) setPending(undefined)
      },
    )
  }

  function add(choice: ExerciseChoice) {
    if (busy || !!pending || draft.exercises.length >= 50) return
    const itemId = crypto.randomUUID()
    const item: PlanItem = {
      id: itemId,
      exerciseId: choice.id,
      name: choice.name,
      recordType: choice.recordType,
      restSeconds: 90,
      notes: '',
      sets: Array.from({ length: 3 }, defaultTarget),
      snapshot: choice,
    }
    const newRowKeys = item.sets.map(() => crypto.randomUUID())
    setEditor((old) => ({
      plan: { ...old.plan, exercises: [...old.plan.exercises, item] },
      setKeys: { ...old.setKeys, [itemId]: newRowKeys },
    }))
    setEnteringItemId(itemId)
    scheduleTimer(() => setEnteringItemId((cur) => (cur === itemId ? '' : cur)), 520)
    setSessionAddedIds((old) => [...old, itemId])
    const displayName = exerciseName(item, getLocale())
    if (bannerTimer.current !== undefined) {
      window.clearTimeout(bannerTimer.current)
      timers.current.delete(bannerTimer.current)
    }
    setAddedBannerName(displayName)
    setAddedBannerVisible(true)
    bannerTimer.current = scheduleTimer(() => {
      bannerTimer.current = undefined
      setAddedBannerVisible(false)
    }, 2400)
  }

  function openPicker() {
    if (busy || !!pending || draft.exercises.length >= 50) return
    setSessionAddedIds([])
    setAddedBannerVisible(false)
    setPickerMounted(true)
    setPickerOpen(true)
  }

  function closePicker() {
    const firstAdded = sessionAddedIds[0]
    setPickerOpen(false)
    setAddedBannerVisible(false)
    if (!firstAdded) return
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const target = list.current?.querySelector<HTMLElement>(`[data-item-id="${firstAdded}"]`)
        if (!target) return
        target.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'nearest',
        })
        triggerHighlight(firstAdded)
        if (!document.activeElement || document.activeElement === document.body) {
          target.querySelector<HTMLElement>('[data-card-toggle]')?.focus({ preventScroll: true })
        }
      })
    })
  }

  function update(index: number, change: Partial<PlanItem>) {
    setDraft((old) => ({
      ...old,
      exercises: old.exercises.map((item, i) => (i === index ? { ...item, ...change } : item)),
    }))
  }

  function addSet(itemId: string, index: number) {
    if (busy || !!pending) return
    const item = draft.exercises[index]
    if (!item || item.sets.length >= 30) return
    const last = item.sets.at(-1)
    const nextTarget: Target = last
      ? {
          values: { ...last.values },
          restSeconds: last.restSeconds,
          setType: last.setType,
          rpe: last.rpe,
        }
      : defaultTarget()
    const nextKey = crypto.randomUUID()
    setEditor((old) => ({
      plan: {
        ...old.plan,
        exercises: old.plan.exercises.map((entry, i) =>
          i === index ? { ...entry, sets: [...entry.sets, nextTarget] } : entry,
        ),
      },
      setKeys: {
        ...old.setKeys,
        [itemId]: [...(old.setKeys[itemId] ?? []), nextKey],
      },
    }))
    setEnteringSetKey(nextKey)
    scheduleTimer(() => setEnteringSetKey((cur) => (cur === nextKey ? '' : cur)), 450)
  }

  function finalizeRemoveSet(itemId: string, targetKey: string) {
    setRemovingSetKeys((old) => {
      if (!old.has(targetKey)) return old
      const next = new Set(old)
      next.delete(targetKey)
      return next
    })
    setEditor((old) => {
      const keys = old.setKeys[itemId] ?? []
      const removeIdx = keys.indexOf(targetKey)
      if (removeIdx === -1) return old
      const targetItem = old.plan.exercises.find((item) => item.id === itemId)
      if (!targetItem || targetItem.sets.length <= 1) return old
      return {
        plan: {
          ...old.plan,
          exercises: old.plan.exercises.map((item) =>
            item.id === itemId
              ? { ...item, sets: item.sets.filter((_, i) => i !== removeIdx) }
              : item,
          ),
        },
        setKeys: {
          ...old.setKeys,
          [itemId]: keys.filter((_, i) => i !== removeIdx),
        },
      }
    })
  }

  function requestRemoveSet(itemId: string, rowKey: string) {
    if (busy || !!pending || removingSetKeys.has(rowKey)) return
    const item = draft.exercises.find((entry) => entry.id === itemId)
    if (!item) return
    const keys = setKeys[itemId] ?? []
    const activeSets = item.sets.filter((_, i) => !removingSetKeys.has(keys[i] ?? '')).length
    if (activeSets <= 1) return

    const cardNode = list.current?.querySelector<HTMLElement>(`[data-item-id="${itemId}"]`)
    const rowNode = cardNode?.querySelector<HTMLElement>(`[data-set-key="${rowKey}"]`)
    if (rowNode && rowNode.contains(document.activeElement)) {
      const siblings = Array.from(cardNode?.querySelectorAll<HTMLElement>('[data-set-key]') ?? [])
      const idx = siblings.indexOf(rowNode)
      const remainingSiblings = siblings.filter(
        (node, i) => i !== idx && !node.hasAttribute('data-removing'),
      )
      const nextTarget =
        siblings.slice(idx + 1).find((node) => !node.hasAttribute('data-removing')) ??
        remainingSiblings.at(-1)
      const focusTarget =
        nextTarget?.querySelector<HTMLElement>('button:enabled, input:not(:disabled)') ??
        cardNode?.querySelector<HTMLElement>('[data-add-set]')
      focusTarget?.focus({ preventScroll: true })
    }

    if (prefersReducedMotion()) {
      finalizeRemoveSet(itemId, rowKey)
      return
    }
    setRemovingSetKeys((old) => new Set(old).add(rowKey))
    scheduleTimer(() => finalizeRemoveSet(itemId, rowKey), removalDuration)
  }

  function finalizeRemoveItem(itemId: string) {
    setRemovingItemIds((old) => {
      if (!old.has(itemId)) return old
      const next = new Set(old)
      next.delete(itemId)
      return next
    })
    setCollapsedIds((old) => {
      if (!old.has(itemId)) return old
      const next = new Set(old)
      next.delete(itemId)
      return next
    })
    setEditor((old) => {
      const restKeys = { ...old.setKeys }
      delete restKeys[itemId]
      return {
        plan: {
          ...old.plan,
          exercises: old.plan.exercises.filter((item) => item.id !== itemId),
        },
        setKeys: restKeys,
      }
    })
  }

  function requestRemoveItem(itemId: string) {
    if (busy || !!pending || removingItemIds.has(itemId)) return
    const cardNode = list.current?.querySelector<HTMLElement>(`[data-item-id="${itemId}"]`)
    if (cardNode && cardNode.contains(document.activeElement)) {
      const allCards = Array.from(
        list.current?.querySelectorAll<HTMLElement>('[data-item-id]') ?? [],
      )
      const idx = allCards.indexOf(cardNode)
      const remaining = allCards.filter(
        (node, i) => i !== idx && !node.hasAttribute('data-removing'),
      )
      const neighbor =
        allCards.slice(idx + 1).find((node) => !node.hasAttribute('data-removing')) ??
        remaining.at(-1)
      if (neighbor) {
        neighbor.querySelector<HTMLElement>('[data-card-toggle]')?.focus({ preventScroll: true })
      } else {
        focusEmptyAfterRemove.current = true
      }
    }

    if (prefersReducedMotion()) {
      finalizeRemoveItem(itemId)
      return
    }
    setRemovingItemIds((old) => new Set(old).add(itemId))
    scheduleTimer(() => finalizeRemoveItem(itemId), removalDuration)
  }

  function move(index: number, direction: -1 | 1) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= draft.exercises.length) return
    const movedId = draft.exercises[index].id
    const node = list.current
    if (node) {
      positions.current = {
        moved: movedId,
        focused: node.contains(document.activeElement),
        tops: new Map(
          Array.from(node.querySelectorAll<HTMLElement>('[data-item-id]'), (element) => [
            element.dataset.itemId ?? '',
            element.getBoundingClientRect().top,
          ]),
        ),
      }
    }
    setDraft((old) => {
      const exercises = [...old.exercises]
      ;[exercises[index], exercises[targetIndex]] = [exercises[targetIndex], exercises[index]]
      return { ...old, exercises }
    })
    if (!prefersReducedMotion()) {
      setMovedItemId(movedId)
      scheduleTimer(() => setMovedItemId((cur) => (cur === movedId ? '' : cur)), 880)
    }
  }

  function toggleCollapsed(itemId: string) {
    setCollapsedIds((old) => {
      const next = new Set(old)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  function toggleAllCollapsed() {
    if (allCollapsed) {
      setCollapsedIds(new Set())
    } else {
      setCollapsedIds(new Set(activeExercises.map((item) => item.id)))
    }
  }

  function applyFirstSetToAll(itemId: string, index: number) {
    const item = draft.exercises[index]
    if (!item || item.sets.length <= 1) return
    const first = item.sets[0]
    const cardNode = list.current?.querySelector<HTMLElement>(`[data-item-id="${itemId}"]`)
    const activeEl = document.activeElement
    if (activeEl instanceof HTMLElement && cardNode?.contains(activeEl)) {
      cardNode.querySelector<HTMLElement>('[data-add-set]')?.focus({ preventScroll: true })
    }
    update(index, {
      sets: item.sets.map((set, setIndex) =>
        setIndex === 0
          ? set
          : {
              ...set,
              values: { ...first.values },
              restSeconds: first.restSeconds,
            },
      ),
    })
    if (!prefersReducedMotion()) {
      setSyncedItemId(itemId)
      scheduleTimer(() => setSyncedItemId((cur) => (cur === itemId ? '' : cur)), 680)
    }
    setSrAnnouncement(t(($) => $.appliedFirstSet))
    scheduleTimer(() => setSrAnnouncement(''), 2000)
  }

  function jumpToExercise(itemId: string) {
    setCollapsedIds((old) => {
      if (!old.has(itemId)) return old
      const next = new Set(old)
      next.delete(itemId)
      return next
    })
    setActiveItemId(itemId)
    window.requestAnimationFrame(() => {
      const target = list.current?.querySelector<HTMLElement>(`[data-item-id="${itemId}"]`)
      if (!target) return
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      })
      triggerHighlight(itemId)
    })
  }

  const locale = getLocale()
  const notices = (
    <>
      {conflictNotice.mounted && (
        <p
          className={styles.notice}
          role="status"
          data-closing={conflictNotice.closing || undefined}
        >
          {t(($) => $.conflict)}
        </p>
      )}
      {pendingNotice.mounted && (
        <p
          className={styles.notice}
          role="status"
          data-closing={pendingNotice.closing || undefined}
        >
          {t(($) => $.unsaved)}
        </p>
      )}
    </>
  )

  return (
    <>
      {planning && <h2 className={styles.draftTitle}>{t(($) => $.ai.draft)}</h2>}
      <div ref={reveal} className={planning ? styles.editorStack : styles.editorLayout}>
        <div className={styles.editorMain}>
          <form id={formId} ref={form} onSubmit={save}>
            <fieldset className={styles.formFields} disabled={busy || !!pending}>
              <section className={styles.basicsCard} aria-labelledby={formId + '-basics'}>
                <div className={styles.cardSectionHeading}>
                  <h2 className={styles.sectionTitle} id={formId + '-basics'}>
                    {t(($) => $.basics)}
                  </h2>
                </div>
                <div className={styles.basicsFields}>
                  <FloatingField label={t(($) => $.name)}>
                    <input
                      required
                      maxLength={100}
                      placeholder={t(($) => $.namePlaceholder)}
                      value={draft.name}
                      onChange={(event) =>
                        setDraft((old) => ({ ...old, name: event.target.value }))
                      }
                    />
                  </FloatingField>
                  <FloatingField label={t(($) => $.notes)}>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      className={styles.notesField}
                      placeholder={t(($) => $.notesPlaceholder)}
                      value={draft.notes}
                      onChange={(event) =>
                        setDraft((old) => ({ ...old, notes: event.target.value }))
                      }
                    />
                  </FloatingField>
                </div>
              </section>

              <section className={styles.editorSection} aria-labelledby={formId + '-exercises'}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionHeadingTitle}>
                    <h2 className={styles.sectionTitle} id={formId + '-exercises'}>
                      {t(($) => $.exercises)}
                    </h2>
                    <span
                      className={styles.exerciseCountPill}
                      data-active={activeExercises.length > 0 || undefined}
                    >
                      {t(($) => $.exerciseCount, { count: activeExercises.length })}
                    </span>
                  </div>
                  {draft.exercises.length > 0 && (
                    <div className={styles.sectionHeadingActions}>
                      {activeExercises.length >= 2 && (
                        <TextButton onClick={toggleAllCollapsed}>
                          {allCollapsed ? t(($) => $.expandAll) : t(($) => $.collapseAll)}
                        </TextButton>
                      )}
                      {draft.exercises.length < 50 && (
                        <Button
                          variant="secondary"
                          motion="drop"
                          className={styles.sectionAddButton}
                          disabled={busy || !!pending}
                          onClick={openPicker}
                        >
                          {t(($) => $.addExercise)}
                          <AddIcon />
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {!planning && activeExercises.length >= 2 && (
                  <nav className={styles.mobileOutlineRail} aria-label={t(($) => $.outlineTitle)}>
                    <div
                      ref={mobileOutlineListRef}
                      className={styles.mobileOutlineList}
                      data-scrollbar="hidden"
                    >
                      {activeExercises.map((item, index) => {
                        const keys = setKeys[item.id] ?? []
                        const activeCount = item.sets.filter(
                          (_, setIdx) => !removingSetKeys.has(keys[setIdx] ?? ''),
                        ).length
                        const isCurrent = activeOutlineId === item.id
                        return (
                          <button
                            key={item.id}
                            ref={(node) => {
                              if (node) mobileOutlineRefs.current.set(item.id, node)
                              else mobileOutlineRefs.current.delete(item.id)
                            }}
                            type="button"
                            className={styles.mobileOutlinePill}
                            data-current={isCurrent || undefined}
                            aria-current={isCurrent ? 'location' : undefined}
                            onClick={() => jumpToExercise(item.id)}
                          >
                            <span className={styles.mobileOutlineIndex} aria-hidden="true">
                              {padded(index + 1)}
                            </span>
                            <span className={styles.mobileOutlineName}>
                              {exerciseName(item, locale)}
                            </span>
                            <span className={styles.mobileOutlineCount}>
                              {t(($) => $.setCount, { count: activeCount })}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </nav>
                )}

                {draft.exercises.length === 0 ? (
                  <div className={styles.emptyExercises}>
                    <svg
                      className={styles.emptyIcon}
                      viewBox="0 0 48 48"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="6" y="10" width="36" height="28" rx="6" />
                      <path d="M13 19h12M13 25h9" />
                      <path className={styles.emptyIconAccent} d="M33 20v8M29 24h8" />
                    </svg>
                    <strong>{t(($) => $.emptyExercises)}</strong>
                    <p>{t(($) => $.emptyExercisesDescription)}</p>
                    <Button
                      motion="drop"
                      data-empty-add=""
                      className={styles.emptyAddButton}
                      disabled={busy || !!pending}
                      onClick={openPicker}
                    >
                      {t(($) => $.addFromLibrary)}
                      <AddIcon />
                    </Button>
                  </div>
                ) : (
                  <>
                    <ol className={styles.exerciseList} ref={list}>
                      {draft.exercises.map((item, index) => {
                        const name = exerciseName(item, locale)
                        const collapsed = collapsedIds.has(item.id)
                        const isRemoving = removingItemIds.has(item.id)
                        const bodyId = `${formId}-item-${item.id}`
                        const rowKeys = setKeys[item.id] ?? []
                        const activeSetCount = item.sets.filter(
                          (_, setIdx) => !removingSetKeys.has(rowKeys[setIdx] ?? ''),
                        ).length
                        const fields = valueFields(item.recordType)
                        const fieldLabels: Record<ValueField, string> = {
                          reps: t(($) => $.reps),
                          weight:
                            item.recordType === 'ASSISTED_REPS'
                              ? t(($) => $.assistance)
                              : t(($) => $.weight),
                          durationSeconds: t(($) => $.duration),
                          distanceMeters: t(($) => $.distance),
                        }
                        const fieldUnits: Record<ValueField, string> = {
                          reps: t(($) => $.times),
                          weight: t(($) => $.kg),
                          durationSeconds: t(($) => $.seconds),
                          distanceMeters: t(($) => $.meters),
                        }
                        const firstSet = item.sets[0]
                        const showFirstSetPreview = collapsed && hasAnySetValue(item, firstSet)
                        return (
                          <li
                            key={item.id}
                            id={'plan-item-' + item.id}
                            className={styles.exerciseSlot}
                            data-item-id={item.id}
                            data-entering={enteringItemId === item.id || undefined}
                            data-removing={isRemoving || undefined}
                            data-just-moved={movedItemId === item.id || undefined}
                            data-highlighted={highlightedItemId === item.id || undefined}
                            inert={isRemoving || undefined}
                          >
                            <article className={styles.exerciseCard}>
                              <header className={styles.cardHeader}>
                                <h3 className={styles.cardHeading}>
                                  <button
                                    type="button"
                                    className={styles.cardToggle}
                                    data-card-toggle=""
                                    aria-expanded={!collapsed}
                                    aria-controls={bodyId}
                                    aria-label={
                                      collapsed
                                        ? t(($) => $.expandExercise, { name })
                                        : t(($) => $.collapseExercise, { name })
                                    }
                                    onClick={() => toggleCollapsed(item.id)}
                                  >
                                    <span className={styles.itemIndex} aria-hidden="true">
                                      {padded(index + 1)}
                                    </span>
                                    {item.snapshot.thumbnail && (
                                      <img
                                        className={styles.itemThumb}
                                        src={item.snapshot.thumbnail}
                                        alt=""
                                        width={48}
                                        height={48}
                                        loading="lazy"
                                      />
                                    )}
                                    <span className={styles.itemIdentity}>
                                      <span className={styles.itemName}>{name}</span>
                                      <span className={styles.itemMeta}>
                                        <RecordLabel type={item.recordType} />
                                        {planning &&
                                          ' · ' +
                                            (item.snapshot.origin === 'SYSTEM'
                                              ? t(($) => $.sourceOfficial)
                                              : t(($) => $.sourceMine))}
                                        {' · '}
                                        {t(($) => $.setCount, { count: activeSetCount })}
                                        {' · '}
                                        {t(($) => $.rest)} {item.restSeconds} {t(($) => $.seconds)}
                                        {showFirstSetPreview && firstSet && (
                                          <>
                                            {' · '}
                                            <ValuesText
                                              type={item.recordType}
                                              value={firstSet.values}
                                            />
                                          </>
                                        )}
                                      </span>
                                    </span>
                                    <svg
                                      className={styles.chevron}
                                      viewBox="0 0 16 16"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.6"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <path d="m4 6 4 4 4-4" />
                                    </svg>
                                  </button>
                                </h3>
                                <div className={styles.cardActions}>
                                  <Tooltip content={t(($) => $.moveUp)}>
                                    <Button
                                      variant="secondary"
                                      shape="circle"
                                      className={styles.iconAction}
                                      data-move
                                      disabled={index === 0 || busy || !!pending}
                                      aria-label={t(($) => $.moveUpExercise, { name })}
                                      onClick={() => move(index, -1)}
                                    >
                                      <ArrowIcon direction="up" />
                                    </Button>
                                  </Tooltip>
                                  <Tooltip content={t(($) => $.moveDown)}>
                                    <Button
                                      variant="secondary"
                                      shape="circle"
                                      className={styles.iconAction}
                                      data-move
                                      disabled={
                                        index === draft.exercises.length - 1 || busy || !!pending
                                      }
                                      aria-label={t(($) => $.moveDownExercise, { name })}
                                      onClick={() => move(index, 1)}
                                    >
                                      <ArrowIcon direction="down" />
                                    </Button>
                                  </Tooltip>
                                  <Tooltip content={t(($) => $.remove)}>
                                    <Button
                                      shape="circle"
                                      className={styles.dangerIconAction}
                                      disabled={busy || !!pending}
                                      aria-label={t(($) => $.removeExerciseByName, { name })}
                                      onClick={() => requestRemoveItem(item.id)}
                                    >
                                      <CloseIcon />
                                    </Button>
                                  </Tooltip>
                                </div>
                              </header>

                              {item.snapshot.provenance && (
                                <Link
                                  className={styles.provenanceLink}
                                  to={'/exercises/' + item.exerciseId + '/source'}
                                >
                                  {t(($) => $.copiedFrom, {
                                    name: item.snapshot.provenance.copiedFromName,
                                  })}
                                </Link>
                              )}

                              <div
                                id={bodyId}
                                className={styles.cardBody}
                                data-collapsed={collapsed}
                                inert={collapsed || undefined}
                              >
                                <div className={styles.cardBodyInner}>
                                  <div className={styles.cardBodyContent}>
                                    <div className={styles.exerciseParams}>
                                      <NumberField
                                        label={t(($) => $.rest)}
                                        unit={t(($) => $.seconds)}
                                        value={item.restSeconds}
                                        min={0}
                                        max={3600}
                                        required
                                        onValueChange={(value) =>
                                          update(index, {
                                            restSeconds: value === '' ? 0 : Number(value),
                                          })
                                        }
                                      />
                                      <FloatingField label={t(($) => $.exerciseNotes)}>
                                        <input
                                          maxLength={1000}
                                          placeholder={t(($) => $.exerciseNotesPlaceholder)}
                                          value={item.notes}
                                          onChange={(event) =>
                                            update(index, { notes: event.target.value })
                                          }
                                        />
                                      </FloatingField>
                                    </div>

                                    <div className={styles.setTable} data-fields={fields.length}>
                                      <div className={styles.setHeader} aria-hidden="true">
                                        <span>{t(($) => $.reading.setColumn)}</span>
                                        {fields.map((field) => (
                                          <span key={field} className={styles.setColumnHeading}>
                                            <span>{fieldLabels[field]}</span>
                                            <span className={styles.columnUnit}>
                                              {fieldUnits[field]}
                                            </span>
                                          </span>
                                        ))}
                                        <span className={styles.setColumnHeading}>
                                          <span>{t(($) => $.overrideRest)}</span>
                                          <span className={styles.columnUnit}>
                                            {t(($) => $.seconds)}
                                          </span>
                                        </span>
                                        <span />
                                      </div>

                                      <ol className={styles.setList}>
                                        {item.sets.map((set, setIndex) => {
                                          const rowKey =
                                            rowKeys[setIndex] ?? `${item.id}:${setIndex}`
                                          const isRemovingSet = removingSetKeys.has(rowKey)
                                          return (
                                            <li
                                              key={rowKey}
                                              className={styles.setSlot}
                                              data-set-key={rowKey}
                                              data-entering={enteringSetKey === rowKey || undefined}
                                              data-removing={isRemovingSet || undefined}
                                              data-synced={
                                                (syncedItemId === item.id && setIndex > 0) ||
                                                undefined
                                              }
                                              inert={isRemovingSet || undefined}
                                            >
                                              <div className={styles.setRow}>
                                                <span className={styles.setNumber}>
                                                  {padded(setIndex + 1)}
                                                </span>
                                                <ValuesFields
                                                  compact
                                                  type={item.recordType}
                                                  value={set.values}
                                                  setNumber={setIndex + 1}
                                                  className={styles.setValues}
                                                  onChange={(values) =>
                                                    update(index, {
                                                      sets: item.sets.map((value, i) =>
                                                        i === setIndex
                                                          ? { ...value, values }
                                                          : value,
                                                      ),
                                                    })
                                                  }
                                                />
                                                <div className={styles.setRestCell}>
                                                  <span
                                                    className={styles.mobileRestLabel}
                                                    aria-hidden="true"
                                                  >
                                                    {t(($) => $.overrideRest)}
                                                  </span>
                                                  <NumberField
                                                    compact
                                                    label={t(($) => $.setValueLabel, {
                                                      number: setIndex + 1,
                                                      field: t(($) => $.overrideRest),
                                                    })}
                                                    unit={t(($) => $.seconds)}
                                                    value={set.restSeconds ?? ''}
                                                    pickerDefaultValue={item.restSeconds}
                                                    placeholder={String(item.restSeconds)}
                                                    min={0}
                                                    max={3600}
                                                    onValueChange={(value) =>
                                                      update(index, {
                                                        sets: item.sets.map((target, i) =>
                                                          i === setIndex
                                                            ? {
                                                                ...target,
                                                                restSeconds:
                                                                  value === ''
                                                                    ? null
                                                                    : Number(value),
                                                              }
                                                            : target,
                                                        ),
                                                      })
                                                    }
                                                  />
                                                  <span
                                                    className={styles.mobileRestUnit}
                                                    aria-hidden="true"
                                                  >
                                                    {t(($) => $.seconds)}
                                                  </span>
                                                </div>
                                                <Tooltip content={t(($) => $.remove)}>
                                                  <Button
                                                    shape="circle"
                                                    className={styles.removeSetButton}
                                                    disabled={
                                                      activeSetCount <= 1 || busy || !!pending
                                                    }
                                                    aria-label={t(($) => $.removeSetLabel, {
                                                      number: setIndex + 1,
                                                    })}
                                                    onClick={() =>
                                                      requestRemoveSet(item.id, rowKey)
                                                    }
                                                  >
                                                    <CloseIcon />
                                                  </Button>
                                                </Tooltip>
                                              </div>
                                            </li>
                                          )
                                        })}
                                      </ol>
                                    </div>

                                    <div className={styles.cardFooter}>
                                      <Button
                                        variant="secondary"
                                        motion="drop"
                                        data-add-set=""
                                        className={styles.addSetButton}
                                        disabled={item.sets.length >= 30 || busy || !!pending}
                                        onClick={() => addSet(item.id, index)}
                                      >
                                        {t(($) => $.addSet)}
                                        <AddIcon />
                                      </Button>
                                      {hasSetDifference(item) && (
                                        <TextButton
                                          disabled={busy || !!pending}
                                          onClick={() => applyFirstSetToAll(item.id, index)}
                                        >
                                          {t(($) => $.applyFirstSetToAll)}
                                        </TextButton>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </article>
                          </li>
                        )
                      })}
                    </ol>

                    {draft.exercises.length < 50 && (
                      <div className={styles.listFooter}>
                        <Button
                          variant="secondary"
                          motion="drop"
                          className={styles.addMoreButton}
                          disabled={busy || !!pending}
                          onClick={openPicker}
                        >
                          {t(($) => $.addMoreExercise)}
                          <AddIcon />
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </fieldset>
          </form>
          <span className={styles.srOnly} role="status" aria-live="polite">
            {srAnnouncement}
          </span>
        </div>

        <aside className={styles.editorAside} aria-label={t(($) => $.overview)}>
          <dl className={styles.summary}>
            <div>
              <dt>{t(($) => $.summaryExercises)}</dt>
              <dd>
                <span key={activeExercises.length} className={styles.figure}>
                  {activeExercises.length}
                </span>
                <span className={styles.unit}>{t(($) => $.itemsUnit)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.summarySets)}</dt>
              <dd>
                <span key={totalSets} className={styles.figure}>
                  {totalSets}
                </span>
                <span className={styles.unit}>{t(($) => $.setsUnit)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.summaryRest)}</dt>
              <dd>
                <span key={restSeconds} className={styles.figure}>
                  {restInMinutes ? Math.round(restSeconds / 60) : restSeconds}
                </span>
                <span className={styles.unit}>
                  {restInMinutes ? t(($) => $.minutesUnit) : t(($) => $.seconds)}
                </span>
              </dd>
            </div>
          </dl>

          {!planning && activeExercises.length > 0 && (
            <div className={styles.outlineSection}>
              <div className={styles.outlineHeader}>
                <span>{t(($) => $.outlineTitle)}</span>
                <span>{t(($) => $.exerciseCount, { count: activeExercises.length })}</span>
              </div>
              <ol ref={outlineRef} className={styles.outline} data-scrollbar="hidden">
                {activeExercises.map((item, index) => {
                  const keys = setKeys[item.id] ?? []
                  const activeCount = item.sets.filter(
                    (_, setIdx) => !removingSetKeys.has(keys[setIdx] ?? ''),
                  ).length
                  return (
                    <li key={item.id}>
                      <a
                        href={'#plan-item-' + item.id}
                        aria-current={activeOutlineId === item.id ? 'location' : undefined}
                        onClick={(event) => {
                          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
                            return
                          event.preventDefault()
                          jumpToExercise(item.id)
                        }}
                      >
                        <span className={styles.outlineIndex} aria-hidden="true">
                          {padded(index + 1)}
                        </span>
                        <span className={styles.outlineName}>{exerciseName(item, locale)}</span>
                        <span className={styles.outlineSets}>
                          {t(($) => $.setCount, { count: activeCount })}
                        </span>
                      </a>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}

          {notices}

          <div className={styles.editorActions}>
            {!planning && (
              <Button
                variant="secondary"
                width="full"
                motion="drop"
                data-open-picker=""
                className={styles.editorAdd}
                disabled={busy || !!pending || draft.exercises.length >= 50}
                onClick={openPicker}
              >
                {t(($) => $.addExercise)}
                <AddIcon />
              </Button>
            )}
            {!planning && (
              <ButtonLink
                variant="secondary"
                width="full"
                className={styles.mobileCancel}
                motion="rise"
                to="/training"
                onClick={handleBackClick}
                data-navigate-back=""
              >
                {common(($) => $.picker.cancel)}
              </ButtonLink>
            )}
            <LoadingButton
              form={formId}
              type="submit"
              width="full"
              busy={busy}
              busyLabel={t(($) => $.saving)}
              disabled={planning ? !planning.canSave : false}
            >
              <ArrowButtonContent
                direction="right"
                label={pending ? t(($) => $.retrySave) : t(($) => $.save)}
              />
            </LoadingButton>
          </div>
        </aside>
      </div>

      <dialog
        ref={pickerDialog}
        className={styles.pickerDialog}
        aria-labelledby={formId + '-picker-title'}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePicker()
        }}
        onCancel={(event) => {
          event.preventDefault()
          closePicker()
        }}
      >
        {pickerMounted && (
          <div className={styles.pickerShell}>
            <header className={styles.pickerHeader}>
              <div className={styles.pickerHeaderTitle}>
                <h2 id={formId + '-picker-title'}>{t(($) => $.addExercise)}</h2>
                <span className={styles.pickerCount}>
                  {t(($) => $.exerciseCount, { count: activeExercises.length })}
                </span>
              </div>
              {(addedPill.mounted || sessionAddedIds.length > 0) && (
                <div className={styles.pickerHeaderActions}>
                  {addedPill.mounted && addedBannerName && (
                    <span
                      className={styles.pickerFeedback}
                      data-closing={addedPill.closing || undefined}
                      role="status"
                    >
                      {t(($) => $.pickerAdded, { name: addedBannerName })}
                    </span>
                  )}
                  {sessionAddedIds.length > 0 && (
                    <Button className={styles.pickerDoneButton} onClick={closePicker}>
                      {t(($) => $.pickerDoneCount, { count: sessionAddedIds.length })}
                    </Button>
                  )}
                </div>
              )}
              <Button
                variant="secondary"
                shape="circle"
                className={styles.pickerClose}
                aria-label={t(($) => $.pickerClose)}
                onClick={closePicker}
              >
                <CloseIcon />
              </Button>
            </header>
            <div className={styles.pickerBody}>
              <ExercisePicker
                onSelect={add}
                disabled={busy || !!pending || draft.exercises.length >= 50}
              />
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}
