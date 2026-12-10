import { type RefObject, useEffect, useRef } from 'react'
import * as THREE from 'three'
import styles from './HeroCadenceCanvas.module.css'
import { readCssTokenRgb, type Rgb } from './webglUtils'

const SIM_SIZE = 256
const TEXEL_COUNT = SIM_SIZE * SIM_SIZE
const DEFAULT_DENSITY = 230
const DEFAULT_PARTICLES_SCALE = 0.59
const DEFAULT_RING_WIDTH = 0.011
const DEFAULT_RING_WIDTH2 = 0.107
const DEFAULT_RING_DISPLACEMENT = 0.53
const DEFAULT_ANCHOR_X = [-0.42, 0, 0.42]

const SIMPLEX_GLSL = `
  vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  float permute(float x) { return floor(mod(((x * 34.0) + 1.0) * x, 289.0)); }

  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float taylorInvSqrt(float r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + 1.0 * C.xxx;
    vec3 x2 = x0 - i2 + 2.0 * C.xxx;
    vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;

    i = mod(i, 289.0);
    vec4 p = permute(
      permute(
        permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) +
          i.y +
          vec4(0.0, i1.y, i2.y, 1.0)
      ) +
        i.x +
        vec4(0.0, i1.x, i2.x, 1.0)
    );

    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`

const simVertexShader = `
  void main() {
    gl_Position = vec4(position, 1.0);
  }
`

const simFragmentShader = `
  precision highp float;

  uniform sampler2D uPosition;
  uniform sampler2D uPosRefs;
  uniform vec2 uRingPos;
  uniform float uTime;
  uniform float uDeltaTime;
  uniform float uRingRadius;
  uniform float uRingWidth;
  uniform float uRingWidth2;
  uniform float uRingDisplacement;
  uniform float uSpreadScale;

  ${SIMPLEX_GLSL}

  void main() {
    vec2 simTexCoords = gl_FragCoord.xy / vec2(${SIM_SIZE.toFixed(1)}, ${SIM_SIZE.toFixed(1)});
    vec4 pFrame = texture2D(uPosition, simTexCoords);
    vec2 refPos = texture2D(uPosRefs, simTexCoords).xy;

    if (refPos.x > 50.0) {
      gl_FragColor = vec4(99.0, 99.0, 0.0, 0.0);
      return;
    }

    float scale = pFrame.z;
    float velocity = pFrame.w;
    float time = uTime * 0.5;
    vec2 curentPos = refPos;

    vec2 pos = pFrame.xy;
    pos *= 0.8;

    float dist = distance(curentPos.xy, uRingPos);
    float noise0 = snoise(vec3(curentPos.xy * 0.2 + vec2(18.4924, 72.9744), time * 0.5));
    float dist1 = distance(curentPos.xy + (noise0 * 0.005), uRingPos);

    float t =
      smoothstep(uRingRadius - (uRingWidth * 2.0), uRingRadius, dist) -
      smoothstep(uRingRadius, uRingRadius + uRingWidth, dist1);
    float t2 =
      smoothstep(uRingRadius - (uRingWidth2 * 2.0), uRingRadius, dist) -
      smoothstep(uRingRadius, uRingRadius + uRingWidth2, dist1);
    float t3 = smoothstep(uRingRadius + uRingWidth2, uRingRadius, dist);

    t = pow(t, 2.0);
    t2 = pow(t2, 3.0);

    t += t2 * 3.0;
    t += t3 * 0.4;
    t += snoise(vec3(curentPos.xy * 30.0 + vec2(11.4924, 12.9744), time * 0.5)) * t3 * 0.5;

    float nS = snoise(vec3(curentPos.xy * 2.0 + vec2(18.4924, 72.9744), time * 0.5));
    t += pow((nS + 1.5) * 0.5, 2.0) * (0.6 * uSpreadScale);

    float noise1 = snoise(vec3(curentPos.xy * 4.0 + vec2(88.494, 32.4397), time * 0.35));
    float noise2 = snoise(vec3(curentPos.xy * 4.0 + vec2(50.904, 120.947), time * 0.35));

    float noise3 = snoise(vec3(curentPos.xy * 20.0 + vec2(18.4924, 72.9744), time * 0.5));
    float noise4 = snoise(vec3(curentPos.xy * 20.0 + vec2(50.904, 120.947), time * 0.5));

    vec2 disp = vec2(noise1, noise2) * 0.03;
    disp += vec2(noise3, noise4) * 0.005;

    disp.x += sin((refPos.x * 20.0) + (time * 4.0)) * 0.02 * clamp(dist, 0.0, 1.0);
    disp.y += cos((refPos.y * 20.0) + (time * 3.0)) * 0.02 * clamp(dist, 0.0, 1.0);
    disp *= uSpreadScale;

    pos -= (uRingPos - (curentPos + disp)) * pow(t2, 0.75) * uRingDisplacement;

    float scaleDiff = t - scale;
    scaleDiff *= 0.2;
    scale += scaleDiff;

    vec2 finalPos = curentPos + disp + (pos * 0.25);

    velocity *= 0.5;
    velocity += scale * 0.25;

    gl_FragColor = vec4(finalPos, scale, velocity);
  }
`

const renderVertexShader = `
  precision highp float;

  attribute vec4 seeds;

  uniform sampler2D uPosition;
  uniform float uParticleScale;
  uniform float uPixelRatio;

  varying vec4 vSeeds;
  varying float vVelocity;
  varying vec2 vLocalPos;
  varying vec2 vScreenPos;
  varying float vScale;

  void main() {
    vec4 pos = texture2D(uPosition, uv);
    if (pos.x > 50.0) {
      vSeeds = seeds;
      vVelocity = 0.0;
      vScale = 0.0;
      vLocalPos = vec2(99.0);
      vScreenPos = vec2(2.0);
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }

    vSeeds = seeds;
    vVelocity = pos.w;
    vScale = pos.z;
    vLocalPos = pos.xy;

    vec4 viewSpace = modelViewMatrix * vec4(vec3(pos.xy, 0.0), 1.0);
    gl_Position = projectionMatrix * viewSpace;
    vScreenPos = gl_Position.xy / max(gl_Position.w, 0.0001);

    gl_PointSize = ((vScale * 7.0) * (uPixelRatio * 0.5) * uParticleScale);
  }
`

const renderFragmentShader = `
  precision highp float;

  varying vec4 vSeeds;
  varying vec2 vScreenPos;
  varying vec2 vLocalPos;
  varying float vScale;
  varying float vVelocity;

  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  uniform vec3 uColor4;
  uniform vec3 uColor5;
  uniform vec2 uRingPos;
  uniform vec2 uRez;
  uniform float uAlpha;
  uniform float uTime;
  uniform int uColorScheme;

  ${SIMPLEX_GLSL}

  vec3 samplePalette(float t) {
    float p = clamp(t, 0.0, 1.0) * 4.0;
    vec3 c01 = mix(uColor1, uColor2, clamp(p, 0.0, 1.0));
    vec3 c12 = mix(uColor2, uColor3, clamp(p - 1.0, 0.0, 1.0));
    vec3 c23 = mix(uColor3, uColor4, clamp(p - 2.0, 0.0, 1.0));
    vec3 c34 = mix(uColor4, uColor5, clamp(p - 3.0, 0.0, 1.0));
    vec3 col = mix(c01, c12, step(1.0, p));
    col = mix(col, c23, step(2.0, p));
    col = mix(col, c34, step(3.0, p));
    return col;
  }

  float sdRoundBox(in vec2 p, in vec2 b, in vec4 r) {
    r.xy = (p.x > 0.0) ? r.xy : r.zw;
    r.x = (p.y > 0.0) ? r.x : r.y;
    vec2 q = abs(p) - b + r.x;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
  }

  vec2 rotate(vec2 v, float a) {
    float s = sin(a);
    float c = cos(a);
    mat2 m = mat2(c, s, -s, c);
    return m * v;
  }

  void main() {
    if (vScale <= 0.1) discard;

    float noiseAngle = snoise(vec3(vLocalPos * 10.0 + vec2(18.4924, 72.9744), uTime * 0.85));
    float noiseColor = snoise(vec3(vLocalPos * 2.25 + vec2(74.664, 91.556), uTime * 0.72));

    float angle = atan(vLocalPos.y - uRingPos.y, vLocalPos.x - uRingPos.x);

    vec2 uv = gl_PointCoord.xy - vec2(0.5);
    uv.y *= -1.0;
    uv = rotate(uv, -angle + (noiseAngle * 0.5));

    float spatialBias = vScreenPos.x * 0.16 - vScreenPos.y * 0.08;
    float signedWave = clamp(noiseColor * 0.92 + spatialBias, -1.0, 1.0);
    float m = smoothstep(0.22, 0.82, abs(signedWave));
    float mag = m * mix(0.65, 1.0, m);
    float progress = 0.5 + sign(signedWave) * 0.5 * mag;
    vec3 color = samplePalette(progress);

    float rounded = sdRoundBox(uv, vec2(0.5, 0.2), vec4(0.25));
    rounded = smoothstep(0.1, 0.0, rounded);

    float a = uAlpha * rounded * smoothstep(0.1, 0.2, vScale);
    if (a < 0.01) discard;

    color = clamp(color, 0.0, 1.0);
    color = mix(
      color,
      color * clamp(vVelocity * 0.75 + 0.55, 0.0, 1.0),
      0.3 * float(uColorScheme)
    );

    gl_FragColor = vec4(color, clamp(a, 0.0, 1.0));
  }
`

class ValueNoise1D {
  private readonly maxVertices = 256
  private readonly mask = 255
  private readonly r: number[] = []

  constructor() {
    for (let i = 0; i < this.maxVertices; i++) {
      this.r.push(Math.random())
    }
  }

  getVal(x: number): number {
    const floorX = Math.floor(x)
    const frac = x - floorX
    const smooth = frac * frac * (3 - 2 * frac)
    const a = ((floorX % this.mask) + this.mask) % this.mask
    const b = (a + 1) % this.mask
    return this.r[a] * (1 - smooth) + this.r[b] * smooth
  }
}

const remap = (value: number, inMin: number, inMax: number, outMin: number, outMax: number) =>
  ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin

const clampDt = (dt: number) => (!Number.isFinite(dt) || dt <= 0 ? 0 : Math.min(dt, 0.1))

/**
 * Bridson Poisson-disk sampling over [500, 500] centered into [-1, 1] normalized coordinates,
 * matching the Antigravity particle field density and spacing.
 */
function sampleAntigravityPoints(density: number, compact: boolean): number[] {
  const effectiveDensity = compact ? Math.min(density, 110) : density
  const minDistance = remap(effectiveDensity, 0, 300, 10, 2)
  const maxDistance = remap(effectiveDensity, 0, 300, 11, 3)
  const tries = compact ? 12 : 20

  const size = 500
  const minDistSq = minDistance * minDistance
  const cellSize = minDistance / Math.SQRT2
  const gridDim = Math.max(1, Math.ceil(size / cellSize))
  const grid = new Int32Array(gridDim * gridDim).fill(-1)

  const xs: number[] = []
  const ys: number[] = []
  const active: number[] = []

  const addPoint = (x: number, y: number) => {
    const gx = Math.floor(x / cellSize)
    const gy = Math.floor(y / cellSize)
    if (gx < 0 || gx >= gridDim || gy < 0 || gy >= gridDim) return false
    const idx = xs.length
    xs.push(x)
    ys.push(y)
    active.push(idx)
    grid[gy * gridDim + gx] = idx
    return true
  }

  addPoint(Math.random() * size, Math.random() * size)

  while (active.length > 0 && xs.length < TEXEL_COUNT) {
    const activeIdx = Math.floor(Math.random() * active.length)
    const pIdx = active[activeIdx]
    const px = xs[pIdx]
    const py = ys[pIdx]
    let found = false

    for (let attempt = 0; attempt < tries; attempt++) {
      const angle = Math.random() * Math.PI * 2
      const radius = minDistance + Math.random() * (maxDistance - minDistance)
      const nx = px + Math.cos(angle) * radius
      const ny = py + Math.sin(angle) * radius
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue

      const gx = Math.floor(nx / cellSize)
      const gy = Math.floor(ny / cellSize)
      let ok = true

      const x0 = Math.max(0, gx - 2)
      const x1 = Math.min(gridDim - 1, gx + 2)
      const y0 = Math.max(0, gy - 2)
      const y1 = Math.min(gridDim - 1, gy + 2)

      for (let cy = y0; cy <= y1 && ok; cy++) {
        const rowOffset = cy * gridDim
        for (let cx = x0; cx <= x1; cx++) {
          const neighbor = grid[rowOffset + cx]
          if (neighbor !== -1) {
            const dx = nx - xs[neighbor]
            const dy = ny - ys[neighbor]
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

  const points: number[] = []
  for (let i = 0; i < xs.length; i++) {
    points.push(xs[i] - 250, ys[i] - 250)
  }
  return points
}

type Palette = {
  colorScheme: number
  color1: Rgb
  color2: Rgb
  color3: Rgb
  color4: Rgb
  color5: Rgb
}

const PALETTE_LIGHT: Palette = {
  colorScheme: 1,
  color1: [0.098, 0.404, 0.824],
  color2: [0.831, 0.122, 0.208],
  color3: [0.969, 0.306, 0.094],
  color4: [0.62, 0.392, 0],
  color5: [0.031, 0.498, 0.302],
}

const PALETTE_DARK: Palette = {
  colorScheme: 0,
  color1: [0.361, 0.643, 1],
  color2: [1, 0.361, 0.435],
  color3: [1, 0.361, 0.157],
  color4: [1, 0.745, 0.18],
  color5: [0.176, 0.831, 0.529],
}

/**
 * Hero backdrop for the public landing page: Three.js GPGPU ping-pong particle halo modeled on
 * the Antigravity hero field (Poisson-disk capsule particles oriented radially around a damped
 * cursor-following ring) and styled primarily with Ji's vibrant orange (--primary) accented by
 * brief, dual-theme flowing highlights from info, negative, warning, and positive tokens.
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

    THREE.ColorManagement.enabled = false

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
        stencil: false,
        precision: 'highp',
      })
    } catch {
      return
    }

    renderer.setClearColor(0x000000, 0)

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    const narrowQuery = matchMedia('(max-width: 767px)')
    const noise1D = new ValueNoise1D()

    const scene = new THREE.Scene()
    const simScene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 1000)
    camera.position.z = 3.1
    const simCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const rtOptions: THREE.RenderTargetOptions = {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
    }
    let rt1 = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOptions)
    let rt2 = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOptions)

    const buildPosTexture = (compact: boolean) => {
      const sampled = sampleAntigravityPoints(DEFAULT_DENSITY, compact)
      const count = sampled.length / 2
      const posData = new Float32Array(TEXEL_COUNT * 4)
      for (let i = 0; i < TEXEL_COUNT; i++) {
        const offset = i * 4
        if (i < count) {
          posData[offset] = sampled[i * 2] / 250
          posData[offset + 1] = sampled[i * 2 + 1] / 250
        } else {
          posData[offset] = 99
          posData[offset + 1] = 99
        }
        posData[offset + 2] = 0
        posData[offset + 3] = 0
      }
      const texture = new THREE.DataTexture(
        posData,
        SIM_SIZE,
        SIM_SIZE,
        THREE.RGBAFormat,
        THREE.FloatType,
      )
      texture.minFilter = THREE.NearestFilter
      texture.magFilter = THREE.NearestFilter
      texture.wrapS = THREE.ClampToEdgeWrapping
      texture.wrapT = THREE.ClampToEdgeWrapping
      texture.needsUpdate = true
      return texture
    }

    let currentCompact = motionQuery.matches || narrowQuery.matches
    let posTex = buildPosTexture(currentCompact)

    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(TEXEL_COUNT * 3)
    const uvs = new Float32Array(TEXEL_COUNT * 2)
    const seeds = new Float32Array(TEXEL_COUNT * 4)

    for (let i = 0; i < TEXEL_COUNT; i++) {
      positions[i * 3] = 0
      positions[i * 3 + 1] = 0
      positions[i * 3 + 2] = 0

      uvs[i * 2] = ((i % SIM_SIZE) + 0.5) / SIM_SIZE
      uvs[i * 2 + 1] = (Math.floor(i / SIM_SIZE) + 0.5) / SIM_SIZE

      seeds[i * 4] = Math.random()
      seeds[i * 4 + 1] = Math.random()
      seeds[i * 4 + 2] = Math.random()
      seeds[i * 4 + 3] = Math.random()
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    geometry.setAttribute('seeds', new THREE.BufferAttribute(seeds, 4))

    const simUniforms = {
      uPosition: { value: posTex as THREE.Texture },
      uPosRefs: { value: posTex as THREE.Texture },
      uRingPos: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uDeltaTime: { value: 0.016 },
      uRingRadius: { value: 0.2 },
      uRingWidth: { value: DEFAULT_RING_WIDTH },
      uRingWidth2: { value: DEFAULT_RING_WIDTH2 },
      uRingDisplacement: { value: DEFAULT_RING_DISPLACEMENT },
      uSpreadScale: { value: 1 },
    }

    const simMaterial = new THREE.ShaderMaterial({
      uniforms: simUniforms,
      vertexShader: simVertexShader,
      fragmentShader: simFragmentShader,
      depthTest: false,
      depthWrite: false,
    })

    const simQuadGeo = new THREE.PlaneGeometry(2, 2)
    const simQuad = new THREE.Mesh(simQuadGeo, simMaterial)
    simScene.add(simQuad)

    const color1Vec = new THREE.Vector3(...PALETTE_LIGHT.color1)
    const color2Vec = new THREE.Vector3(...PALETTE_LIGHT.color2)
    const color3Vec = new THREE.Vector3(...PALETTE_LIGHT.color3)
    const color4Vec = new THREE.Vector3(...PALETTE_LIGHT.color4)
    const color5Vec = new THREE.Vector3(...PALETTE_LIGHT.color5)
    const rezVec = new THREE.Vector2(1, 1)
    const ringPos = new THREE.Vector2(0, 0)
    const cursorPos = new THREE.Vector2(0, 0)

    const renderUniforms = {
      uPosition: { value: posTex as THREE.Texture },
      uTime: { value: 0 },
      uParticleScale: { value: DEFAULT_PARTICLES_SCALE },
      uPixelRatio: { value: 1 },
      uColorScheme: { value: 1 },
      uColor1: { value: color1Vec },
      uColor2: { value: color2Vec },
      uColor3: { value: color3Vec },
      uColor4: { value: color4Vec },
      uColor5: { value: color5Vec },
      uRingPos: { value: ringPos },
      uRez: { value: rezVec },
      uAlpha: { value: 1 },
    }

    const renderMaterial = new THREE.ShaderMaterial({
      uniforms: renderUniforms,
      vertexShader: renderVertexShader,
      fragmentShader: renderFragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })

    const pointsMesh = new THREE.Points(geometry, renderMaterial)
    pointsMesh.scale.set(5, 5, 5)
    pointsMesh.frustumCulled = false
    scene.add(pointsMesh)

    const raycastGeo = new THREE.PlaneGeometry(12.5, 12.5)
    const raycastMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    const raycastPlane = new THREE.Mesh(raycastGeo, raycastMat)
    const raycaster = new THREE.Raycaster()
    const mouseNdc = new THREE.Vector2(0, 0)
    const intersectionPoint = new THREE.Vector3(0, 0, 0)
    let isIntersecting = false
    let hasPointerMoved = false
    let pointerClientX = 0
    let pointerClientY = 0
    let skipRaycastFrame = false
    let activeTouchId: number | null = null
    let isTouchActive = false
    let touchLinger = 0

    const findTouch = (touches: TouchList, id: number | null): Touch | undefined => {
      if (id !== null) {
        for (let i = 0; i < touches.length; i++) {
          if (touches[i].identifier === id) return touches[i]
        }
      }
      return touches[0]
    }

    const anchors = [...DEFAULT_ANCHOR_X]
    let frame = 0
    let visible = true
    let previousTs = 0
    let simTime = 0
    let currentBoost = 0
    let anchorBias = 0
    let everRendered = false
    let pixelRatio = 1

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

    const syncViewportSize = () => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return false
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.round(rect.width * pixelRatio))
      const height = Math.max(1, Math.round(rect.height * pixelRatio))
      if (
        renderer.domElement.width !== width ||
        renderer.domElement.height !== height ||
        renderer.getPixelRatio() !== pixelRatio
      ) {
        renderer.setPixelRatio(pixelRatio)
        renderer.setSize(rect.width, rect.height, false)
        camera.aspect = rect.width / rect.height
        camera.updateProjectionMatrix()
      }
      rezVec.set(width, height)
      return true
    }

    const stepSimulation = (dt: number, timeVal: number) => {
      const effectiveWidth = Math.max(960, renderer.domElement.width / Math.max(1, pixelRatio))
      const particleScale = (effectiveWidth / 2000) * DEFAULT_PARTICLES_SCALE
      const isNarrow = narrowQuery.matches
      const ringScale = isNarrow ? Math.max(0.52, Math.min(0.76, camera.aspect * 0.95)) : 1
      const widthScale = isNarrow ? Math.max(0.62, ringScale) : 1
      const dispScale = isNarrow ? 0.62 : 1
      const spreadScale = isNarrow ? 0.65 : 1

      const activeIdx = activeMetricRef.current
      const metricActive = activeIdx >= 0 && activeIdx <= 2
      const targetAnchorBias = metricActive ? 1 : 0
      anchorBias += (targetAnchorBias - anchorBias) * (1 - Math.exp(-5 * dt))

      const n = (noise1D.getVal(timeVal * 0.66 + 94.234) - 0.5) * 2
      const r = (noise1D.getVal(timeVal * 0.75 + 21.028) - 0.5) * 2

      if (isIntersecting) {
        const touchTracking = isTouchActive || touchLinger > 0
        const targetScale = touchTracking ? 0.19 : 0.175
        const noiseScale = touchTracking ? (isNarrow ? 0.025 : 0.04) : 0.1
        const followBase = touchTracking ? 0.085 : 0.02
        cursorPos.set(
          intersectionPoint.x * targetScale + n * noiseScale,
          intersectionPoint.y * targetScale + r * noiseScale,
        )
        const lerpRate = 1 - Math.pow(1 - followBase, Math.max(0.25, dt * 60))
        ringPos.set(
          ringPos.x + (cursorPos.x - ringPos.x) * lerpRate,
          ringPos.y + (cursorPos.y - ringPos.y) * lerpRate,
        )
      } else {
        const anchorLocalX = metricActive ? anchors[activeIdx] * 0.22 * camera.aspect : 0
        const idleDriftX = isNarrow ? 0.085 : 0.2
        const idleDriftY = isNarrow ? 0.065 : 0.1
        cursorPos.set(
          n * idleDriftX * (1 - anchorBias * 0.55) + anchorLocalX * anchorBias,
          r * idleDriftY - anchorBias * 0.05,
        )
        const lerpRate = 1 - Math.pow(1 - 0.01, Math.max(0.25, dt * 60))
        ringPos.set(
          ringPos.x + (cursorPos.x - ringPos.x) * lerpRate,
          ringPos.y + (cursorPos.y - ringPos.y) * lerpRate,
        )
      }

      simUniforms.uPosition.value = everRendered ? rt1.texture : posTex
      simUniforms.uPosRefs.value = posTex
      simUniforms.uTime.value = timeVal
      simUniforms.uDeltaTime.value = dt
      simUniforms.uRingRadius.value =
        (0.175 + Math.sin(timeVal) * 0.03 + Math.cos(timeVal * 3) * 0.02 + anchorBias * 0.025) *
        ringScale
      simUniforms.uRingPos.value.copy(ringPos)
      simUniforms.uRingWidth.value = (DEFAULT_RING_WIDTH + anchorBias * 0.004) * widthScale
      simUniforms.uRingWidth2.value = (DEFAULT_RING_WIDTH2 + anchorBias * 0.012) * widthScale
      simUniforms.uRingDisplacement.value =
        (DEFAULT_RING_DISPLACEMENT + currentBoost * 0.1) * dispScale
      simUniforms.uSpreadScale.value = spreadScale

      renderer.setRenderTarget(rt2)
      renderer.render(simScene, simCamera)
      renderer.setRenderTarget(null)

      renderUniforms.uPosition.value = rt2.texture
      renderUniforms.uTime.value = timeVal
      renderUniforms.uParticleScale.value = particleScale
      renderUniforms.uPixelRatio.value = pixelRatio

      const tmp = rt1
      rt1 = rt2
      rt2 = tmp
      everRendered = true
    }

    const updateRaycast = () => {
      if (!isTouchActive) {
        skipRaycastFrame = !skipRaycastFrame
        if (skipRaycastFrame) return
      }
      if (!hasPointerMoved) return

      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) {
        isIntersecting = false
        return
      }
      mouseNdc.x = ((pointerClientX - rect.left) / rect.width) * 2 - 1
      mouseNdc.y = -(((pointerClientY - rect.top) / rect.height) * 2 - 1)
      if (mouseNdc.x < -1 || mouseNdc.x > 1 || mouseNdc.y < -1 || mouseNdc.y > 1) {
        isIntersecting = false
        return
      }

      raycaster.setFromCamera(mouseNdc, camera)
      const hits = raycaster.intersectObject(raycastPlane)
      if (hits.length > 0) {
        intersectionPoint.copy(hits[0].point)
        isIntersecting = true
      } else {
        isIntersecting = false
      }
    }

    const warmUpStaticRing = () => {
      everRendered = false
      ringPos.set(0, 0)
      anchorBias = activeMetricRef.current >= 0 ? 1 : 0
      for (let i = 0; i < 16; i++) {
        stepSimulation(0.016, 1.8 + i * 0.016)
      }
    }

    const draw = (timestamp: number) => {
      frame = 0
      if (document.hidden) return
      const glCtx = renderer.getContext()
      if (glCtx.isContextLost()) return
      if (!syncViewportSize()) return

      const compact = motionQuery.matches || narrowQuery.matches
      if (compact !== currentCompact) {
        currentCompact = compact
        posTex.dispose()
        posTex = buildPosTexture(compact)
        everRendered = false
      }

      const dt = previousTs ? clampDt((timestamp - previousTs) / 1000) : 0.016
      previousTs = timestamp

      if (!motionQuery.matches) {
        const boostLerp = 1 - Math.exp(-5 * dt)
        currentBoost += (boostTargetRef.current - currentBoost) * boostLerp
        simTime += dt * (1 + currentBoost * 0.35)
        if (!isTouchActive && touchLinger > 0) {
          touchLinger = Math.max(0, touchLinger - dt)
          if (touchLinger === 0) {
            hasPointerMoved = false
            isIntersecting = false
          }
        }
        updateRaycast()
        stepSimulation(dt, simTime)
      } else {
        currentBoost = 0
        isIntersecting = false
        activeTouchId = null
        isTouchActive = false
        touchLinger = 0
        if (!everRendered) {
          warmUpStaticRing()
        }
      }

      renderer.render(scene, camera)
      canvas.classList.add(styles.canvasReady)
      backdropRef.current?.classList.add(styles.backdropReady)

      if (!motionQuery.matches && visible) {
        frame = requestAnimationFrame(draw)
      }
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      previousTs = 0
      if (document.hidden) {
        activeTouchId = null
        isTouchActive = false
        touchLinger = 0
      }
      if (visible && !document.hidden) {
        frame = requestAnimationFrame(draw)
      }
    }

    const syncTheme = () => {
      const root = document.documentElement
      const isDark = root.dataset.theme === 'dark'
      const fallback = isDark ? PALETTE_DARK : PALETTE_LIGHT
      const c1 = readCssTokenRgb(root, '--info', fallback.color1)
      const c2 = readCssTokenRgb(root, '--negative', fallback.color2)
      const c3 = readCssTokenRgb(root, '--primary', fallback.color3)
      const c4 = readCssTokenRgb(root, '--warning', fallback.color4)
      const c5 = readCssTokenRgb(root, '--positive', fallback.color5)

      color1Vec.set(c1[0], c1[1], c1[2])
      color2Vec.set(c2[0], c2[1], c2[2])
      color3Vec.set(c3[0], c3[1], c3[2])
      color4Vec.set(c4[0], c4[1], c4[2])
      color5Vec.set(c5[0], c5[1], c5[2])
      renderUniforms.uColorScheme.value = fallback.colorScheme

      cancelAnimationFrame(frame)
      previousTs = 0
      draw(performance.now())
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      touchLinger = 0
      pointerClientX = event.clientX
      pointerClientY = event.clientY
      hasPointerMoved = true
    }

    const onPointerLeave = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      hasPointerMoved = false
      isIntersecting = false
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      touchLinger = 0
      pointerClientX = event.clientX
      pointerClientY = event.clientY
      hasPointerMoved = true
      skipRaycastFrame = false
      updateRaycast()
    }

    const onTouchStart = (event: TouchEvent) => {
      if (motionQuery.matches) return
      const touch = findTouch(event.touches, activeTouchId) ?? event.changedTouches[0]
      if (!touch) return
      activeTouchId = touch.identifier
      isTouchActive = true
      touchLinger = 0.28
      pointerClientX = touch.clientX
      pointerClientY = touch.clientY
      hasPointerMoved = true
      skipRaycastFrame = false
      updateRaycast()
    }

    const onTouchMove = (event: TouchEvent) => {
      if (motionQuery.matches) return
      const touch = findTouch(event.touches, activeTouchId)
      if (!touch) return
      activeTouchId = touch.identifier
      isTouchActive = true
      touchLinger = 0.28
      pointerClientX = touch.clientX
      pointerClientY = touch.clientY
      hasPointerMoved = true
    }

    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length > 0) {
        const nextTouch = findTouch(event.touches, activeTouchId)
        if (nextTouch) {
          activeTouchId = nextTouch.identifier
          pointerClientX = nextTouch.clientX
          pointerClientY = nextTouch.clientY
        }
        return
      }
      activeTouchId = null
      isTouchActive = false
      if (event.type === 'touchcancel') {
        touchLinger = 0
        hasPointerMoved = false
        isIntersecting = false
      }
    }

    const onResize = () => {
      syncAnchors()
      schedule()
    }

    const onMotionChange = () => {
      everRendered = false
      activeTouchId = null
      isTouchActive = false
      touchLinger = 0
      schedule()
    }

    const onContextLost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(frame)
      frame = 0
      previousTs = 0
    }

    const onContextRestored = () => {
      everRendered = false
      syncTheme()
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
    stage.addEventListener('touchstart', onTouchStart, { passive: true })
    stage.addEventListener('touchmove', onTouchMove, { passive: true })
    stage.addEventListener('touchend', onTouchEnd, { passive: true })
    stage.addEventListener('touchcancel', onTouchEnd, { passive: true })
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', schedule)
    motionQuery.addEventListener('change', onMotionChange)
    narrowQuery.addEventListener('change', onMotionChange)

    redrawRef.current = () => {
      syncAnchors()
      if (motionQuery.matches) {
        warmUpStaticRing()
        draw(performance.now())
      }
    }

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
      stage.removeEventListener('touchstart', onTouchStart)
      stage.removeEventListener('touchmove', onTouchMove)
      stage.removeEventListener('touchend', onTouchEnd)
      stage.removeEventListener('touchcancel', onTouchEnd)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', schedule)
      motionQuery.removeEventListener('change', onMotionChange)
      narrowQuery.removeEventListener('change', onMotionChange)
      geometry.dispose()
      simQuadGeo.dispose()
      raycastGeo.dispose()
      simMaterial.dispose()
      renderMaterial.dispose()
      raycastMat.dispose()
      posTex.dispose()
      rt1.dispose()
      rt2.dispose()
      renderer.dispose()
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
