import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroKineticCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

const vertexShader = `
  precision highp float;
  attribute vec2 a_grid;
  attribute float a_lane;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec2 u_anchor0;
  uniform vec2 u_anchor1;
  uniform vec2 u_anchor2;
  uniform vec3 u_anchorWeights;

  varying float v_energy;
  varying float v_depth;
  varying float v_lane;

  float rippleField(vec2 screenPos, vec2 scale, vec3 rip) {
    if (rip.z < 0.0 || rip.z > 2.6) return 0.0;
    float d = length((screenPos - rip.xy) * scale);
    float radius = rip.z * 1.35;
    float band = exp(-pow((d - radius) / 0.12, 2.0));
    float fade = 1.0 - smoothstep(0.4, 2.6, rip.z);
    return band * fade;
  }

  float anchorField(vec2 screenPos, vec2 scale, vec2 anchor) {
    float d = length((screenPos - anchor) * scale);
    return exp(-d * d * 24.0);
  }

  float waveHeight(vec2 pos, float t, float boost) {
    float slope = (pos.x * 0.5 + 0.5) * 0.28;
    float w1 = sin(pos.x * 3.1 - t * 1.25 + pos.y * 1.1) * 0.14;
    float w2 = cos(pos.y * 3.8 + t * 0.9 - pos.x * 1.6) * 0.09;
    float crest = pow(max(0.0, sin(pos.x * 2.2 - pos.y * 1.8 - t * 1.55)), 3.0) * (0.14 + boost * 0.12);
    return slope + w1 + w2 + crest;
  }

  // Metric 0: dual-frame alternating rhythm harmonics
  float waveExercises(vec2 pos, float t) {
    float p1 = exp(-pow((pos.x + 0.36) * 2.1, 2.0)) * (0.5 + 0.5 * sin(t * 2.2 + pos.y * 2.4));
    float p2 = exp(-pow((pos.x - 0.36) * 2.1, 2.0)) * (0.5 + 0.5 * cos(t * 2.2 - pos.y * 2.4));
    float ripple = sin(pos.x * 4.2 - t * 1.6) * cos(pos.y * 3.0 + t * 1.1) * 0.09;
    return 0.16 + (p1 + p2) * 0.24 + ripple;
  }

  // Metric 1: progressive weekly overload with deload trough
  float waveMesocycle(vec2 pos, float t) {
    float u = clamp((pos.x + 1.0) * 0.5, 0.0, 1.0);
    float ramp = smoothstep(0.05, 0.72, u) * 0.34;
    float deload = smoothstep(0.70, 0.96, u) * 0.22;
    float steps = sin(u * 18.85 - t * 1.1) * 0.045;
    float crossWave = cos(pos.y * 3.2 + t * 0.85) * 0.06;
    return 0.12 + ramp - deload + steps + crossWave;
  }

  // Metric 2: damped TDEE calibration converging onto a center baseline
  float waveTdee(vec2 pos, float t) {
    float u = clamp((pos.x + 1.0) * 0.5, 0.0, 1.0);
    float damping = mix(1.0, 0.16, smoothstep(0.05, 0.9, u));
    float osc = sin(pos.x * 5.2 - t * 1.7 + pos.y * 1.4) * 0.22 * damping;
    float band = exp(-pos.y * pos.y * 5.5) * smoothstep(0.2, 0.9, u) * 0.20;
    return 0.22 + osc + band;
  }

  void main() {
    vec2 g = a_grid;
    float t = u_time;

    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    float yaw = u_pointer.x * 0.08 * u_pointerActive;
    float pitch = 0.54 + u_scroll * 0.18 - u_pointer.y * 0.05 * u_pointerActive;
    float cy = cos(yaw);
    float sy = sin(yaw);
    float cp = cos(pitch);
    float sp = sin(pitch);
    float fov = 1.68;
    float xSpread = clamp(aspect, 0.85, 1.45);
    float xNorm = max(0.75, aspect * 0.78);

    // Base-plane screen NDC projection so anchors, pointer, and ripples align with DOM
    vec3 baseWorld = vec3(g.x * 2.05 * xSpread, -0.34, g.y * 1.45);
    vec3 baseRotY = vec3(baseWorld.x * cy - baseWorld.z * sy, baseWorld.y, baseWorld.x * sy + baseWorld.z * cy);
    vec3 baseView = vec3(baseRotY.x, baseRotY.y * cp - baseRotY.z * sp, baseRotY.y * sp + baseRotY.z * cp + 2.65);
    vec2 baseScreen = (baseView.xy * fov) / max(0.35, baseView.z);
    baseScreen.x /= xNorm;
    baseScreen.y -= 0.12;

    vec2 metricScale = vec2(max(0.75, aspect * 0.62), 1.0);

    float baseWeight = max(0.0, 1.0 - (u_anchorWeights.x + u_anchorWeights.y + u_anchorWeights.z));
    float h =
      waveHeight(g, t, u_boost) * baseWeight +
      waveExercises(g, t) * u_anchorWeights.x +
      waveMesocycle(g, t) * u_anchorWeights.y +
      waveTdee(g, t) * u_anchorWeights.z;

    // Magnetic pointer force-field depression & wake in screen space
    float pDist = length((baseScreen - u_pointer) * metricScale);
    float pInfluence = u_pointerActive * exp(-pDist * pDist * 6.5);
    float pRing = pInfluence * (0.15 + 0.18 * u_pointerVel) * cos(pDist * 16.0 - t * 5.0);
    h += pRing;

    // Three concurrent click/tap radial shockwave slots
    float r0 = rippleField(baseScreen, metricScale, u_ripple0);
    float r1 = rippleField(baseScreen, metricScale, u_ripple1);
    float r2 = rippleField(baseScreen, metricScale, u_ripple2);
    float rSum = r0 + r1 + r2;
    h += rSum * 0.24;

    // Three spatial anchor mounds under the hero metrics
    float a0 = anchorField(baseScreen, metricScale, u_anchor0);
    float a1 = anchorField(baseScreen, metricScale, u_anchor1);
    float a2 = anchorField(baseScreen, metricScale, u_anchor2);
    float ambientMound = (a0 + a1 + a2) * (0.35 + 0.12 * sin(t * 1.6));
    float activeMound = a0 * u_anchorWeights.x + a1 * u_anchorWeights.y + a2 * u_anchorWeights.z;
    h += ambientMound * 0.08 + activeMound * 0.32;

    // World space position (tilted athletic stadium terrain)
    vec3 world = vec3(g.x * 2.05 * xSpread, h - 0.34, g.y * 1.45);
    vec3 rotY = vec3(world.x * cy - world.z * sy, world.y, world.x * sy + world.z * cy);
    vec3 viewPos = vec3(rotY.x, rotY.y * cp - rotY.z * sp, rotY.y * sp + rotY.z * cp + 2.65);

    vec2 proj = (viewPos.xy * fov) / max(0.35, viewPos.z);
    proj.x /= xNorm;

    gl_Position = vec4(proj.x, proj.y - 0.12, clamp((viewPos.z - 1.0) / 5.0, -0.95, 0.95), 1.0);

    float depthScale = clamp(2.8 / max(0.8, viewPos.z), 0.55, 1.55);
    float crestEnergy = smoothstep(0.24, 0.56, h);
    float energy = clamp(
      crestEnergy * 0.72 +
      pInfluence * 0.95 +
      rSum * 1.25 +
      ambientMound * 0.35 +
      activeMound * 1.05 +
      u_boost * 0.22 * crestEnergy,
      0.0,
      1.0
    );

    v_energy = energy;
    v_depth = clamp(1.0 - (viewPos.z - 1.2) / 3.4, 0.15, 1.0);
    v_lane = a_lane;

    float dprScale = clamp(u_resolution.y / 840.0, 0.72, 1.55);
    float laneBoost = step(0.86, a_lane) * 1.25;
    gl_PointSize = (2.8 + energy * 4.4 + laneBoost) * depthScale * dprScale;
  }
`

const fragmentShader = `
  precision highp float;

  uniform float u_light;
  uniform vec3 u_ground;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;

  varying float v_energy;
  varying float v_depth;
  varying float v_lane;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float dist = length(c);
    if (dist > 0.5) discard;

    float soft = 1.0 - smoothstep(0.22, 0.5, dist);
    float core = 1.0 - smoothstep(0.0, 0.24, dist);

    // Base neutral terrain dot vs vibrant orange peak / shockwave dot
    vec3 neutral = mix(u_muted, u_ink, v_depth * 0.55);
    vec3 peakColor = mix(u_primary, vec3(1.0, 0.72, 0.45), core * 0.32 * (1.0 - u_light * 0.65));

    float orangeMix = smoothstep(0.28, 0.82, v_energy + step(0.92, v_lane) * 0.18);
    vec3 color = mix(neutral, peakColor, orangeMix);

    float baseAlpha = u_light > 0.5 ? 0.34 : 0.42;
    float peakAlpha = u_light > 0.5 ? 0.88 : 0.96;
    float alpha = mix(baseAlpha, peakAlpha, orangeMix) * soft * v_depth;

    gl_FragColor = vec4(color, alpha);
  }
`

const COLS = 74
const ROWS = 38
const COUNT = COLS * ROWS

const DEFAULT_ANCHORS: [number, number][] = [
  [-0.42, -0.58],
  [0.0, -0.58],
  [0.42, -0.58],
]

export function HeroKineticCanvas({
  stageRef,
  boosted,
  activeMetric,
  metricAnchorRefs,
}: {
  stageRef: RefObject<HTMLElement | null>
  boosted: boolean
  activeMetric: number
  metricAnchorRefs: RefObject<(HTMLElement | null)[]>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boostTargetRef = useRef(0)
  const activeMetricRef = useRef(activeMetric)
  const metricAnchorRefsRef = useRef(metricAnchorRefs)
  const triggerAnchorChangeRef = useRef<((metric: number) => void) | null>(null)

  metricAnchorRefsRef.current = metricAnchorRefs

  useEffect(() => {
    boostTargetRef.current = boosted ? 1 : 0
  }, [boosted])

  useEffect(() => {
    activeMetricRef.current = activeMetric
    triggerAnchorChangeRef.current?.(activeMetric)
  }, [activeMetric])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!gl) return

    const compiled = compileProgram(gl, vertexShader, fragmentShader)
    if (!compiled) return
    const { program, release } = compiled

    const data = new Float32Array(COUNT * 3)
    let offset = 0
    for (let row = 0; row < ROWS; row++) {
      const gy = (row / (ROWS - 1)) * 2 - 1
      const lane = row % 6 === 0 ? 0.95 : row % 3 === 0 ? 0.6 : 0.2
      for (let col = 0; col < COLS; col++) {
        const gx = (col / (COLS - 1)) * 2 - 1
        data[offset++] = gx
        data[offset++] = gy
        data[offset++] = lane
      }
    }

    const buffer = gl.createBuffer()
    if (!buffer) {
      release()
      return
    }

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)

    const aGrid = gl.getAttribLocation(program, 'a_grid')
    const aLane = gl.getAttribLocation(program, 'a_lane')
    const stride = 3 * 4
    gl.enableVertexAttribArray(aGrid)
    gl.vertexAttribPointer(aGrid, 2, gl.FLOAT, false, stride, 0)
    gl.enableVertexAttribArray(aLane)
    gl.vertexAttribPointer(aLane, 1, gl.FLOAT, false, stride, 8)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

    const uResolution = gl.getUniformLocation(program, 'u_resolution')
    const uTime = gl.getUniformLocation(program, 'u_time')
    const uBoost = gl.getUniformLocation(program, 'u_boost')
    const uScroll = gl.getUniformLocation(program, 'u_scroll')
    const uPointer = gl.getUniformLocation(program, 'u_pointer')
    const uPointerActive = gl.getUniformLocation(program, 'u_pointerActive')
    const uPointerVel = gl.getUniformLocation(program, 'u_pointerVel')
    const uRipple0 = gl.getUniformLocation(program, 'u_ripple0')
    const uRipple1 = gl.getUniformLocation(program, 'u_ripple1')
    const uRipple2 = gl.getUniformLocation(program, 'u_ripple2')
    const uAnchor0 = gl.getUniformLocation(program, 'u_anchor0')
    const uAnchor1 = gl.getUniformLocation(program, 'u_anchor1')
    const uAnchor2 = gl.getUniformLocation(program, 'u_anchor2')
    const uAnchorWeights = gl.getUniformLocation(program, 'u_anchorWeights')
    const uLight = gl.getUniformLocation(program, 'u_light')
    const uGround = gl.getUniformLocation(program, 'u_ground')
    const uMuted = gl.getUniformLocation(program, 'u_muted')
    const uInk = gl.getUniformLocation(program, 'u_ink')
    const uPrimary = gl.getUniformLocation(program, 'u_primary')

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = true
    let previousTs = 0
    let simTime = 1.6
    let currentBoost = 0
    let scrollFactor = 0

    let targetPointerX = 0
    let targetPointerY = 0
    let pointerX = 0
    let pointerY = 0
    let pointerActive = 0
    let targetPointerActive = 0
    let pointerVel = 0

    const ripples: [number, number, number][] = [
      [0, 0, -1],
      [0, 0, -1],
      [0, 0, -1],
    ]
    let nextRipple = 0

    const anchors: [number, number][] = [
      [...DEFAULT_ANCHORS[0]],
      [...DEFAULT_ANCHORS[1]],
      [...DEFAULT_ANCHORS[2]],
    ]
    const anchorWeights: [number, number, number] = [0, 0, 0]

    const syncMetricAnchors = () => {
      const stageRect = stage.getBoundingClientRect()
      if (stageRect.width === 0 || stageRect.height === 0) return
      const elements = metricAnchorRefsRef.current.current
      for (let i = 0; i < 3; i++) {
        const el = elements?.[i]
        if (!el) {
          anchors[i] = [...DEFAULT_ANCHORS[i]]
          continue
        }
        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width * 0.5
        const cy = rect.bottom - 5
        const nx = ((cx - stageRect.left) / stageRect.width) * 2 - 1
        const ny = -(((cy - stageRect.top) / stageRect.height) * 2 - 1)
        anchors[i] = [Math.max(-1.05, Math.min(1.05, nx)), Math.max(-1.05, Math.min(1.05, ny))]
      }
    }

    let palette: {
      light: number
      ground: Rgb
      muted: Rgb
      ink: Rgb
      primary: Rgb
    } = {
      light: 1,
      ground: [0.97, 0.97, 0.98],
      muted: [0.36, 0.4, 0.45],
      ink: [0.1, 0.11, 0.13],
      primary: [1, 0.42, 0.24],
    }

    const draw = (timestamp: number) => {
      frame = 0
      if (!canvas || !gl || gl.isContextLost() || document.hidden) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = computeCanvasDpr(rect.width, rect.height)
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
        simTime += dt * (1 + currentBoost * 0.85)
        const prevX = pointerX
        const prevY = pointerY
        pointerX += (targetPointerX - pointerX) * 0.1
        pointerY += (targetPointerY - pointerY) * 0.1
        pointerActive += (targetPointerActive - pointerActive) * 0.08
        const instantVel = Math.hypot(pointerX - prevX, pointerY - prevY) * 18
        pointerVel += (Math.min(1, instantVel) - pointerVel) * 0.14

        for (let i = 0; i < ripples.length; i++) {
          if (ripples[i][2] >= 0) {
            ripples[i][2] += dt * 1.15
            if (ripples[i][2] > 2.65) ripples[i][2] = -1
          }
        }

        const activeIdx = activeMetricRef.current
        for (let i = 0; i < 3; i++) {
          const targetWeight = activeIdx === i ? 1 : 0
          anchorWeights[i] += (targetWeight - anchorWeights[i]) * 0.09
        }
      } else {
        currentBoost = 0
        pointerActive = 0
        pointerVel = 0
        for (let i = 0; i < ripples.length; i++) ripples[i][2] = -1
        const activeIdx = activeMetricRef.current
        anchorWeights[0] = activeIdx === 0 ? 1 : 0
        anchorWeights[1] = activeIdx === 1 ? 1 : 0
        anchorWeights[2] = activeIdx === 2 ? 1 : 0
      }

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      gl.uniform2f(uResolution, width, height)
      gl.uniform1f(uTime, simTime)
      gl.uniform1f(uBoost, currentBoost)
      gl.uniform1f(uScroll, scrollFactor)
      gl.uniform2f(uPointer, pointerX, pointerY)
      gl.uniform1f(uPointerActive, pointerActive)
      gl.uniform1f(uPointerVel, pointerVel)
      gl.uniform3f(uRipple0, ripples[0][0], ripples[0][1], ripples[0][2])
      gl.uniform3f(uRipple1, ripples[1][0], ripples[1][1], ripples[1][2])
      gl.uniform3f(uRipple2, ripples[2][0], ripples[2][1], ripples[2][2])
      gl.uniform2f(uAnchor0, anchors[0][0], anchors[0][1])
      gl.uniform2f(uAnchor1, anchors[1][0], anchors[1][1])
      gl.uniform2f(uAnchor2, anchors[2][0], anchors[2][1])
      gl.uniform3f(uAnchorWeights, anchorWeights[0], anchorWeights[1], anchorWeights[2])
      gl.uniform1f(uLight, palette.light)
      gl.uniform3f(uGround, palette.ground[0], palette.ground[1], palette.ground[2])
      gl.uniform3f(uMuted, palette.muted[0], palette.muted[1], palette.muted[2])
      gl.uniform3f(uInk, palette.ink[0], palette.ink[1], palette.ink[2])
      gl.uniform3f(uPrimary, palette.primary[0], palette.primary[1], palette.primary[2])

      gl.drawArrays(gl.POINTS, 0, COUNT)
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
      palette = {
        light: isDark ? 0 : 1,
        ground: readCssTokenRgb(root, '--ground', isDark ? [0.06, 0.07, 0.08] : [0.97, 0.97, 0.98]),
        muted: readCssTokenRgb(root, '--muted', isDark ? [0.76, 0.79, 0.83] : [0.36, 0.4, 0.45]),
        ink: readCssTokenRgb(root, '--ink', isDark ? [0.97, 0.97, 0.98] : [0.1, 0.11, 0.13]),
        primary: readCssTokenRgb(root, '--primary', [1, 0.42, 0.24]),
      }
      cancelAnimationFrame(frame)
      previousTs = 0
      draw(performance.now())
    }

    const toNdcCoords = (clientX: number, clientY: number): [number, number] => {
      const rect = stage.getBoundingClientRect()
      const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
      const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
      return [Math.max(-1.1, Math.min(1.1, nx)), Math.max(-1.1, Math.min(1.1, ny))]
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const [gx, gy] = toNdcCoords(event.clientX, event.clientY)
      targetPointerX = gx
      targetPointerY = gy
      targetPointerActive = 1
    }

    const onPointerLeave = () => {
      targetPointerActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      if (motionQuery.matches) return
      const [gx, gy] = toNdcCoords(event.clientX, event.clientY)
      ripples[nextRipple] = [gx, gy, 0]
      nextRipple = (nextRipple + 1) % ripples.length
    }

    const onResize = () => {
      syncMetricAnchors()
      schedule()
    }

    triggerAnchorChangeRef.current = (nextMetric: number) => {
      syncMetricAnchors()
      if (motionQuery.matches) {
        anchorWeights[0] = nextMetric === 0 ? 1 : 0
        anchorWeights[1] = nextMetric === 1 ? 1 : 0
        anchorWeights[2] = nextMetric === 2 ? 1 : 0
        draw(performance.now())
        return
      }
      if (nextMetric >= 0 && nextMetric <= 2) {
        const [ax, ay] = anchors[nextMetric]
        ripples[nextRipple] = [ax, ay, 0]
        nextRipple = (nextRipple + 1) % ripples.length
      }
    }

    const onScroll = () => {
      const rect = stage.getBoundingClientRect()
      const ratio = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)))
      scrollFactor = ratio
    }

    const themeObserver = new MutationObserver(syncTheme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    const resizeObserver = new ResizeObserver(onResize)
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
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', schedule)
    motionQuery.addEventListener('change', schedule)

    onScroll()
    syncMetricAnchors()
    syncTheme()

    return () => {
      triggerAnchorChangeRef.current = null
      cancelAnimationFrame(frame)
      themeObserver.disconnect()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerleave', onPointerLeave)
      stage.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', schedule)
      motionQuery.removeEventListener('change', schedule)
      gl.deleteBuffer(buffer)
      release()
    }
  }, [stageRef])

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <div className={styles.fallbackGrid} />
      <canvas ref={canvasRef} className={styles.canvas} />
      <div className={styles.vignette} />
    </div>
  )
}
