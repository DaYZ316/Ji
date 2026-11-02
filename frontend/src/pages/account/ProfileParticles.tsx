import { useEffect, useRef } from 'react'
import styles from './Profile.module.css'

// Track flow: particles run along gently waving lanes. Each stride kicks the pace and then glides,
// the kick travelling down the lanes; orange pacers lead the field and lanes bend around the pointer.
const laneCount = 9
const strideMs = 1200
const laneDelay = 0.07
const pacerRatio = 0.1
const pointerRadius = 90
const pointerPush = 26

type Particle = {
  lane: number
  x: number
  speed: number
  width: number
  pacer: boolean
}

type Palette = { accent: string; base: string }

function readPalette(element: Element): Palette {
  const style = getComputedStyle(element)
  return {
    accent: style.getPropertyValue('--primary').trim(),
    base: style.getPropertyValue('--muted').trim(),
  }
}

function createParticles(width: number, height: number): Particle[] {
  const count = Math.round(Math.min(160, Math.max(40, (width * height) / 7000)))
  return Array.from({ length: count }, () => {
    const pacer = Math.random() < pacerRatio
    return {
      lane: Math.floor(Math.random() * laneCount),
      x: Math.random() * width,
      speed: (pacer ? 0.11 : 0.05) + Math.random() * 0.05,
      width: pacer ? 2.5 : 1 + Math.random() * 0.75,
      pacer,
    }
  })
}

// A sharp kick at the start of each stride that decays into a glide.
function strideSurge(time: number, lane: number) {
  const phase = (((time / strideMs - lane * laneDelay) % 1) + 1) % 1
  return Math.exp(-phase * 5)
}

export function ProfileParticles() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    const context = canvas?.getContext('2d')
    if (!canvas || !host || !context) return
    const root = document.documentElement
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let palette = readPalette(canvas)
    let width = 0
    let height = 0
    let particles: Particle[] = []
    let frame = 0
    let last: number | undefined
    let visible = true
    const pointer = { x: 0, y: 0, target: 0, power: 0 }

    function laneY(lane: number, x: number, time: number) {
      const spacing = height / laneCount
      let y =
        spacing * (lane + 0.5) +
        spacing *
          0.35 *
          Math.sin((x / Math.max(width, 1)) * Math.PI * 1.6 + time * 0.0004 + lane * 0.7)
      if (pointer.power > 0.001) {
        const dx = x - pointer.x
        const dy = y - pointer.y
        const pull = Math.exp(-(dx * dx + dy * dy) / (2 * pointerRadius * pointerRadius))
        y += (dy < 0 ? -1 : 1) * pull * pointerPush * pointer.power
      }
      return y
    }

    function draw(time: number) {
      context!.clearRect(0, 0, width, height)
      context!.lineCap = 'round'
      for (const particle of particles) {
        const pace = particle.speed * (0.45 + 1.4 * strideSurge(time, particle.lane))
        const length = (particle.pacer ? 10 : 6) + pace * (particle.pacer ? 150 : 90)
        const tail = particle.x - length
        const head = laneY(particle.lane, particle.x, time)
        // Strongest across the identity row, fading so the readings below stay clear.
        const fade = 0.15 + 0.85 * Math.max(0, 1 - head / height) ** 1.5
        context!.globalAlpha = (particle.pacer ? 0.8 : 0.26) * fade
        context!.strokeStyle = particle.pacer ? palette.accent : palette.base
        context!.lineWidth = particle.width
        context!.beginPath()
        context!.moveTo(tail, laneY(particle.lane, tail, time))
        context!.lineTo(particle.x, head)
        context!.stroke()
      }
      context!.globalAlpha = 1
    }

    function step(time: number) {
      const delta = Math.min(50, time - (last ?? time))
      last = time
      pointer.power += (pointer.target - pointer.power) * Math.min(1, delta / 180)
      for (const particle of particles) {
        particle.x += particle.speed * (0.45 + 1.4 * strideSurge(time, particle.lane)) * delta
        if (particle.x - 160 > width) {
          particle.x = -Math.random() * 60
          particle.lane = Math.floor(Math.random() * laneCount)
        }
      }
      draw(time)
      frame = requestAnimationFrame(step)
    }

    function sync() {
      cancelAnimationFrame(frame)
      last = undefined
      if (motion.matches) {
        draw(0)
        return
      }
      if (visible && !document.hidden) frame = requestAnimationFrame(step)
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const previous = width
      width = canvas!.clientWidth
      height = canvas!.clientHeight
      canvas!.width = Math.round(width * ratio)
      canvas!.height = Math.round(height * ratio)
      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (!particles.length || !previous) particles = createParticles(width, height)
      else for (const particle of particles) particle.x *= width / previous
      sync()
    }

    function move(event: PointerEvent) {
      const box = canvas!.getBoundingClientRect()
      pointer.x = event.clientX - box.left
      pointer.y = event.clientY - box.top
      pointer.target = event.pointerType === 'mouse' ? 1 : 0
    }
    function leave() {
      pointer.target = 0
    }
    function recolor() {
      palette = readPalette(canvas!)
      if (motion.matches) draw(0)
    }

    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(canvas)
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      sync()
    })
    viewObserver.observe(canvas)
    const themeObserver = new MutationObserver(recolor)
    themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', sync)
    motion.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      sizeObserver.disconnect()
      viewObserver.disconnect()
      themeObserver.disconnect()
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', sync)
      motion.removeEventListener('change', sync)
    }
  }, [])
  return <canvas ref={ref} className={styles.particles} aria-hidden="true" />
}
