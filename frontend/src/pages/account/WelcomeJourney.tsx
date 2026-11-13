import { useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import styles from './WelcomeJourney.module.css'

type Stage = 'choose' | 'account' | 'confirm' | 'identity' | 'body' | 'password'
type NodeState = 'current' | 'passed' | 'pending'
type JourneyNode = {
  id: string
  title: string
  note?: string
  optional?: boolean
  conditional?: boolean
  state: NodeState
}
type Edge = { from: string; to: string; conditional?: boolean; walked?: boolean }
type Point = { x: number; y: number }
type JourneyLayout = { points: Map<string, Point>; copies: Map<string, Point>; height: number }

// Keep branch controls visibly away from the chord; reverse along the same curve.
function connection(from: Point, to: Point, reverseBow = false) {
  const distance = to.x - from.x
  if (Math.abs(from.y - to.y) > 1) {
    const [left, right] = distance >= 0 ? [from, to] : [to, from]
    const width = right.x - left.x
    const drop = right.y - left.y
    const lift = reverseBow ? Math.min(48, width * 0.22) : Math.min(28, width * 0.14)
    const controls = reverseBow
      ? [
          { x: left.x + width * 0.3, y: left.y + lift },
          { x: left.x + width * 0.8, y: right.y + lift },
        ]
      : drop > 0
        ? [
            { x: left.x + width * 0.45, y: left.y + drop * 0.05 },
            { x: left.x + width * 0.86, y: left.y + drop * 0.45 },
          ]
        : [
            { x: left.x + width * 0.2, y: left.y - lift },
            { x: left.x + width * 0.7, y: right.y - lift * 0.6 },
          ]
    const [first, second] = distance >= 0 ? controls : controls.reverse()
    return `M ${from.x} ${from.y} C ${first.x} ${first.y}, ${second.x} ${second.y}, ${to.x} ${to.y}`
  }
  const bend = Math.min(6, Math.abs(distance) * 0.025)
  return `M ${from.x} ${from.y} C ${from.x + distance / 3} ${from.y - bend}, ${to.x - distance / 3} ${to.y - bend}, ${to.x} ${to.y}`
}

export function WelcomeJourney({ stage, mode }: { stage: Stage; mode?: 'bind' | 'register' }) {
  const { t } = useTranslation('welcome')
  const rootRef = useRef<HTMLDivElement>(null)
  const previousNode = useRef<{ id: string; position: number } | undefined>(undefined)
  const previousTransform = useRef<string | undefined>(undefined)
  const previousLayout = useRef<JourneyLayout | undefined>(undefined)
  const visibleRef = useRef(false)
  const profile = stage === 'identity' || stage === 'body'
  const graph = useMemo(() => {
    const nodes: Omit<JourneyNode, 'state'>[] = [
      {
        id: 'origin',
        title: profile ? t(($) => $.welcome.accountReady) : t(($) => $.welcome.identityVerified),
        note: profile ? t(($) => $.welcome.accountReadyNote) : t(($) => $.welcome.authorizeNote),
      },
    ]
    let current: string = stage
    if (profile) {
      nodes.push(
        {
          id: 'identity',
          title: t(($) => $.welcome.identity),
          note: t(($) => $.welcome.identityShort),
        },
        {
          id: 'body',
          title: t(($) => $.welcome.body),
          note: t(($) => $.welcome.bodyShort),
          optional: true,
        },
        {
          id: 'end',
          title: t(($) => $.welcome.start),
          note: t(($) => $.welcome.startShort),
        },
      )
    } else if (stage === 'password') {
      nodes.push(
        {
          id: 'password',
          title: t(($) => $.oauth.newPassword),
          note: t(($) => $.welcome.passwordShort),
        },
        { id: 'end', title: t(($) => $.oauth.backAccount) },
      )
    } else {
      const registering = mode === 'register'
      nodes.push({
        id: 'choose',
        title: t(($) => $.welcome.chooseTitle),
        note: t(($) => $.welcome.chooseShort),
      })
      if (registering) {
        nodes.push(
          {
            id: 'register',
            title: t(($) => $.oauth.registerAndBind),
            note: t(($) => $.welcome.registerShort),
          },
          {
            id: 'identity',
            title: t(($) => $.welcome.identity),
            note: t(($) => $.welcome.identityShort),
          },
          {
            id: 'body',
            title: t(($) => $.welcome.body),
            note: t(($) => $.welcome.bodyShort),
            optional: true,
          },
          {
            id: 'end',
            title: t(($) => $.welcome.start),
            note: t(($) => $.welcome.startShort),
          },
        )
      } else {
        nodes.push({
          id: 'bind',
          title: t(($) => $.oauth.bindExisting),
          note: t(($) => $.welcome.bindShort),
        })
        if (stage === 'confirm') {
          nodes.push({
            id: 'confirm',
            title: t(($) => $.welcome.replaceShort),
            note: t(($) => $.welcome.replaceNote),
            conditional: true,
          })
        }
        nodes.push({
          id: 'end',
          title: t(($) => $.welcome.start),
          note: t(($) => $.welcome.keepProfile),
        })
      }
      current =
        stage === 'choose'
          ? 'choose'
          : stage === 'confirm'
            ? 'confirm'
            : registering
              ? 'register'
              : 'bind'
    }
    const index = nodes.findIndex((node) => node.id === current)
    const branchId = mode === 'register' ? 'register' : 'bind'
    const previous = nodes[index - 1]?.id
    const next = nodes[index + 1]?.id
    const branches: JourneyNode[] = nodes.some((node) => node.id === 'choose')
      ? [
          {
            id: 'bind',
            title: t(($) => $.oauth.bindExisting),
            note: t(($) => $.welcome.bindShort),
            state:
              current === 'bind'
                ? 'current'
                : index > 2 && branchId === 'bind'
                  ? 'passed'
                  : 'pending',
          },
          {
            id: 'register',
            title: t(($) => $.oauth.registerAndBind),
            note: t(($) => $.welcome.registerShort),
            state:
              current === 'register'
                ? 'current'
                : index > 2 && branchId === 'register'
                  ? 'passed'
                  : 'pending',
          },
        ]
      : []
    const edges: Edge[] = nodes.slice(1).map((node, position) => ({
      from: nodes[position].id,
      to: node.id,
      conditional: node.conditional || nodes[position].conditional,
      walked: position < index,
    }))
    for (const branch of branches) {
      if (!edges.some((edge) => edge.from === 'choose' && edge.to === branch.id))
        edges.push({ from: 'choose', to: branch.id })
    }
    return {
      current,
      previous,
      next,
      branchId,
      branchPreview: current === 'choose',
      branchVisible: branches.some((branch) => [previous, current, next].includes(branch.id)),
      branches,
      nodes: nodes.map((node, position): JourneyNode => ({
        ...node,
        state: position === index ? 'current' : position < index ? 'passed' : 'pending',
      })),
      edges,
    }
  }, [profile, stage, mode, t])

  useLayoutEffect(() => {
    const root = rootRef.current
    const svg = root?.querySelector('svg')
    const viewport = root?.parentElement
    if (!root || !svg || !viewport) return
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const details = root.closest('details')
    const departing = previousNode.current?.id
    const position = graph.nodes.findIndex((node) => node.id === graph.current)
    let changed = !!departing && departing !== graph.current
    root.dataset.direction =
      previousNode.current && previousNode.current.position > position ? 'backward' : 'forward'
    previousNode.current = { id: graph.current, position }
    for (const node of root.querySelectorAll<HTMLElement>('[data-node-id]')) {
      node.dataset.departing = String(changed && node.dataset.nodeId === departing)
    }
    let frame = 0
    let intersecting = visibleRef.current || !details || details.open
    let geometry = ''
    let animation: Animation | undefined
    let layout: JourneyLayout | undefined
    const layoutAnimations: Animation[] = []
    const cancelLayout = () => {
      for (const motion of layoutAnimations) motion.cancel()
      layoutAnimations.length = 0
    }
    const active = () =>
      intersecting && !document.hidden && (!details || details.open) && !motionPreference.matches
    const stop = () => {
      if (animation) {
        animation.onfinish = null
        animation.cancel()
        animation.effect = null
        animation = undefined
      }
      delete root.dataset.cameraPhase
    }
    const syncMotion = () => {
      root.dataset.active = String(active())
      if (motionPreference.matches) {
        stop()
        cancelLayout()
      } else {
        for (const motion of [animation, ...layoutAnimations]) {
          if (!motion || motion.playState === 'idle' || motion.playState === 'finished') continue
          if (active()) motion.play()
          else motion.pause()
        }
      }
    }
    const draw = () => {
      frame = 0
      if (animation) return
      const bounds = root.getBoundingClientRect()
      if (!bounds.width || !bounds.height) {
        changed = false
        syncMotion()
        return
      }
      const points = new Map<string, Point>()
      const copies = new Map<string, Point>()
      const matrix = new DOMMatrixReadOnly(getComputedStyle(root).transform)
      const scaleX = matrix.a
      const scaleY = matrix.d
      for (const element of root.querySelectorAll<HTMLElement>('[data-node-id]')) {
        const anchor = element.querySelector('[data-anchor]')
        if (!anchor) continue
        const dot = anchor.getBoundingClientRect()
        const id = element.dataset.nodeId
        if (!id) continue
        points.set(id, {
          x: (dot.left + dot.width / 2 - bounds.left) / scaleX,
          y: (dot.top + dot.height / 2 - bounds.top) / scaleY,
        })
        const copy = element.querySelector<HTMLElement>('[data-node-copy]')
        if (copy) {
          const text = copy.getBoundingClientRect()
          copies.set(id, {
            x: (text.left + text.width / 2 - bounds.left) / scaleX,
            y: (text.top + text.height / 2 - bounds.top) / scaleY,
          })
        }
      }
      const signature = JSON.stringify([bounds.width, bounds.height, [...points]])
      if (signature === geometry) {
        syncMotion()
        return
      }
      geometry = signature
      stop()
      const before = previousLayout.current
      previousLayout.current = undefined
      layout = { points, copies, height: viewport.getBoundingClientRect().height }
      const currentPoint = points.get(graph.current)
      const firstPoint = points.get(graph.nodes[0].id)
      const windowStart = points.get(
        graph.branchPreview ? graph.current : graph.previous || graph.current,
      )
      const cameraY =
        graph.branchVisible && currentPoint && firstPoint ? firstPoint.y - currentPoint.y : 0
      const startTransform = previousTransform.current || getComputedStyle(root).transform
      previousTransform.current = undefined
      if (currentPoint && firstPoint && windowStart) {
        root.style.setProperty('--journey-camera-x', `${firstPoint.x - windowStart.x}px`)
        root.style.setProperty('--journey-camera-y', `${cameraY}px`)
      }
      svg.setAttribute('viewBox', `0 0 ${bounds.width / scaleX} ${bounds.height / scaleY}`)
      for (const path of svg.querySelectorAll<SVGPathElement>('path')) {
        const from = points.get(path.dataset.from || '')
        const to = points.get(path.dataset.to || '')
        if (from && to)
          path.setAttribute('d', connection(from, to, path.dataset.reverseBow === 'true'))
      }
      if (
        changed &&
        currentPoint &&
        firstPoint &&
        windowStart &&
        active() &&
        typeof root.animate === 'function'
      ) {
        const computed = getComputedStyle(root)
        const durationFor = (name: string) => {
          const value = computed.getPropertyValue(name).trim()
          return Number.parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
        }
        const duration = durationFor('--motion-move')
        const easing = computed.getPropertyValue('--ease-out').trim() || 'ease-out'
        const morph = (element: Element, keyframes: Keyframe[]) => {
          const motion = element.animate(keyframes, { duration, easing, fill: 'both' })
          motion.onfinish = () => motion.cancel()
          layoutAnimations.push(motion)
        }
        if (before) {
          morph(viewport, [{ height: `${before.height}px` }, { height: `${layout.height}px` }])
          for (const node of root.querySelectorAll<HTMLElement>('[data-node-id]')) {
            const id = node.dataset.nodeId || ''
            const from = before.points.get(id)
            const to = points.get(id)
            if (!from || !to) continue
            const dx = from.x - to.x
            const dy = from.y - to.y
            morph(node, [
              { transform: `translate3d(${dx}px, ${dy}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ])
            const copy = node.querySelector<HTMLElement>('[data-node-copy]')
            const oldCopy = before.copies.get(id)
            const newCopy = copies.get(id)
            if (copy && oldCopy && newCopy) {
              const transform = getComputedStyle(copy).transform
              const base = transform === 'none' ? '' : transform
              morph(copy, [
                {
                  transform: `translate3d(${oldCopy.x - newCopy.x - dx}px, ${oldCopy.y - newCopy.y - dy}px, 0) ${base}`,
                },
                { transform: transform === 'none' ? 'translate3d(0, 0, 0)' : transform },
              ])
            }
          }
          for (const path of svg.querySelectorAll<SVGPathElement>('path')) {
            const from = before.points.get(path.dataset.from || '')
            const to = before.points.get(path.dataset.to || '')
            const target = path.getAttribute('d')
            if (from && to && target)
              morph(path, [
                { d: `path("${connection(from, to, path.dataset.reverseBow === 'true')}")` },
                { d: `path("${target}")` },
              ])
          }
        }
        const scale = 1.2
        const focusX = viewport.clientWidth / 2 - root.offsetLeft - currentPoint.x * scale
        const focusY = layout.height / 2 - root.offsetTop - currentPoint.y * scale
        const focused = `translate3d(${focusX}px, ${focusY}px, 0) scale(${scale})`
        const settled = `translate3d(${firstPoint.x - windowStart.x}px, ${cameraY}px, 0)`
        const play = (from: string, to: string, duration: number, done: () => void) => {
          stop()
          animation = root.animate([{ transform: from }, { transform: to }], {
            duration,
            easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
            fill: 'both',
          })
          animation.onfinish = done
        }
        try {
          play(startTransform, focused, duration, () => {
            play(focused, focused, durationFor('--motion-feedback'), () => {
              play(focused, settled, duration, () => {
                stop()
                schedule()
              })
              root.dataset.cameraPhase = 'settling'
            })
            root.dataset.cameraPhase = 'highlighting'
          })
          root.dataset.cameraPhase = 'focusing'
        } catch {
          stop()
          cancelLayout()
        }
      }
      changed = false
      syncMotion()
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const resize = new ResizeObserver(schedule)
    resize.observe(viewport)
    resize.observe(root)
    for (const node of root.querySelectorAll('[data-node-id]')) resize.observe(node)
    const visibility = new IntersectionObserver(([entry]) => {
      intersecting = !!entry?.isIntersecting
      visibleRef.current = intersecting
      syncMotion()
      schedule()
    })
    visibility.observe(viewport)
    document.addEventListener('visibilitychange', syncMotion)
    motionPreference.addEventListener('change', syncMotion)
    details?.addEventListener('toggle', schedule)
    syncMotion()
    if (changed && active()) root.dataset.cameraPhase = 'focusing'
    schedule()
    return () => {
      previousTransform.current = getComputedStyle(root).transform
      if (layout) {
        for (const node of root.querySelectorAll<HTMLElement>('[data-node-id]')) {
          const id = node.dataset.nodeId || ''
          const point = layout.points.get(id)
          if (!point) continue
          const delta = new DOMMatrixReadOnly(getComputedStyle(node).transform)
          layout.points.set(id, { x: point.x + delta.e, y: point.y + delta.f })
          const copy = node.querySelector<HTMLElement>('[data-node-copy]')
          const text = layout.copies.get(id)
          if (copy && text) {
            const copyDelta = new DOMMatrixReadOnly(getComputedStyle(copy).transform)
            layout.copies.set(id, {
              x: text.x + delta.e + copyDelta.e,
              y: text.y + delta.f + copyDelta.f,
            })
          }
        }
        const heightMoving = layoutAnimations.some(
          (motion) =>
            motion.effect instanceof KeyframeEffect &&
            motion.effect.target === viewport &&
            (motion.playState === 'running' || motion.playState === 'paused'),
        )
        previousLayout.current = {
          ...layout,
          height: heightMoving ? viewport.getBoundingClientRect().height : layout.height,
        }
      }
      cancelAnimationFrame(frame)
      resize.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', syncMotion)
      motionPreference.removeEventListener('change', syncMotion)
      details?.removeEventListener('toggle', schedule)
      stop()
      cancelLayout()
    }
  }, [graph])

  const isPreview = (id: string) =>
    id === graph.next ||
    (graph.current === 'choose' && graph.branches.some((branch) => branch.id === id))
  const isVisible = (id: string) =>
    id === graph.current ||
    isPreview(id) ||
    (!graph.branchPreview && id === graph.previous) ||
    (graph.branchVisible && graph.branches.some((branch) => branch.id === id))
  const renderNode = (node: JourneyNode) => {
    const description = node.note || node.title
    const explanation = node.optional
      ? t(($) => $.welcome.optionalTooltip, { description })
      : node.conditional
        ? t(($) => $.welcome.conditionalTooltip, { description })
        : description
    const status =
      node.state === 'current'
        ? t(($) => $.welcome.currentNode)
        : node.state === 'passed'
          ? t(($) => $.welcome.passedNode)
          : graph.branches.some((branch) => branch.id === node.id)
            ? node.id === graph.branchId
              ? t(($) => $.welcome.selectedNode)
              : t(($) => $.welcome.alternativeNode)
            : t(($) => $.welcome.nextNode)
    const visible = isVisible(node.id)
    return (
      <Tooltip
        key={node.id}
        content={t(($) => $.welcome.nodeTooltip, { status, description: explanation })}
      >
        <li
          className={styles.node}
          data-node-id={node.id}
          data-node-state={node.state}
          data-focus={
            node.id === graph.current
              ? 'current'
              : isPreview(node.id)
                ? 'next'
                : visible
                  ? 'previous'
                  : 'hidden'
          }
          data-selected={graph.current === 'choose' && node.id === graph.next}
          aria-hidden={visible ? undefined : true}
          aria-current={node.state === 'current' ? 'step' : undefined}
          tabIndex={visible ? 0 : -1}
        >
          <span className={styles.anchor} data-anchor aria-hidden="true">
            <span className={styles.dot} />
          </span>
          <div className={styles.nodeCopy} data-node-copy>
            <div className={styles.nodeHeading}>
              <strong>{node.title}</strong>
            </div>
            {node.state === 'passed' && (
              <span className={styles.srOnly}>{t(($) => $.welcome.passedNode)}</span>
            )}
          </div>
        </li>
      </Tooltip>
    )
  }
  return (
    <div className={styles.journey} data-current-node={graph.current}>
      <div className={styles.viewport} data-profile={profile}>
        <div className={styles.map} ref={rootRef}>
          <svg
            className={styles.connections}
            aria-hidden="true"
            focusable="false"
            preserveAspectRatio="none"
          >
            {graph.edges.map((edge) => (
              <path
                key={edge.from + '-' + edge.to}
                className={styles.path}
                data-from={edge.from}
                data-to={edge.to}
                data-reverse-bow={edge.from === 'identity' && edge.to === 'body'}
                data-conditional={edge.conditional}
                data-focus={
                  edge.to === graph.current ||
                  (isVisible(edge.from) && isVisible(edge.to)) ||
                  (edge.from === 'choose' && graph.branchVisible) ||
                  (!graph.branchPreview && (edge.to === graph.previous || edge.from === graph.next))
                }
                data-walked={edge.walked}
                data-selected={
                  (edge.from === graph.current && edge.to === graph.next) ||
                  (edge.from === 'choose' && edge.to === graph.branchId)
                }
              />
            ))}
          </svg>
          <ol
            className={styles.route}
            data-branching={graph.branchVisible}
            data-branch-preview={graph.branchPreview}
            data-branch-selected={graph.branchId}
            aria-label={t(($) => $.welcome.focusedJourney)}
          >
            {graph.nodes.map((node) =>
              graph.branches.length > 0 && node.id === graph.branchId ? (
                <li key="branches" className={styles.fork}>
                  <ol className={styles.branches} aria-label={t(($) => $.welcome.choices)}>
                    {graph.branches.map(renderNode)}
                  </ol>
                </li>
              ) : (
                renderNode(node)
              ),
            )}
          </ol>
        </div>
      </div>
    </div>
  )
}
