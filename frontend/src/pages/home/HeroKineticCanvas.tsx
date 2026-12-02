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
  varying float v_fade;

  float rippleField(vec2 screenPos, vec2 scale, vec3 rip) {
    if (rip.z < 0.0 || rip.z > 2.6) return 0.0;
    float d = length((screenPos - rip.xy) * scale);
    float progress = rip.z / 2.6;
    float radius = pow(progress, 0.86) * 3.15;
    float crest = exp(-pow((d - radius) / 0.085, 2.0));
    float echo = exp(-pow((d - radius * 0.82) / 0.14, 2.0)) * 0.32;
    float fadeIn = smoothstep(0.0, 0.08, rip.z);
    float fadeOut = 1.0 - smoothstep(0.35, 2.6, rip.z);
    return (crest + echo) * fadeIn * fadeOut;
  }

  float anchorField(vec2 screenPos, vec2 scale, vec2 anchor) {
    float d = length((screenPos - anchor) * scale);
    return exp(-d * d * 19.0);
  }

  float waveHeight(vec2 pos, float t, float boost) {
    float flow = t * 0.76;
    float warp = 0.18 * sin(pos.y * 1.85 + flow * 0.55);
    float px = pos.x + warp;
    float slope = (pos.x * 0.5 + 0.5) * 0.24;
    float swell = sin(px * 2.5 - flow * 0.95 + pos.y * 0.9) * 0.14;
    float crossSwell = cos(pos.y * 2.9 + flow * 0.65 - px * 1.25) * 0.085;
    float crest = pow(max(0.0, sin(px * 1.85 - pos.y * 1.35 - flow * 1.15)), 3.2) * (0.16 + boost * 0.13);
    return slope + swell + crossSwell + crest;
  }

  // Metric 0: dual-frame alternating rhythm harmonics
  float waveExercises(vec2 pos, float t) {
    float flow = t * 0.8;
    float p1 = exp(-pow((pos.x + 0.36) * 2.1, 2.0)) * (0.5 + 0.5 * sin(flow * 2.2 + pos.y * 2.4));
    float p2 = exp(-pow((pos.x - 0.36) * 2.1, 2.0)) * (0.5 + 0.5 * cos(flow * 2.2 - pos.y * 2.4));
    float ripple = sin(pos.x * 4.0 - flow * 1.6) * cos(pos.y * 2.8 + flow * 1.1) * 0.085;
    return 0.16 + (p1 + p2) * 0.24 + ripple;
  }

  // Metric 1: progressive weekly overload with deload trough
  float waveMesocycle(vec2 pos, float t) {
    float flow = t * 0.8;
    float u = clamp((pos.x + 1.0) * 0.5, 0.0, 1.0);
    float ramp = smoothstep(0.05, 0.72, u) * 0.34;
    float deload = smoothstep(0.70, 0.96, u) * 0.22;
    float steps = sin(u * 18.85 - flow * 1.1) * 0.045;
    float crossWave = cos(pos.y * 3.0 + flow * 0.85) * 0.06;
    return 0.12 + ramp - deload + steps + crossWave;
  }

  // Metric 2: damped TDEE calibration converging onto a center baseline
  float waveTdee(vec2 pos, float t) {
    float flow = t * 0.8;
    float u = clamp((pos.x + 1.0) * 0.5, 0.0, 1.0);
    float damping = mix(1.0, 0.16, smoothstep(0.05, 0.9, u));
    float osc = sin(pos.x * 5.0 - flow * 1.7 + pos.y * 1.4) * 0.21 * damping;
    float band = exp(-pos.y * pos.y * 5.5) * smoothstep(0.2, 0.9, u) * 0.20;
    return 0.22 + osc + band;
  }

  void main() {
    vec2 g = a_grid;
    float t = u_time;

    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    float yaw = u_pointer.x * 0.065 * u_pointerActive;
    float pitch = 0.48 + u_scroll * 0.14 - u_pointer.y * 0.038 * u_pointerActive;
    float cy = cos(yaw);
    float sy = sin(yaw);
    float cp = cos(pitch);
    float sp = sin(pitch);
    float fov = 1.72;
    float xSpread = clamp(aspect, 0.9, 1.5);
    float xNorm = max(0.75, aspect * 0.78);
    float worldX = g.x * 2.55 * xSpread;
    float worldZ = g.y * 1.65 + 0.05;
    float baseY = -0.60;
    float screenYOffset = 0.26;

    // Base-plane screen NDC projection so anchors, pointer, and ripples align with DOM
    vec3 baseWorld = vec3(worldX, baseY, worldZ);
    vec3 baseRotY = vec3(baseWorld.x * cy - baseWorld.z * sy, baseWorld.y, baseWorld.x * sy + baseWorld.z * cy);
    vec3 baseView = vec3(baseRotY.x, baseRotY.y * cp + baseRotY.z * sp, -baseRotY.y * sp + baseRotY.z * cp + 2.75);
    vec2 baseScreen = (baseView.xy * fov) / max(0.45, baseView.z);
    baseScreen.x /= xNorm;
    baseScreen.y += screenYOffset;

    vec2 metricScale = vec2(max(0.75, aspect * 0.62), 1.0);

    float baseWeight = max(0.0, 1.0 - (u_anchorWeights.x + u_anchorWeights.y + u_anchorWeights.z));
    float h =
      waveHeight(g, t, u_boost) * baseWeight +
      waveExercises(g, t) * u_anchorWeights.x +
      waveMesocycle(g, t) * u_anchorWeights.y +
      waveTdee(g, t) * u_anchorWeights.z;

    // Magnetic pointer force-field depression & wake in screen space
    float pDist = length((baseScreen - u_pointer) * metricScale);
    float pInfluence = u_pointerActive * exp(-pDist * pDist * 5.8);
    float pRing = pInfluence * (0.13 + 0.14 * u_pointerVel) * (0.45 + 0.55 * cos(pDist * 11.5 - t * 3.2));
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
    float ambientMound = (a0 + a1 + a2) * (0.35 + 0.12 * sin(t * 1.4));
    float activeMound = a0 * u_anchorWeights.x + a1 * u_anchorWeights.y + a2 * u_anchorWeights.z;
    h += ambientMound * 0.08 + activeMound * 0.34;

    // World space position (grounded athletic stadium floor)
    vec3 world = vec3(worldX, baseY + h, worldZ);
    vec3 rotY = vec3(world.x * cy - world.z * sy, world.y, world.x * sy + world.z * cy);
    vec3 viewPos = vec3(rotY.x, rotY.y * cp + rotY.z * sp, -rotY.y * sp + rotY.z * cp + 2.75);

    vec2 proj = (viewPos.xy * fov) / max(0.45, viewPos.z);
    proj.x /= xNorm;
    proj.y += screenYOffset;

    gl_Position = vec4(proj.x, proj.y, clamp((viewPos.z - 1.2) / 4.5, -0.95, 0.95), 1.0);

    float laneTrack = step(0.86, a_lane);
    float lanePulse = laneTrack * pow(0.5 + 0.5 * sin(g.x * 2.6 - t * (1.15 + u_boost * 0.75) + g.y * 2.2), 4.0);

    float depthScale = clamp(2.55 / max(0.85, viewPos.z), 0.58, 1.48);
    float crestEnergy = smoothstep(0.28, 0.56, h);
    float energy = clamp(
      crestEnergy * 0.68 +
      lanePulse * 0.42 +
      pInfluence * 0.92 +
      rSum * 1.25 +
      ambientMound * 0.32 +
      activeMound * 1.08 +
      u_boost * 0.24 * crestEnergy,
      0.0,
      1.0
    );

    float edgeX = 1.0 - smoothstep(0.68, 0.99, abs(g.x));
    float edgeFar = 1.0 - smoothstep(0.54, 0.99, g.y);
    float edgeNear = smoothstep(-0.99, -0.74, g.y);
    float screenEdgeX = 1.0 - smoothstep(0.86, 1.03, abs(proj.x));
    vec2 titleOffset = (proj - vec2(0.0, 0.30)) * vec2(1.15, 1.65);
    float titleMask = exp(-dot(titleOffset, titleOffset) * 2.2);
    float calmAtten = 1.0 - titleMask * (0.46 - min(0.28, energy * 0.35));

    v_energy = energy;
    v_depth = clamp(1.0 - (viewPos.z - 1.45) / 3.15, 0.14, 1.0);
    v_lane = a_lane;
    v_fade = edgeX * edgeFar * edgeNear * screenEdgeX * calmAtten;

    float dprScale = clamp(u_resolution.y / 820.0, 0.72, 1.55);
    float laneBoost = laneTrack * 0.95 + step(0.5, a_lane) * (1.0 - laneTrack) * 0.35;
    gl_PointSize = (2.2 + energy * 4.6 + laneBoost) * depthScale * dprScale;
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
  varying float v_fade;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float dist = length(c);
    if (dist > 0.5) discard;

    float focus = smoothstep(0.16, 0.78, v_depth);
    float innerEdge = mix(0.15, 0.27, focus);
    float outerEdge = mix(0.49, 0.44, focus);
    float disc = 1.0 - smoothstep(innerEdge, outerEdge, dist);
    float core = 1.0 - smoothstep(0.0, 0.24, dist);
    float halo = exp(-dist * dist * 10.5) * v_energy * (u_light > 0.5 ? 0.24 : 0.42);

    // Dual-theme neutral mist vs vibrant orange peak / pulse separation
    vec3 baseNeutral = mix(u_muted, u_ink, v_depth * (u_light > 0.5 ? 0.42 : 0.62));
    vec3 neutral = mix(u_ground, baseNeutral, mix(0.45, 1.0, v_depth));
    float orangeMix = smoothstep(0.40, 0.76, v_energy);
    vec3 hotHighlight = u_light > 0.5 ? vec3(1.0, 0.62, 0.38) : vec3(1.0, 0.80, 0.58);
    vec3 peakColor = mix(u_primary, hotHighlight, core * (u_light > 0.5 ? 0.16 : 0.42) * v_energy);
    vec3 color = mix(neutral, peakColor, orangeMix);

    float laneAlpha = mix(0.84, 1.12, step(0.86, v_lane));
    float baseAlpha = u_light > 0.5 ? 0.30 : 0.38;
    float peakAlpha = u_light > 0.5 ? 0.90 : 0.96;
    float shape = clamp(disc + halo * orangeMix, 0.0, 1.0);
    float alpha = mix(baseAlpha, peakAlpha, orangeMix) * shape * laneAlpha * mix(0.32, 1.0, v_depth) * v_fade;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(color, alpha);
  }
`

const COLS = 104
const ROWS = 50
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
  const backdropRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boostTargetRef = useRef(0)
  const activeMetricRef = useRef(activeMetric)
  const triggerAnchorChangeRef = useRef<((metric: number) => void) | null>(null)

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
      const gy = 1 - (row / (ROWS - 1)) * 2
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
    let simTime = 1.8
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
    let autoRippleTimer = 1.6 + Math.random() * 1.0
    let lastAutoX = 0
    let lastAutoY = -0.25

    const spawnRipple = (gx: number, gy: number) => {
      ripples[nextRipple] = [gx, gy, 0]
      nextRipple = (nextRipple + 1) % ripples.length
    }

    const nextAutoInterval = () => 2.8 + Math.random() * 2.0

    const pickAmbientRippleCoords = (): [number, number] => {
      let gx = 0
      let gy = -0.25
      for (let attempt = 0; attempt < 5; attempt++) {
        gx = (Math.random() * 2 - 1) * 0.78
        gy = -0.72 + Math.random() * 0.96
        if (Math.hypot(gx - lastAutoX, gy - lastAutoY) >= 0.42) break
      }
      lastAutoX = gx
      lastAutoY = gy
      return [gx, gy]
    }

    const anchors: [number, number][] = [
      [...DEFAULT_ANCHORS[0]],
      [...DEFAULT_ANCHORS[1]],
      [...DEFAULT_ANCHORS[2]],
    ]
    const anchorWeights: [number, number, number] = [0, 0, 0]

    const syncMetricAnchors = () => {
      const stageRect = stage.getBoundingClientRect()
      if (stageRect.width === 0 || stageRect.height === 0) return
      const elements = metricAnchorRefs.current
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

      const dpr = computeCanvasDpr(rect.width, rect.height, 2_800_000)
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
        const pointerLerp = 1 - Math.exp(-6.5 * dt)
        const activeLerp = 1 - Math.exp(-5 * dt)
        const velLerp = 1 - Math.exp(-9 * dt)
        const anchorLerp = 1 - Math.exp(-5.5 * dt)

        currentBoost += (boostTargetRef.current - currentBoost) * boostLerp
        simTime += dt * (1 + currentBoost * 0.85)
        const prevX = pointerX
        const prevY = pointerY
        pointerX += (targetPointerX - pointerX) * pointerLerp
        pointerY += (targetPointerY - pointerY) * pointerLerp
        pointerActive += (targetPointerActive - pointerActive) * activeLerp
        const pointerStep = Math.hypot(pointerX - prevX, pointerY - prevY)
        const instantVel = (pointerStep / Math.max(0.008, dt)) * 0.3
        pointerVel += (Math.min(1, instantVel) - pointerVel) * velLerp

        for (let i = 0; i < ripples.length; i++) {
          if (ripples[i][2] >= 0) {
            ripples[i][2] += dt * 1.15
            if (ripples[i][2] > 2.65) ripples[i][2] = -1
          }
        }

        if (targetPointerActive === 0 && boostTargetRef.current === 0) {
          autoRippleTimer -= dt
          if (autoRippleTimer <= 0) {
            const [rx, ry] = pickAmbientRippleCoords()
            spawnRipple(rx, ry)
            autoRippleTimer = nextAutoInterval()
          }
        }

        const activeIdx = activeMetricRef.current
        for (let i = 0; i < 3; i++) {
          const targetWeight = activeIdx === i ? 1 : 0
          anchorWeights[i] += (targetWeight - anchorWeights[i]) * anchorLerp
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
      backdropRef.current?.classList.add(styles.backdropReady)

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
      autoRippleTimer = 1.6 + Math.random() * 1.2
    }

    const onPointerLeave = () => {
      targetPointerActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      if (motionQuery.matches) return
      const [gx, gy] = toNdcCoords(event.clientX, event.clientY)
      spawnRipple(gx, gy)
      autoRippleTimer = nextAutoInterval()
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
        spawnRipple(ax, ay)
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
  }, [stageRef, metricAnchorRefs])

  return (
    <div ref={backdropRef} className={styles.backdrop} aria-hidden="true">
      <div className={styles.fallbackGrid} />
      <canvas ref={canvasRef} className={styles.canvas} />
      <div className={styles.vignette} />
    </div>
  )
}
