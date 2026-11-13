import { useEffect, useRef } from 'react'
import styles from './Profile.module.css'

// 5 × 7 dot-matrix digits, as on a stadium scoreboard.
const glyphs: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
}
const glyphRows = 7
const padRows = 2
const padCols = 2
const maxPitch = 22
// The board's reveal plays on the page's tenth 70ms beat; particles fly in with it, not before.
const entranceDelay = 10 * 70

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  tx: number
  ty: number
  a: number
  lit: boolean
}
type Layout = { pitch: number; cols: number; rows: number; ox: number; oy: number; slant: number }

// Fixed scoreboard slots: empty leading places show 0, like a stadium board.
const slots = 4

function digitsOf(value: number) {
  return String(value).padStart(slots, '0')
}

function litCells(value: number, layout: Layout) {
  const digits = digitsOf(value)
  const width = digits.length * 6 - 1
  const startCol = layout.cols - padCols - width
  const cells: [number, number][] = []
  for (const [index, digit] of [...digits].entries()) {
    glyphs[digit]?.forEach((row, r) => {
      for (let c = 0; c < 5; c += 1) {
        if (row[c] === '1') cells.push([startCol + index * 6 + c, padRows + r])
      }
    })
  }
  return cells
}

// Grid positions lean with the page's slanted figures.
function cellPoint(col: number, row: number, layout: Layout) {
  const y = layout.oy + (row + 0.5) * layout.pitch
  const centre = layout.oy + (layout.rows * layout.pitch) / 2
  return { x: layout.ox + (col + 0.5) * layout.pitch + (y - centre) * layout.slant, y }
}

/**
 * Days since joining drawn as a particle dot-matrix scoreboard. Lit particles spring to the
 * digit cells and flow between numbers as the count runs; the pointer pushes them aside.
 */
export function ProfileScoreboard({ value }: { value: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const retarget = useRef<(value: number) => void>(undefined)
  // The canvas is set up once from the first value; later values arrive through retarget.
  const initial = useRef(value)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    const surface = canvas?.parentElement
    if (!canvas || !context || !surface) return
    const root = document.documentElement
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let layout: Layout = { pitch: 0, cols: 0, rows: 0, ox: 0, oy: 0, slant: 0 }
    let particles: Particle[] = []
    let current = initial.current
    let started = false
    let entered = false
    let entrance = 0
    let frame = 0
    let visible = true
    let lastTime = 0
    let pointer: { x: number; y: number } | undefined
    let colors = { lit: '', unlit: '' }

    function readColors() {
      const style = getComputedStyle(canvas!)
      colors = {
        lit: style.getPropertyValue('--primary').trim(),
        unlit: style.getPropertyValue('--border-strong').trim(),
      }
      const slant = Number.parseFloat(style.getPropertyValue('--figure-slant')) || 0
      layout.slant = Math.tan((slant * Math.PI) / 180)
    }

    function measure() {
      const rect = canvas!.getBoundingClientRect()
      width = rect.width
      height = rect.height
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas!.width = Math.round(width * ratio)
      canvas!.height = Math.round(height * ratio)
      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    function plan(target: number) {
      const rows = glyphRows + padRows * 2
      const span = digitsOf(target).length * 6 - 1 + padCols * 2
      const pitch = Math.max(4, Math.min(maxPitch, height / rows, width / span))
      const cols = Math.floor(width / pitch)
      layout = {
        ...layout,
        pitch,
        cols,
        rows,
        ox: (width - cols * pitch) / 2,
        oy: (height - rows * pitch) / 2,
      }
    }

    function assign(target: number, scatter: boolean) {
      current = target
      const points = litCells(target, layout)
        .map(([c, r]) => cellPoint(c, r, layout))
        .sort((p, q) => p.x - q.x || p.y - q.y)
      const alive = particles
        .filter((particle) => particle.lit)
        .sort((p, q) => p.tx - q.tx || p.ty - q.ty)
      points.forEach((point, index) => {
        let particle = alive[index]
        if (!particle) {
          const x = scatter
            ? Math.random() * width
            : point.x + (Math.random() - 0.5) * layout.pitch * 6
          const y = scatter
            ? Math.random() * height
            : point.y + (Math.random() - 0.5) * layout.pitch * 6
          particle = { x, y, vx: 0, vy: 0, tx: x, ty: y, a: 0, lit: true }
          particles.push(particle)
        }
        particle.tx = point.x
        particle.ty = point.y
      })
      for (const particle of alive.slice(points.length)) particle.lit = false
    }

    function settle() {
      for (const particle of particles) {
        particle.x = particle.tx
        particle.y = particle.ty
        particle.vx = 0
        particle.vy = 0
        particle.a = particle.lit ? 1 : 0
      }
      particles = particles.filter((particle) => particle.lit)
    }

    function step(delta: number) {
      const reach = layout.pitch * 5
      for (const particle of particles) {
        particle.vx += (particle.tx - particle.x) * 0.06 * delta
        particle.vy += (particle.ty - particle.y) * 0.06 * delta
        if (pointer) {
          const dx = particle.x - pointer.x
          const dy = particle.y - pointer.y
          const distance = Math.hypot(dx, dy) || 1
          if (distance < reach) {
            const push = (1 - distance / reach) * layout.pitch * 0.5 * delta
            particle.vx += (dx / distance) * push
            particle.vy += (dy / distance) * push
          }
        }
        const damping = 0.8 ** delta
        particle.vx *= damping
        particle.vy *= damping
        particle.x += particle.vx * delta
        particle.y += particle.vy * delta
        particle.a += ((particle.lit ? 1 : 0) - particle.a) * Math.min(1, 0.12 * delta)
      }
      particles = particles.filter((particle) => particle.lit || particle.a > 0.02)
    }

    function draw(time: number) {
      context!.clearRect(0, 0, width, height)
      const { pitch } = layout
      const reach = pitch * 5
      // Every cell keeps its unlit socket, so pushed-aside particles uncover the grid beneath.
      context!.fillStyle = colors.unlit
      context!.beginPath()
      for (let row = 0; row < layout.rows; row += 1) {
        for (let col = 0; col < layout.cols; col += 1) {
          const { x, y } = cellPoint(col, row, layout)
          let radius = pitch * 0.13
          if (pointer) {
            const distance = Math.hypot(x - pointer.x, y - pointer.y)
            if (distance < reach) radius *= 1 + 1.4 * (1 - distance / reach)
          }
          context!.moveTo(x + radius, y)
          context!.arc(x, y, radius, 0, Math.PI * 2)
        }
      }
      context!.fill()
      context!.fillStyle = colors.lit
      for (const particle of particles) {
        // A slow pulse travels across the digits, one 2.4 s beat per pass.
        const pulse = 1 + 0.08 * Math.sin((time / 2400) * Math.PI * 2 - particle.tx / (pitch * 4))
        context!.globalAlpha = particle.a
        context!.beginPath()
        context!.arc(particle.x, particle.y, pitch * 0.34 * pulse, 0, Math.PI * 2)
        context!.fill()
      }
      context!.globalAlpha = 1
    }

    function loop(time: number) {
      const delta = lastTime ? Math.min(3, (time - lastTime) / (1000 / 60)) : 1
      lastTime = time
      step(delta)
      draw(time)
      frame = requestAnimationFrame(loop)
    }

    function stop() {
      cancelAnimationFrame(frame)
      frame = 0
      lastTime = 0
    }

    function run() {
      stop()
      if (!entered) return
      if (reduced.matches) {
        settle()
        draw(0)
        return
      }
      if (visible && !document.hidden) frame = requestAnimationFrame(loop)
    }

    function enter() {
      entered = true
      assign(current, true)
      run()
    }

    function start() {
      if (started || root.hasAttribute('data-startup')) return
      started = true
      startup.disconnect()
      if (reduced.matches) enter()
      else entrance = window.setTimeout(enter, entranceDelay)
    }

    function resize() {
      measure()
      plan(current)
      if (entered) assign(current, false)
      if (reduced.matches || !frame) {
        if (entered) settle()
        draw(0)
      }
    }

    retarget.current = (next) => {
      if (next === current) return
      if (digitsOf(next).length !== digitsOf(current).length) plan(next)
      if (!entered) {
        current = next
        draw(0)
        return
      }
      assign(next, false)
      if (reduced.matches || !frame) {
        settle()
        draw(0)
      }
    }

    function move(event: PointerEvent) {
      if (event.pointerType === 'touch' || reduced.matches) return
      const rect = canvas!.getBoundingClientRect()
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }

    function leave() {
      pointer = undefined
    }

    function visibility() {
      run()
    }

    readColors()
    measure()
    plan(current)
    draw(0)

    const startup = new MutationObserver(start)
    startup.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
    const theme = new MutationObserver(() => {
      readColors()
      if (!frame) draw(0)
    })
    theme.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    const sizing = new ResizeObserver(resize)
    sizing.observe(canvas)
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      run()
    })
    viewport.observe(canvas)
    surface.addEventListener('pointermove', move)
    surface.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', visibility)
    reduced.addEventListener('change', run)
    start()

    return () => {
      stop()
      window.clearTimeout(entrance)
      retarget.current = undefined
      startup.disconnect()
      theme.disconnect()
      sizing.disconnect()
      viewport.disconnect()
      surface.removeEventListener('pointermove', move)
      surface.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', visibility)
      reduced.removeEventListener('change', run)
    }
  }, [])

  useEffect(() => {
    retarget.current?.(value)
  }, [value])

  return <canvas ref={canvasRef} className={styles.scoreboard} aria-hidden="true" />
}
