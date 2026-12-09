import { type RefObject, useEffect, useRef } from 'react'
import styles from './FinishCadenceCanvas.module.css'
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
  uniform float u_pointerActive;
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec3 u_bg;
  uniform vec3 u_fg;
  uniform vec3 u_primary;

  float ringField(vec2 frag, vec2 res, vec3 ripple) {
    if (ripple.z < 0.0 || ripple.z > 2.4) return 0.0;
    vec2 origin = ripple.xy * 0.5 + 0.5;
    vec2 delta = (frag / res - origin) * vec2(res.x / res.y, 1.0);
    float radius = pow(ripple.z / 2.4, 0.8) * 0.9;
    float crest = exp(-pow((length(delta) - radius) * 9.5, 2.0));
    return crest * smoothstep(0.0, 0.08, ripple.z) * (1.0 - smoothstep(0.6, 2.4, ripple.z));
  }

  void main() {
    vec2 res = max(u_resolution, vec2(1.0));
    vec2 uv = gl_FragCoord.xy / res;
    float aspect = res.x / res.y;

    vec3 color = u_bg;

    // Timing wall: slender bars drift slowly; primary and echo scans sweep every two beats.
    float bars = 56.0;
    float drift = u_time * (0.06 + u_boost * 0.18);
    float barPhase = uv.x * bars + drift;
    float aaBar = clamp((bars / res.x) * 1.6, 0.004, 0.5);
    float barMask = 1.0 - smoothstep(0.08 - aaBar, 0.08 + aaBar, abs(fract(barPhase) - 0.5));

    float scanPos = fract(u_time / 2.4);
    float scan = exp(-pow((uv.x - scanPos) * 5.5, 2.0));
    float scanCore = exp(-pow((uv.x - scanPos) * 26.0, 2.0));
    float scanPos2 = fract(u_time / 2.4 + 0.5);
    float scanEcho = exp(-pow((uv.x - scanPos2) * 7.5, 2.0)) * 0.42;

    vec2 pointerUv = u_pointer * 0.5 + 0.5;
    float pointerDist = length((uv - pointerUv) * vec2(aspect, 1.0));
    float halo = u_pointerActive * exp(-pointerDist * pointerDist * 18.0);

    float r0 = ringField(gl_FragCoord.xy, res, u_ripple0);
    float r1 = ringField(gl_FragCoord.xy, res, u_ripple1);
    float r2 = ringField(gl_FragCoord.xy, res, u_ripple2);
    float rings = clamp(r0 + r1 + r2, 0.0, 1.2);

    float breath = clamp(scan * 0.14 + scanEcho * 0.08 + rings * 0.16, 0.0, 0.18);
    float vfade =
      smoothstep(0.0, max(0.04, 0.2 - breath), uv.y) *
      (1.0 - smoothstep(min(0.96, 0.8 + breath), 1.0, uv.y));

    // Keep the headline zone calm; ornament lives toward the edges.
    vec2 center = (uv - vec2(0.5, 0.5)) * vec2(aspect * 0.8, 1.25);
    float calm = 1.0 - smoothstep(0.16, 0.62, length(center));

    float neutral =
      barMask * vfade * (0.07 + scan * 0.1 + scanEcho * 0.06 + u_boost * 0.04 + halo * 0.08) *
      (1.0 - calm * 0.65);
    float heat = clamp(
      barMask * vfade *
        (scan * 0.55 + scanCore * 0.35 + scanEcho * 0.35 + rings * 1.1 + halo * 0.5 + u_boost * 0.3) +
        rings * 0.28,
      0.0,
      1.2
    );
    heat *= 1.0 - calm * 0.72;

    color = mix(color, u_fg, clamp(neutral, 0.0, 1.0));
    color = mix(color, u_primary, clamp(heat, 0.0, 1.0));

    // Bottom timing tape: fine ticks scroll like a stopwatch strip.
    float tapeMask = smoothstep(0.075, 0.02, uv.y);
    float tickPhase = fract(uv.x * 92.0 + u_time * 0.4);
    float aaTick = clamp((92.0 / res.x) * 1.6, 0.004, 0.5);
    float tick = 1.0 - smoothstep(0.07 - aaTick, 0.07 + aaTick, abs(tickPhase - 0.5));
    float tape = tick * tapeMask;
    float tapeHeat = tape * (0.22 + exp(-pow((uv.x - scanPos) * 4.2, 2.0)) * 0.7);
    color = mix(color, u_fg, tape * 0.12);
    color = mix(color, u_primary, clamp(tapeHeat, 0.0, 1.0) * (1.0 - calm * 0.5));

    gl_FragColor = vec4(color, 1.0);
  }
`

const UNIFORM_NAMES = [
  'u_resolution',
  'u_time',
  'u_boost',
  'u_pointer',
  'u_pointerActive',
  'u_ripple0',
  'u_ripple1',
  'u_ripple2',
  'u_bg',
  'u_fg',
  'u_primary',
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]
type Uniforms = Record<UniformName, WebGLUniformLocation | null>

type Palette = { bg: Rgb; fg: Rgb; primary: Rgb }

type Scene = {
  uniforms: Uniforms
  release: () => void
}

/**
 * Closing band backdrop: an electronic timing wall whose scan and tape keep the beat of the
 * page, with the pointer halo and click rings acting as the final-second burst around the CTA.
 */
export function FinishCadenceCanvas({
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

    let scene: Scene | null = null

    const buildScene = (): Scene | null => {
      if (gl.isContextLost()) return null
      const compiled = compileProgram(gl, vertexShader, fragmentShader)
      if (!compiled) return null
      const buffer = gl.createBuffer()
      if (!buffer) {
        compiled.release()
        return null
      }
      gl.useProgram(compiled.program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
      const aPos = gl.getAttribLocation(compiled.program, 'a_pos')
      gl.enableVertexAttribArray(aPos)
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
      const uniforms = {} as Uniforms
      for (const name of UNIFORM_NAMES)
        uniforms[name] = gl.getUniformLocation(compiled.program, name)
      return {
        uniforms,
        release: () => {
          gl.deleteBuffer(buffer)
          compiled.release()
        },
      }
    }

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = false
    let previousTs = 0
    let simTime = 0.68
    let currentBoost = 0
    let pointerX = 0
    let pointerY = 0
    let targetX = 0
    let targetY = 0
    let pointerActive = 0
    let targetPointerActive = 0

    const ripples: [number, number, number][] = [
      [0, 0, -1],
      [0, 0, -1],
      [0, 0, -1],
    ]
    let nextRipple = 0

    let palette: Palette = {
      bg: [0.1, 0.11, 0.13],
      fg: [0.97, 0.97, 0.98],
      primary: [1, 0.42, 0.24],
    }

    const spawnRipple = (gx: number, gy: number) => {
      ripples[nextRipple] = [gx, gy, 0]
      nextRipple = (nextRipple + 1) % ripples.length
    }

    const draw = (timestamp: number) => {
      frame = 0
      if (!gl || gl.isContextLost() || document.hidden || !scene) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = computeCanvasDpr(rect.width, rect.height, 1_000_000)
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
        const boostLerp = 1 - Math.exp(-5 * dt)
        const pointerLerp = 1 - Math.exp(-6 * dt)
        const activeLerp = 1 - Math.exp(-5 * dt)
        currentBoost += (boostTargetRef.current - currentBoost) * boostLerp
        simTime += dt * (1 + currentBoost * 0.8)
        pointerX += (targetX - pointerX) * pointerLerp
        pointerY += (targetY - pointerY) * pointerLerp
        pointerActive += (targetPointerActive - pointerActive) * activeLerp
        for (let i = 0; i < ripples.length; i++) {
          if (ripples[i][2] >= 0) {
            ripples[i][2] += dt * 1.2
            if (ripples[i][2] > 2.45) ripples[i][2] = -1
          }
        }
      } else {
        currentBoost = 0
        pointerX = 0
        pointerY = 0
        pointerActive = 0
        for (let i = 0; i < ripples.length; i++) ripples[i][2] = -1
      }

      const { uniforms } = scene
      gl.uniform2f(uniforms.u_resolution, width, height)
      gl.uniform1f(uniforms.u_time, simTime)
      gl.uniform1f(uniforms.u_boost, currentBoost)
      gl.uniform2f(uniforms.u_pointer, pointerX, pointerY)
      gl.uniform1f(uniforms.u_pointerActive, pointerActive)
      gl.uniform3f(uniforms.u_ripple0, ripples[0][0], ripples[0][1], ripples[0][2])
      gl.uniform3f(uniforms.u_ripple1, ripples[1][0], ripples[1][1], ripples[1][2])
      gl.uniform3f(uniforms.u_ripple2, ripples[2][0], ripples[2][1], ripples[2][2])
      gl.uniform3f(uniforms.u_bg, palette.bg[0], palette.bg[1], palette.bg[2])
      gl.uniform3f(uniforms.u_fg, palette.fg[0], palette.fg[1], palette.fg[2])
      gl.uniform3f(uniforms.u_primary, palette.primary[0], palette.primary[1], palette.primary[2])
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
      // The closing band inverts ground and ink; the canvas follows the same pair.
      palette = {
        bg: readCssTokenRgb(root, '--ink', isDark ? [0.96, 0.97, 0.98] : [0.1, 0.11, 0.13]),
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
      const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
      const ny = -(((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
      targetX = Math.max(-1.1, Math.min(1.1, nx))
      targetY = Math.max(-1.1, Math.min(1.1, ny))
      targetPointerActive = 1
    }

    const onPointerLeave = () => {
      targetPointerActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      if (motionQuery.matches) return
      const rect = stage.getBoundingClientRect()
      const gx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
      const gy = -(((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
      spawnRipple(gx, gy)
    }

    const onContextLost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(frame)
      frame = 0
      scene = null
      previousTs = 0
    }

    const onContextRestored = () => {
      scene = buildScene()
      schedule()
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
    stage.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    document.addEventListener('visibilitychange', schedule)
    motionQuery.addEventListener('change', schedule)

    scene = buildScene()
    syncTheme()

    return () => {
      cancelAnimationFrame(frame)
      themeObserver.disconnect()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerleave', onPointerLeave)
      stage.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      document.removeEventListener('visibilitychange', schedule)
      motionQuery.removeEventListener('change', schedule)
      scene?.release()
    }
  }, [stageRef])

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  )
}
