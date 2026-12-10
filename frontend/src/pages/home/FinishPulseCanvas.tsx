import { type RefObject, useEffect, useRef } from 'react'
import styles from './FinishPulseCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

const vertexShader = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`

const fragmentShader = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_boost;
  uniform vec2 u_pointer;
  uniform vec3 u_bg;
  uniform vec3 u_fg;
  uniform vec3 u_primary;

  void main() {
    vec2 uv = gl_FragCoord.xy / max(vec2(1.0), u_resolution);
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    vec2 center = vec2(0.5, 0.52) + u_pointer * vec2(0.05, -0.03);
    vec2 p = vec2((uv.x - center.x) * aspect, uv.y - center.y);

    float dist = length(p);
    float angle = atan(p.y, p.x);

    // Concentric stadium track lanes pulsing outward
    float speed = 0.55 + u_boost * 0.45;
    float trackWave = fract(dist * 3.4 - u_time * speed * 0.35);
    float laneLine = smoothstep(0.03, 0.0, abs(trackWave - 0.5)) * smoothstep(0.12, 0.42, dist);

    // Sweeping vibrant-orange finish pulse arcs
    float arcAngle = sin(angle * 3.0 + u_time * (0.7 + u_boost * 0.6) - dist * 5.0);
    float orangePulse = smoothstep(0.55, 0.98, arcAngle) * laneLine;

    // Subtle radial speed ticks around perimeter
    float ticks = pow(max(0.0, cos(angle * 28.0)), 18.0) * smoothstep(0.28, 0.85, dist) * 0.25;

    // Central calm zone so headline stays razor-sharp
    float centerMask = smoothstep(0.18, 0.68, dist);
    float edgeFade = 1.0 - smoothstep(0.52, 1.08, dist);

    vec3 col = u_bg;
    col = mix(col, u_fg, laneLine * 0.14 * centerMask * edgeFade);
    col = mix(col, u_fg, ticks * centerMask * edgeFade);
    col = mix(col, u_primary, orangePulse * (0.58 + u_boost * 0.34) * centerMask * edgeFade);

    gl_FragColor = vec4(col, 1.0);
  }
`

export function FinishPulseCanvas({
  stageRef,
  boosted,
}: {
  stageRef: RefObject<HTMLElement | null>
  boosted: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boostTargetRef = useRef(0)

  useEffect(() => {
    boostTargetRef.current = boosted ? 1 : 0
  }, [boosted])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false })
    if (!gl) return

    const compiled = compileProgram(gl, vertexShader, fragmentShader)
    if (!compiled) return
    const { program, release } = compiled

    const buffer = gl.createBuffer()
    if (!buffer) {
      release()
      return
    }

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

    const aPos = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    const uResolution = gl.getUniformLocation(program, 'u_resolution')
    const uTime = gl.getUniformLocation(program, 'u_time')
    const uBoost = gl.getUniformLocation(program, 'u_boost')
    const uPointer = gl.getUniformLocation(program, 'u_pointer')
    const uBg = gl.getUniformLocation(program, 'u_bg')
    const uFg = gl.getUniformLocation(program, 'u_fg')
    const uPrimary = gl.getUniformLocation(program, 'u_primary')

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = false
    let previousTs = 0
    let simTime = 1.2
    let currentBoost = 0
    let pointerX = 0
    let pointerY = 0
    let targetX = 0
    let targetY = 0

    let palette: { bg: Rgb; fg: Rgb; primary: Rgb } = {
      bg: [0.1, 0.11, 0.13],
      fg: [0.97, 0.97, 0.98],
      primary: [1, 0.42, 0.24],
    }

    const draw = (timestamp: number) => {
      frame = 0
      if (!canvas || !gl || gl.isContextLost() || document.hidden) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = computeCanvasDpr(rect.width, rect.height, 900_000)
      const width = Math.max(1, Math.round(rect.width * dpr))
      const height = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
      }

      const dt = previousTs ? Math.min(0.05, (timestamp - previousTs) / 1000) : 0.016
      previousTs = timestamp

      if (!motionQuery.matches) {
        currentBoost += (boostTargetRef.current - currentBoost) * 0.08
        simTime += dt * (1 + currentBoost * 0.65)
        pointerX += (targetX - pointerX) * 0.06
        pointerY += (targetY - pointerY) * 0.06
      } else {
        currentBoost = 0
        pointerX = 0
        pointerY = 0
      }

      gl.uniform2f(uResolution, width, height)
      gl.uniform1f(uTime, simTime)
      gl.uniform1f(uBoost, currentBoost)
      gl.uniform2f(uPointer, pointerX, pointerY)
      gl.uniform3f(uBg, palette.bg[0], palette.bg[1], palette.bg[2])
      gl.uniform3f(uFg, palette.fg[0], palette.fg[1], palette.fg[2])
      gl.uniform3f(uPrimary, palette.primary[0], palette.primary[1], palette.primary[2])
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      canvas.classList.add(styles.canvasReady)

      if (!motionQuery.matches && visible) {
        frame = requestAnimationFrame(draw)
      }
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      previousTs = 0
      if (visible && !document.hidden) {
        frame = requestAnimationFrame(draw)
      }
    }

    const syncTheme = () => {
      const root = document.documentElement
      const isDark = root.dataset.theme === 'dark'
      // Closing band inverts ground/ink
      palette = {
        bg: readCssTokenRgb(root, '--ink', isDark ? [0.97, 0.97, 0.98] : [0.1, 0.11, 0.13]),
        fg: readCssTokenRgb(root, '--ground', isDark ? [0.06, 0.07, 0.08] : [0.97, 0.97, 0.98]),
        primary: readCssTokenRgb(root, '--primary', [1, 0.42, 0.24]),
      }
      cancelAnimationFrame(frame)
      previousTs = 0
      draw(performance.now())
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const rect = stage.getBoundingClientRect()
      targetX = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2
      targetY = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
    }

    const themeObserver = new MutationObserver(syncTheme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    const resizeObserver = new ResizeObserver(schedule)
    resizeObserver.observe(canvas)
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      if (visible) schedule()
      else cancelAnimationFrame(frame)
    })
    intersectionObserver.observe(canvas)

    stage.addEventListener('pointermove', onPointerMove)
    stage.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', schedule)
    motionQuery.addEventListener('change', schedule)

    syncTheme()

    return () => {
      cancelAnimationFrame(frame)
      themeObserver.disconnect()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', schedule)
      motionQuery.removeEventListener('change', schedule)
      gl.deleteBuffer(buffer)
      release()
    }
  }, [stageRef])

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  )
}
