import { useEffect, useMemo, useRef } from 'react'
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
type Edge = { from: string; to: string; conditional?: boolean }
type Point = { x: number; y: number }
// Keep branch controls visibly away from the chord; reverse along the same curve.
function connection(from: Point, to: Point) {
  const distance = to.x - from.x
  if (Math.abs(from.y - to.y) > 1) {
    const [left, right] = distance >= 0 ? [from, to] : [to, from]
    const width = right.x - left.x
    const drop = right.y - left.y
    const lift = Math.min(28, width * 0.14)
    const controls =
      drop > 0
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

function routeBetween(start: string, end: string, edges: Edge[]) {
  const queue = [{ id: start, route: [] as { from: string; to: string }[] }]
  const visited = new Set([start])
  for (const item of queue) {
    if (item.id === end) return item.route
    for (const edge of edges) {
      const next = edge.from === item.id ? edge.to : edge.to === item.id ? edge.from : undefined
      if (!next || visited.has(next)) continue
      visited.add(next)
      queue.push({
        id: next,
        route: [...item.route, { from: item.id, to: next }],
      })
    }
  }
  return []
}

export function WelcomeJourney({ stage, mode }: { stage: Stage; mode?: 'bind' | 'register' }) {
  const { t } = useTranslation('account')
  const rootRef = useRef<HTMLDivElement>(null)
  const previousNode = useRef<string | undefined>(undefined)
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
          optional: true,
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
            optional: true,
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
    const branches: JourneyNode[] =
      stage === 'choose'
        ? [
            {
              id: 'bind',
              title: t(($) => $.oauth.bindExisting),
              note: t(($) => $.welcome.bindShort),
              state: 'pending',
            },
            {
              id: 'register',
              title: t(($) => $.oauth.registerAndBind),
              note: t(($) => $.welcome.registerShort),
              state: 'pending',
            },
          ]
        : []
    const edges: Edge[] = nodes.slice(1).map((node, position) => ({
      from: nodes[position].id,
      to: node.id,
      conditional: node.conditional || nodes[position].conditional,
    }))
    for (const branch of branches) {
      if (branch.id !== nodes[index + 1]?.id) edges.push({ from: current, to: branch.id })
    }
    return {
      current,
      next: nodes[index + 1]?.id,
      branches,
      nodes: nodes.map((node, position): JourneyNode => ({
        ...node,
        state: position === index ? 'current' : position < index ? 'passed' : 'pending',
      })),
      edges,
    }
  }, [profile, stage, mode, t])

  useEffect(() => {
    const root = rootRef.current
    const svg = root?.querySelector('svg')
    const traveler = root?.querySelector<HTMLElement>('[data-traveler]')
    const viewport = root?.parentElement
    if (!root || !svg || !traveler || !viewport) return
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const details = root.closest('details')
    let travelFrom = previousNode.current
    previousNode.current = graph.current
    let frame = 0
    let readyFrame = 0
    let intersecting = visibleRef.current
    let geometry = ''
    let animation: Animation | undefined
    const active = () =>
      intersecting && !document.hidden && (!details || details.open) && !motionPreference.matches
    const stop = () => {
      if (animation) {
        animation.onfinish = null
        animation.cancel()
        animation.effect = null
        animation = undefined
      }
      delete root.dataset.traveling
      traveler.style.removeProperty('--journey-travel-path')
    }
    const syncMotion = () => {
      root.dataset.active = String(active())
      if (motionPreference.matches) stop()
      else if (active()) animation?.play()
      else animation?.pause()
    }
    const draw = () => {
      frame = 0
      const bounds = root.getBoundingClientRect()
      if (!bounds.width || !bounds.height) {
        travelFrom = undefined
        syncMotion()
        return
      }
      const points = new Map<string, Point>()
      for (const element of root.querySelectorAll<HTMLElement>('[data-node-id]')) {
        const anchor = element.querySelector('[data-anchor]')
        if (!anchor) continue
        const dot = anchor.getBoundingClientRect()
        const id = element.dataset.nodeId
        if (!id) continue
        points.set(id, {
          x: dot.left + dot.width / 2 - bounds.left,
          y: dot.top + dot.height / 2 - bounds.top,
        })
      }
      const signature = JSON.stringify([bounds.width, bounds.height, [...points]])
      if (signature === geometry) {
        syncMotion()
        return
      }
      geometry = signature
      stop()
      const currentPoint = points.get(graph.current)
      const firstPoint = points.get(graph.nodes[0].id)
      if (currentPoint && firstPoint) {
        root.style.setProperty('--journey-camera-x', `${firstPoint.x - currentPoint.x}px`)
        if (!root.dataset.cameraReady && !readyFrame) {
          readyFrame = requestAnimationFrame(() => {
            readyFrame = 0
            root.dataset.cameraReady = 'true'
          })
        }
      }
      svg.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`)
      for (const path of svg.querySelectorAll<SVGPathElement>('path')) {
        const from = points.get(path.dataset.from || '')
        const to = points.get(path.dataset.to || '')
        if (from && to) path.setAttribute('d', connection(from, to))
      }
      const route =
        travelFrom && travelFrom !== graph.current
          ? routeBetween(travelFrom, graph.current, graph.edges)
          : []
      travelFrom = undefined
      const travelPath = route
        .map((edge, index) => {
          const from = points.get(edge.from),
            to = points.get(edge.to)
          if (!from || !to) return ''
          const path = connection(from, to)
          return index ? path.replace(/^M [\d.e+-]+ [\d.e+-]+ /, '') : path
        })
        .join(' ')
      if (
        travelPath &&
        active() &&
        typeof traveler.animate === 'function' &&
        CSS.supports('offset-path', `path("${travelPath}")`)
      ) {
        const computed = getComputedStyle(root)
        const duration = computed.getPropertyValue('--motion-move').trim()
        const milliseconds = Number.parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000)
        traveler.style.setProperty('--journey-travel-path', `path("${travelPath}")`)
        root.dataset.traveling = 'true'
        try {
          animation = traveler.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], {
            duration: Number.isFinite(milliseconds) ? milliseconds : 300,
            easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
            fill: 'both',
          })
          animation.onfinish = stop
        } catch {
          stop()
        }
      }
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
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(readyFrame)
      resize.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', syncMotion)
      motionPreference.removeEventListener('change', syncMotion)
      details?.removeEventListener('toggle', schedule)
      stop()
      delete root.dataset.active
    }
  }, [graph])

  const isPreview = (id: string) =>
    id === graph.next || graph.branches.some((branch) => branch.id === id)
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
          : graph.branches.length > 0
            ? node.id === graph.next
              ? t(($) => $.welcome.selectedNode)
              : t(($) => $.welcome.alternativeNode)
            : t(($) => $.welcome.nextNode)
    const visible = node.id === graph.current || isPreview(node.id)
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
            node.id === graph.current ? 'current' : isPreview(node.id) ? 'next' : 'hidden'
          }
          data-selected={graph.branches.length > 0 && node.id === graph.next}
          aria-hidden={visible ? undefined : true}
          aria-current={node.state === 'current' ? 'step' : undefined}
          tabIndex={visible ? 0 : -1}
        >
          <span className={styles.anchor} data-anchor aria-hidden="true">
            <span className={styles.dot}>{node.state === 'passed' ? '✓' : ''}</span>
          </span>
          <div className={styles.nodeCopy}>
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
    <div className={styles.journey}>
      <div className={styles.viewport}>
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
                data-conditional={edge.conditional}
                data-focus={edge.from === graph.current && isPreview(edge.to)}
                data-selected={graph.branches.length > 0 && edge.to === graph.next}
              />
            ))}
          </svg>
          <span className={styles.traveler} data-traveler aria-hidden="true" />
          <ol
            className={styles.route}
            data-branching={graph.branches.length > 0}
            aria-label={t(($) => $.welcome.focusedJourney)}
          >
            {graph.nodes.map((node) =>
              graph.branches.length > 0 && node.id === graph.next ? (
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
