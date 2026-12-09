import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroCadenceCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

type ParticleField = {
  data: Float32Array
  count: number
}

function createRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Generates an organic blue-noise field of particle positions in isotropic world space
 * (height = 1.0, width = aspect) using Bridson's Poisson-disk sampling.
 */
function samplePoissonField(aspect: number, reducedMotion: boolean): ParticleField {
  const safeAspect = Math.max(0.45, Math.min(3.2, aspect))
  const halfW = safeAspect * 0.56
  const halfH = 0.56
  const width = halfW * 2
  const height = halfH * 2
  const minDist = reducedMotion ? 0.038 : 0.0255
  const minDistSq = minDist * minDist
  const cellSize = minDist / Math.SQRT2
  const cols = Math.max(1, Math.ceil(width / cellSize))
  const rows = Math.max(1, Math.ceil(height / cellSize))
  const grid = new Int32Array(cols * rows).fill(-1)

  const maxCount = reducedMotion ? 1400 : 3200
  const maxAttempts = 20
  const rand = createRng(0x4a19e3c7)

  const pointsX: number[] = []
  const pointsY: number[] = []
  const active: number[] = []

  const addPoint = (x: number, y: number) => {
    const gx = Math.floor((x + halfW) / cellSize)
    const gy = Math.floor((y + halfH) / cellSize)
    if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) return false
    const idx = pointsX.length
    pointsX.push(x)
    pointsY.push(y)
    active.push(idx)
    grid[gy * cols + gx] = idx
    return true
  }

  addPoint((rand() - 0.5) * width * 0.4, (rand() - 0.5) * height * 0.4)

  while (active.length > 0 && pointsX.length < maxCount) {
    const activeIdx = Math.floor(rand() * active.length)
    const pIdx = active[activeIdx]
    const px = pointsX[pIdx]
    const py = pointsY[pIdx]
    let found = false

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const angle = rand() * Math.PI * 2
      const radius = minDist * (1 + rand())
      const nx = px + Math.cos(angle) * radius
      const ny = py + Math.sin(angle) * radius
      if (nx < -halfW || nx > halfW || ny < -halfH || ny > halfH) continue

      const gx = Math.floor((nx + halfW) / cellSize)
      const gy = Math.floor((ny + halfH) / cellSize)
      let ok = true

      const x0 = Math.max(0, gx - 2)
      const x1 = Math.min(cols - 1, gx + 2)
      const y0 = Math.max(0, gy - 2)
      const y1 = Math.min(rows - 1, gy + 2)

      for (let cy = y0; cy <= y1 && ok; cy++) {
        const rowOffset = cy * cols
        for (let cx = x0; cx <= x1; cx++) {
          const neighbor = grid[rowOffset + cx]
          if (neighbor !== -1) {
            const dx = nx - pointsX[neighbor]
            const dy = ny - pointsY[neighbor]
            if (dx * dx + dy * dy < minDistSq) {
              ok = false
              break
            }
          }
        }
      }

      if (ok && addPoint(nx, ny)) {
        found = true
        break
      }
    }

    if (!found) {
      active[activeIdx] = active[active.length - 1]
      active.pop()
    }
  }

  const count = pointsX.length
  const data = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const base = i * 4
    data[base] = pointsX[i]
    data[base + 1] = pointsY[i]
    data[base + 2] = rand()
    data[base + 3] = 0.72 + rand() * 0.56
  }

  return { data, count }
}

const vertexShader = `
  precision highp float;

  attribute vec2 a_pos;
  attribute vec2 a_meta;

  uniform float u_aspect;
  uniform float u_dpr;
  uniform float u_pointUnit;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform vec2 u_ringPos;
  uniform vec2 u_ringLagPos;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec3 u_anchorX;
  uniform vec3 u_anchorW;

  varying float v_angle;
  varying float v_scale;
  varying float v_energy;
  varying float v_colorWave;
  varying float v_alpha;

  // Compact 2D Simplex noise for weightless drift and organic halo breathing.
  vec3 mod289(vec3 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }

  vec2 mod289(vec2 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }

  vec3 permute(vec3 x) {
    return mod289(((x * 34.0) + 1.0) * x);
  }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
      -0.577350269189626,
      0.024390243902439
    );
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(
      permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0)
    );
    vec3 m = max(
      0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)),
      0.0
    );
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  vec3 evalRipple(vec2 p, vec3 ripple) {
    if (ripple.z < 0.0 || ripple.z > 2.2) return vec3(0.0);
    vec2 d = p - ripple.xy;
    float dist = length(d);
    float radius = pow(ripple.z / 2.2, 0.78) * 0.85;
    float ring = exp(-pow((dist - radius) / 0.075, 2.0));
    float env = smoothstep(0.0, 0.14, ripple.z) * (1.0 - smoothstep(0.55, 2.2, ripple.z));
    float strength = ring * env;
    vec2 dir = dist > 0.0005 ? d / dist : vec2(1.0, 0.0);
    return vec3(dir * strength * 0.048, strength);
  }

  void main() {
    float seed = a_meta.x;
    float sizeBias = a_meta.y;

    // Gentle weightless drift in two octaves of Simplex noise.
    vec2 p = a_pos;
    float driftX = snoise(p * 1.9 + vec2(u_time * 0.12, seed * 4.3));
    float driftY = snoise(p * 1.9 + vec2(-u_time * 0.11 + 5.7, seed * 3.1));
    p += vec2(driftX, driftY) * 0.014;
    p.y += u_scroll * 0.06;

    // Organic noise fields for halo modulation, capsule orientation, and sparse ambient field.
    float nRing = snoise(p * 2.1 + vec2(u_time * 0.16, -u_time * 0.12));
    float nAngle = snoise(p * 1.35 + vec2(u_time * 0.09, u_time * 0.07));
    float nAmbient = snoise(p * 1.65 + vec2(u_time * 0.14, -u_time * 0.11));

    vec2 delta = p - u_ringPos;
    float dist = length(delta);
    vec2 dir = dist > 0.0005 ? delta / dist : vec2(cos(seed * 6.28318), sin(seed * 6.28318));

    float lagDist = length(p - u_ringLagPos);

    // Breathing hollow halo radius (2.4s base pulse coupled with pointer boost).
    float baseR =
      0.215 +
      0.024 * sin(u_time * 1.45) +
      0.014 * cos(u_time * 2.9 + nAngle * 1.6) -
      u_boost * 0.025 +
      nRing * 0.045;

    float innerVoid = smoothstep(0.055, 0.145, dist);
    float ringCore = exp(-pow((dist - baseR) / 0.088, 2.0)) * innerVoid;
    float ringBand =
      (exp(-pow((dist - baseR * 0.96) / 0.145, 2.0)) +
        0.38 * exp(-pow((lagDist - baseR * 1.05) / 0.16, 2.0))) *
      innerVoid;

    // Radial magnetic repulsion along the active band + 3 click shock rings.
    float push =
      pow(clamp(ringBand, 0.0, 1.3), 0.8) *
      (0.042 + 0.045 * u_pointerActive + 0.055 * u_pointerVel + 0.025 * u_boost);

    vec3 rip0 = evalRipple(p, u_ripple0);
    vec3 rip1 = evalRipple(p, u_ripple1);
    vec3 rip2 = evalRipple(p, u_ripple2);
    vec2 ripplePush = rip0.xy + rip1.xy + rip2.xy;
    float rippleEnergy = clamp(rip0.z + rip1.z + rip2.z, 0.0, 1.2);

    p += dir * push + ripplePush;

    // Sparse ambient outer particles twinkling gently.
    float ambientField = smoothstep(0.14, 0.72, nAmbient) * (0.45 + 0.55 * sin(u_time * 0.9 + seed * 6.28318));
    ambientField = clamp(ambientField, 0.0, 1.0);

    // KPI 3-mode modulation (cursor tracking always remains primary).
    float anchorWeight = clamp(u_anchorW.x + u_anchorW.y + u_anchorW.z, 0.0, 1.0);
    float normX = p.x / max(0.5 * u_aspect, 0.45);
    float u01 = clamp(normX * 0.5 + 0.5, 0.0, 1.0);

    // Mode 0 (876 dual-frame): alternating parity phase pulses.
    float parity = step(0.5, seed);
    float dualPulse = 0.5 + 0.5 * sin(u_time * 2.61799 + parity * 3.14159);
    float anchorSpot0 = exp(-pow((normX - u_anchorX.x) * 3.2, 2.0)) * u_anchorW.x;
    float mode0Boost = u_anchorW.x * (dualPulse * 0.46 + anchorSpot0 * 0.45);

    // Mode 1 (4-8 wk mesocycle): progressive energy ramp left-to-right with right-edge deload.
    float ramp = smoothstep(0.1, 0.76, u01);
    float deload = smoothstep(0.78, 0.96, u01);
    float mode1Factor = mix(0.32, 1.24, ramp) * (1.0 - 0.55 * deload);
    float anchorSpot1 = exp(-pow((normX - u_anchorX.y) * 3.2, 2.0)) * u_anchorW.y;
    float mode1Boost = u_anchorW.y * (mode1Factor * 0.42 + anchorSpot1 * 0.4);

    // Mode 2 (28-day TDEE): particles settle calmly along the horizontal equilibrium axis.
    float eqBand = exp(-pow((p.y + 0.06) / 0.14, 2.0));
    float anchorSpot2 = exp(-pow((normX - u_anchorX.z) * 3.2, 2.0)) * u_anchorW.z;
    float mode2Boost = u_anchorW.z * (eqBand * 0.55 + anchorSpot2 * 0.35);

    float kpiBoost = mode0Boost + mode1Boost + mode2Boost;
    p.y = mix(p.y, mix(p.y, -0.06 + (p.y + 0.06) * 0.45, u_anchorW.z), u_anchorW.z * 0.38);

    // Magnetic orientation toward ring center blended with smooth organic flow.
    float radialAngle = atan(delta.y, delta.x);
    v_angle = radialAngle + nAngle * 0.55;

    // Gentle readability breathing room around centered hero headline when idle.
    vec2 ndc = vec2(p.x / (0.5 * max(u_aspect, 0.45)), p.y * 2.0);
    vec2 screenUv = ndc * 0.5 + 0.5;
    vec2 titleDelta = (screenUv - vec2(0.5, 0.67)) * vec2(1.0, 1.7);
    float titleCalm = exp(-dot(titleDelta, titleDelta) * 2.8) * (1.0 - u_pointerActive * 0.58);

    float haloScale = mix(0.24, 1.24, clamp(ringCore * 0.92 + ringBand * 0.36, 0.0, 1.0));
    float ambientScale = ambientField * 0.62 * smoothstep(0.08, 0.35, dist);
    float scale =
      max(haloScale * (0.45 + 0.55 * ringBand + 0.25 * u_pointerActive), ambientScale) +
      rippleEnergy * 0.65 +
      kpiBoost * 0.45;
    scale *= mix(1.0, 0.62, titleCalm) * (1.0 - anchorWeight * 0.08 + kpiBoost * 0.18);

    if (u_anchorW.y > 0.05) {
      scale *= mix(1.0, mode1Factor, u_anchorW.y * 0.45);
    }

    v_scale = scale;
    v_energy = clamp(
      ringCore * (0.58 + 0.32 * u_pointerActive + 0.24 * u_pointerVel + 0.26 * u_boost) +
        rippleEnergy * 0.92 +
        kpiBoost * 0.62,
      0.0,
      1.0
    );
    v_colorWave = 0.5 + 0.5 * sin(u_time * 1.3 + seed * 6.28318 + dist * 4.5);
    v_alpha = clamp(
      ringCore * 0.72 +
        ringBand * 0.36 +
        ambientField * 0.42 +
        rippleEnergy * 0.75 +
        kpiBoost * 0.48,
      0.0,
      0.95
    ) * (1.0 - titleCalm * 0.48);

    gl_PointSize = clamp(scale * 13.5 * sizeBias * u_pointUnit, 0.0, 34.0 * u_dpr);
    gl_Position = vec4(ndc, 0.0, 1.0);
  }
`

const fragmentShader = `
  precision highp float;

  uniform float u_light;
  uniform vec3 u_ink;
  uniform vec3 u_muted;
  uniform vec3 u_primary;
  uniform vec3 u_primaryHover;

  varying float v_angle;
  varying float v_scale;
  varying float v_energy;
  varying float v_colorWave;
  varying float v_alpha;

  void main() {
    if (v_scale < 0.12) discard;

    // Rotate gl_PointCoord into capsule local frame (+y is down in gl_PointCoord).
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(v_angle);
    float s = sin(v_angle);
    vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c);

    // Rounded capsule SDF (~2.7:1 aspect ratio) with generous margin inside the point sprite.
    vec2 halfBox = vec2(0.28, 0.095);
    float radius = 0.095;
    vec2 dVec = abs(q) - (halfBox - vec2(radius));
    float sdf = length(max(dVec, 0.0)) + min(max(dVec.x, dVec.y), 0.0) - radius;

    float edgeAA = mix(0.09, 0.045, clamp(v_scale, 0.0, 1.0));
    float shape = 1.0 - smoothstep(-edgeAA * 0.25, edgeAA, sdf);
    if (shape < 0.01) discard;

    vec3 neutralCol = u_light > 0.5 ? mix(u_muted, u_ink, 0.62) : mix(u_muted, u_ink, 0.72);
    vec3 accentCol = mix(u_primary, u_primaryHover, v_colorWave);
    float heat = smoothstep(0.22, 0.82, v_energy);

    vec3 color = mix(neutralCol, accentCol, heat);
    float alpha = shape * v_alpha * smoothstep(0.12, 0.30, v_scale);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(color, alpha);
  }
`

const UNIFORM_NAMES = [
  'u_aspect',
  'u_dpr',
  'u_pointUnit',
  'u_time',
  'u_boost',
  'u_scroll',
  'u_ringPos',
  'u_ringLagPos',
  'u_pointerActive',
  'u_pointerVel',
  'u_ripple0',
  'u_ripple1',
  'u_ripple2',
  'u_anchorX',
  'u_anchorW',
  'u_light',
  'u_ink',
  'u_muted',
  'u_primary',
  'u_primaryHover',
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]
type Uniforms = Record<UniformName, WebGLUniformLocation | null>

type Palette = {
  light: number
  ink: Rgb
  muted: Rgb
  primary: Rgb
  primaryHover: Rgb
}

const PALETTE_LIGHT: Palette = {
  light: 1,
  ink: [0.086, 0.094, 0.114],
  muted: [0.333, 0.369, 0.42],
  primary: [0.949, 0.318, 0.133],
  primaryHover: [1, 0.408, 0.231],
}

const PALETTE_DARK: Palette = {
  light: 0,
  ink: [0.961, 0.969, 0.98],
  muted: [0.612, 0.651, 0.71],
  primary: [1, 0.365, 0.18],
  primaryHover: [1, 0.49, 0.341],
}

const DEFAULT_ANCHOR_X = [-0.42, 0, 0.42]

type Scene = {
  program: WebGLProgram
  buffer: WebGLBuffer
  uniforms: Uniforms
  particleCount: number
  sampledAspect: number
  sampledReducedMotion: boolean
  release: () => void
}

/**
 * Hero backdrop for the public landing page: a Poisson-disk blue-noise field of micro rounded
 * capsules oriented magnetically around a damped cursor-following halo ring, with radial hover
 * repulsion, click shock ripples, CTA boost, and three-metric cadence coupling.
 */
export function HeroCadenceCanvas({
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
  const redrawRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    boostTargetRef.current = boosted ? 1 : 0
  }, [boosted])

  useEffect(() => {
    activeMetricRef.current = activeMetric
    redrawRef.current?.()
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

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let scene: Scene | null = null

    const uploadField = (targetScene: Scene, aspect: number, reducedMotion: boolean) => {
      const field = samplePoissonField(aspect, reducedMotion)
      gl.bindBuffer(gl.ARRAY_BUFFER, targetScene.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, field.data, gl.STATIC_DRAW)
      targetScene.particleCount = field.count
      targetScene.sampledAspect = aspect
      targetScene.sampledReducedMotion = reducedMotion
    }

    const buildScene = (initialAspect: number, reducedMotion: boolean): Scene | null => {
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

      const aPos = gl.getAttribLocation(compiled.program, 'a_pos')
      const aMeta = gl.getAttribLocation(compiled.program, 'a_meta')
      gl.enableVertexAttribArray(aPos)
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0)
      gl.enableVertexAttribArray(aMeta)
      gl.vertexAttribPointer(aMeta, 2, gl.FLOAT, false, 16, 8)

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.disable(gl.DEPTH_TEST)

      const uniforms = {} as Uniforms
      for (const name of UNIFORM_NAMES) {
        uniforms[name] = gl.getUniformLocation(compiled.program, name)
      }

      const built: Scene = {
        program: compiled.program,
        buffer,
        uniforms,
        particleCount: 0,
        sampledAspect: initialAspect,
        sampledReducedMotion: reducedMotion,
        release: () => {
          gl.deleteBuffer(buffer)
          compiled.release()
        },
      }
      uploadField(built, initialAspect, reducedMotion)
      return built
    }

    let frame = 0
    let visible = true
    let previousTs = 0
    let simTime = 0
    let currentBoost = 0
    let scrollFactor = 0

    let targetPointerX = 0
    let targetPointerY = -0.06
    let ringX = 0
    let ringY = -0.06
    let ringLagX = 0
    let ringLagY = -0.06
    let pointerActive = 0
    let targetPointerActive = 0
    let pointerVel = 0

    const ripples: [number, number, number][] = [
      [0, 0, -1],
      [0, 0, -1],
      [0, 0, -1],
    ]
    let nextRipple = 0
    let autoRippleTimer = 2.8
    let lastAutoX = 0
    let lastAutoY = -0.08

    const anchors = [...DEFAULT_ANCHOR_X]
    const anchorWeights: [number, number, number] = [0, 0, 0]

    let palette = PALETTE_LIGHT

    const spawnRipple = (wx: number, wy: number) => {
      ripples[nextRipple] = [wx, wy, 0]
      nextRipple = (nextRipple + 1) % ripples.length
    }

    const pickAmbientRipple = (aspect: number): [number, number] => {
      let wx = 0
      let wy = -0.08
      for (let attempt = 0; attempt < 5; attempt++) {
        wx = (Math.random() * 2 - 1) * 0.34 * Math.max(0.7, aspect)
        wy = -0.24 + Math.random() * 0.34
        if (Math.hypot(wx - lastAutoX, wy - lastAutoY) >= 0.22) break
      }
      lastAutoX = wx
      lastAutoY = wy
      return [wx, wy]
    }

    const syncAnchors = () => {
      const stageRect = stage.getBoundingClientRect()
      if (stageRect.width === 0) return
      const elements = metricAnchorRefs.current
      for (let i = 0; i < 3; i++) {
        const element = elements?.[i]
        if (!element) continue
        const rect = element.getBoundingClientRect()
        const nx = ((rect.left + rect.width * 0.5 - stageRect.left) / stageRect.width) * 2 - 1
        anchors[i] = Math.max(-0.9, Math.min(0.9, nx))
      }
    }

    const draw = (timestamp: number) => {
      frame = 0
      if (!gl || gl.isContextLost() || document.hidden || !scene) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = computeCanvasDpr(rect.width, rect.height, 2_200_000)
      const width = Math.max(1, Math.round(rect.width * dpr))
      const height = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
      }

      const aspect = width / Math.max(1, height)
      const reduced = motionQuery.matches
      if (
        Math.abs(aspect - scene.sampledAspect) / Math.max(0.45, scene.sampledAspect) > 0.12 ||
        reduced !== scene.sampledReducedMotion
      ) {
        uploadField(scene, aspect, reduced)
      }

      const dt = previousTs ? Math.min(0.05, (timestamp - previousTs) / 1000) : 0.016
      previousTs = timestamp

      if (!reduced) {
        const boostLerp = 1 - Math.exp(-5 * dt)
        const ringLerp = 1 - Math.exp(-(targetPointerActive > 0.5 ? 6.2 : 2.2) * dt)
        const lagLerp = 1 - Math.exp(-2.4 * dt)
        const activeLerp = 1 - Math.exp(-5 * dt)
        const velLerp = 1 - Math.exp(-9 * dt)
        const anchorLerp = 1 - Math.exp(-6 * dt)

        currentBoost += (boostTargetRef.current - currentBoost) * boostLerp
        simTime += dt * (1 + currentBoost * 0.8)

        const goalX =
          targetPointerActive > 0.5
            ? targetPointerX
            : Math.sin(simTime * 0.37) * 0.18 * Math.min(1.2, aspect * 0.65) +
              Math.cos(simTime * 0.21) * 0.08
        const goalY =
          targetPointerActive > 0.5 ? targetPointerY : -0.06 + Math.sin(simTime * 0.52) * 0.075

        const prevX = ringX
        const prevY = ringY
        ringX += (goalX - ringX) * ringLerp
        ringY += (goalY - ringY) * ringLerp
        ringLagX += (ringX - ringLagX) * lagLerp
        ringLagY += (ringY - ringLagY) * lagLerp

        pointerActive += (targetPointerActive - pointerActive) * activeLerp
        const step = Math.hypot(ringX - prevX, ringY - prevY)
        const instantVel = (step / Math.max(0.008, dt)) * 0.45
        pointerVel += (Math.min(1, instantVel) - pointerVel) * velLerp

        for (let i = 0; i < ripples.length; i++) {
          if (ripples[i][2] >= 0) {
            ripples[i][2] += dt
            if (ripples[i][2] > 2.25) ripples[i][2] = -1
          }
        }

        if (targetPointerActive === 0 && currentBoost < 0.2) {
          autoRippleTimer -= dt
          if (autoRippleTimer <= 0) {
            const [rx, ry] = pickAmbientRipple(aspect)
            spawnRipple(rx, ry)
            autoRippleTimer = 4.6 + Math.random() * 3.2
          }
        }

        const activeIdx = activeMetricRef.current
        for (let i = 0; i < 3; i++) {
          const targetWeight = activeIdx === i ? 1 : 0
          anchorWeights[i] += (targetWeight - anchorWeights[i]) * anchorLerp
        }
      } else {
        currentBoost = 0
        ringX = 0
        ringY = -0.06
        ringLagX = 0
        ringLagY = -0.06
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

      const { uniforms, particleCount } = scene
      const effectiveTime = reduced ? 1.8 : simTime
      const pointUnit =
        Math.max(0.72, Math.min(1.38, Math.min(rect.width, rect.height) / 760)) * dpr

      gl.uniform1f(uniforms.u_aspect, aspect)
      gl.uniform1f(uniforms.u_dpr, dpr)
      gl.uniform1f(uniforms.u_pointUnit, pointUnit)
      gl.uniform1f(uniforms.u_time, effectiveTime)
      gl.uniform1f(uniforms.u_boost, currentBoost)
      gl.uniform1f(uniforms.u_scroll, scrollFactor)
      gl.uniform2f(uniforms.u_ringPos, ringX, ringY)
      gl.uniform2f(uniforms.u_ringLagPos, ringLagX, ringLagY)
      gl.uniform1f(uniforms.u_pointerActive, pointerActive)
      gl.uniform1f(uniforms.u_pointerVel, pointerVel)
      gl.uniform3f(uniforms.u_ripple0, ripples[0][0], ripples[0][1], ripples[0][2])
      gl.uniform3f(uniforms.u_ripple1, ripples[1][0], ripples[1][1], ripples[1][2])
      gl.uniform3f(uniforms.u_ripple2, ripples[2][0], ripples[2][1], ripples[2][2])
      gl.uniform3f(uniforms.u_anchorX, anchors[0], anchors[1], anchors[2])
      gl.uniform3f(uniforms.u_anchorW, anchorWeights[0], anchorWeights[1], anchorWeights[2])
      gl.uniform1f(uniforms.u_light, palette.light)
      gl.uniform3f(uniforms.u_ink, palette.ink[0], palette.ink[1], palette.ink[2])
      gl.uniform3f(uniforms.u_muted, palette.muted[0], palette.muted[1], palette.muted[2])
      gl.uniform3f(uniforms.u_primary, palette.primary[0], palette.primary[1], palette.primary[2])
      gl.uniform3f(
        uniforms.u_primaryHover,
        palette.primaryHover[0],
        palette.primaryHover[1],
        palette.primaryHover[2],
      )

      gl.drawArrays(gl.POINTS, 0, particleCount)

      canvas.classList.add(styles.canvasReady)
      backdropRef.current?.classList.add(styles.backdropReady)

      if (!reduced && visible) {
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
      const fallback = isDark ? PALETTE_DARK : PALETTE_LIGHT
      palette = {
        light: isDark ? 0 : 1,
        ink: readCssTokenRgb(root, '--ink', fallback.ink),
        muted: readCssTokenRgb(root, '--muted', fallback.muted),
        primary: readCssTokenRgb(root, '--primary', fallback.primary),
        primaryHover: readCssTokenRgb(root, '--primary-hover', fallback.primaryHover),
      }
      cancelAnimationFrame(frame)
      previousTs = 0
      draw(performance.now())
    }

    const toWorldCoords = (clientX: number, clientY: number): [number, number] => {
      const rect = canvas.getBoundingClientRect()
      const aspect = rect.width / Math.max(1, rect.height)
      const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
      const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
      return [nx * 0.5 * aspect, ny * 0.5]
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const [wx, wy] = toWorldCoords(event.clientX, event.clientY)
      targetPointerX = wx
      targetPointerY = wy
      targetPointerActive = 1
      autoRippleTimer = 3.2 + Math.random() * 2.4
    }

    const onPointerLeave = () => {
      targetPointerActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      if (motionQuery.matches) return
      const [wx, wy] = toWorldCoords(event.clientX, event.clientY)
      spawnRipple(wx, wy)
      autoRippleTimer = 4.6 + Math.random() * 3.2
    }

    const onScroll = () => {
      const rect = stage.getBoundingClientRect()
      scrollFactor = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)))
    }

    const onResize = () => {
      syncAnchors()
      schedule()
    }

    const onContextLost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(frame)
      frame = 0
      scene = null
      previousTs = 0
    }

    const onContextRestored = () => {
      const rect = canvas.getBoundingClientRect()
      const aspect = rect.width / Math.max(1, rect.height)
      scene = buildScene(aspect || 1.6, motionQuery.matches)
      schedule()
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
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', schedule)
    motionQuery.addEventListener('change', schedule)

    redrawRef.current = () => {
      syncAnchors()
      if (motionQuery.matches) draw(performance.now())
    }

    const initRect = canvas.getBoundingClientRect()
    const initAspect =
      initRect.width > 0 && initRect.height > 0 ? initRect.width / initRect.height : 1.6
    scene = buildScene(initAspect, motionQuery.matches)
    onScroll()
    syncAnchors()
    syncTheme()

    return () => {
      redrawRef.current = null
      cancelAnimationFrame(frame)
      themeObserver.disconnect()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerleave', onPointerLeave)
      stage.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', schedule)
      motionQuery.removeEventListener('change', schedule)
      scene?.release()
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
