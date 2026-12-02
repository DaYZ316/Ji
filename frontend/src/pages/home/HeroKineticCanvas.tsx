import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroKineticCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

const vertexShader = `
  precision highp float;

  attribute vec4 a_strand; // (u, side, offsetNorm, strandIdxNorm)

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec2 u_anchor0;
  uniform vec2 u_anchor1;
  uniform vec2 u_anchor2;
  uniform vec3 u_anchorWeights;

  varying float v_u;
  varying float v_side;
  varying float v_offsetNorm;
  varying float v_z;
  varying float v_energy;
  varying vec2 v_ndc;

  vec3 mod289v3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289v2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permutev3(vec3 x) { return mod289v3(((x * 34.0) + 1.0) * x); }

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
    i = mod289v2(i);
    vec3 p = permutev3(
      permutev3(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0)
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

  vec2 evalStrandPos(
    float u,
    float offsetNorm,
    float idxNorm,
    float aspect,
    out float outZ,
    out float outEnergy
  ) {
    float x = mix(-1.18, 1.18, u);
    float t = u_time * (0.42 + u_boost * 0.24);

    // Organic non-periodic spine drifting bottom-left -> top-right while skirting hero headline
    float n1 = snoise(vec2(u * 1.45 - t * 0.36, 1.3 + t * 0.08));
    float n2 = snoise(vec2(u * 2.60 - t * 0.52, 4.7 - t * 0.11));
    float slope = mix(-0.26, 0.24, smoothstep(0.0, 1.0, u));
    float arch = -exp(-pow((u - 0.44) * 2.3, 2.0)) * 0.14;
    float spineY = slope + arch + n1 * 0.13 + n2 * 0.045 - u_scroll * 0.14;

    // Smooth KPI metric morphology transitions
    float exWave = sin(u * 9.42 - u_time * 1.9 + idxNorm * 0.8) * 0.075;
    float mesoRamp = smoothstep(0.12, 0.72, u) * 0.13 - smoothstep(0.72, 0.95, u) * 0.16;
    float tdeeTarget = -0.22 + sin(u * 7.5 - u_time * 1.4) * 0.03 * (1.0 - u * 0.7);
    float tdeeDelta = (tdeeTarget - spineY) * 0.46;

    spineY +=
      exWave * u_anchorWeights.x +
      mesoRamp * u_anchorWeights.y +
      tdeeDelta * u_anchorWeights.z;

    // Gentle attraction toward active KPI anchor
    vec2 activeAnchor =
      u_anchor0 * u_anchorWeights.x +
      u_anchor1 * u_anchorWeights.y +
      u_anchor2 * u_anchorWeights.z;
    float activeSum = min(1.0, u_anchorWeights.x + u_anchorWeights.y + u_anchorWeights.z);
    if (activeSum > 0.01) {
      float dxA = (x - activeAnchor.x) * aspect;
      float dyA = spineY - activeAnchor.y;
      float pull = exp(-(dxA * dxA + dyA * dyA) * 3.4) * activeSum;
      spineY = mix(spineY, activeAnchor.y, pull * 0.34);
    }

    // 3D silk twist along the strand bundle
    float twist = u * 3.8 - u_time * 0.34 + snoise(vec2(u * 1.2 - t * 0.2, 8.1)) * 0.9;
    float spread = mix(0.065, 0.145, 0.5 + 0.5 * sin(u * 2.4 - u_time * 0.28));
    float localOffsetY = offsetNorm * spread * cos(twist);
    float localZ = offsetNorm * spread * 1.25 * sin(twist);

    localOffsetY += snoise(vec2(u * 2.2 - t * 0.45, idxNorm * 3.5)) * 0.018 * abs(offsetNorm);
    float y = spineY + localOffsetY;

    // Pointer touch bend + subtle downstream ripple
    float pInfl = 0.0;
    if (u_pointerActive > 0.01) {
      vec2 pDiff = vec2((x - u_pointer.x) * aspect, y - u_pointer.y);
      float pDist2 = dot(pDiff, pDiff);
      pInfl = u_pointerActive * exp(-pDist2 * 7.5);
      vec2 pDir = pDiff / max(0.02, sqrt(pDist2));
      x += (pDir.x / aspect) * pInfl * (0.045 + 0.055 * u_pointerVel);
      y += pDir.y * pInfl * (0.055 + 0.065 * u_pointerVel);
      float uPtr = clamp((u_pointer.x + 1.18) / 2.36, 0.0, 1.0);
      float downstream = smoothstep(0.0, 0.22, u - uPtr) * exp(-abs(u - uPtr) * 4.5);
      y += u_pointerActive * u_pointerVel * downstream * sin(u * 14.0 - u_time * 6.0) * 0.025;
      localZ -= pInfl * 0.09;
    }

    // Two-slot click/tap ripple
    float ripEnergy = 0.0;
    for (int j = 0; j < 2; j++) {
      vec3 rip = j == 0 ? u_ripple0 : u_ripple1;
      if (rip.z >= 0.0 && rip.z <= 2.4) {
        vec2 rDiff = vec2((x - rip.x) * aspect, y - rip.y);
        float rd = length(rDiff);
        float radius = rip.z * 0.92;
        float band = exp(-pow((rd - radius) / 0.11, 2.0)) * (1.0 - smoothstep(0.3, 2.35, rip.z));
        y += (rDiff.y / max(0.01, rd)) * band * 0.065;
        localZ -= band * 0.12;
        ripEnergy += band;
      }
    }

    outZ = localZ;
    outEnergy = clamp(pInfl * (0.65 + 0.45 * u_pointerVel) + ripEnergy * 1.15 + activeSum * 0.55, 0.0, 1.0);

    float persp = 1.0 / (1.0 + localZ * 0.42);
    return vec2(x, y) * persp;
  }

  void main() {
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    float u = a_strand.x;
    float side = a_strand.y;
    float offsetNorm = a_strand.z;
    float idxNorm = a_strand.w;

    float z0, e0, z1, e1;
    vec2 p0 = evalStrandPos(u, offsetNorm, idxNorm, aspect, z0, e0);
    vec2 p1 = evalStrandPos(min(1.0, u + 0.012), offsetNorm, idxNorm, aspect, z1, e1);

    vec2 dirAspect = vec2((p1.x - p0.x) * aspect, p1.y - p0.y);
    vec2 tang = dirAspect / max(0.0001, length(dirAspect));
    vec2 normAspect = vec2(-tang.y, tang.x);

    float pxY = 2.0 / max(1.0, u_resolution.y);
    float coreWeight = exp(-offsetNorm * offsetNorm * 8.0);
    float halfWidthPx = mix(1.45, 2.45, coreWeight) + e0 * 0.8 + u_boost * 0.35;
    float taper = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.94, 1.0, u));
    float halfWidth = halfWidthPx * pxY * taper;

    vec2 offsetNdc = vec2(normAspect.x / aspect, normAspect.y) * (side * halfWidth);
    vec2 finalNdc = p0 + offsetNdc;

    v_u = u;
    v_side = side;
    v_offsetNorm = offsetNorm;
    v_z = z0;
    v_energy = e0;
    v_ndc = finalNdc;

    gl_Position = vec4(finalNdc, 0.0, 1.0);
  }
`

const fragmentShader = `
  precision highp float;

  uniform float u_time;
  uniform float u_boost;
  uniform float u_light;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;
  uniform vec3 u_primaryHover;

  varying float v_u;
  varying float v_side;
  varying float v_offsetNorm;
  varying float v_z;
  varying float v_energy;
  varying vec2 v_ndc;

  void main() {
    float aa = 1.0 - smoothstep(0.22, 1.0, abs(v_side));
    float depthFactor = clamp(0.55 - v_z * 2.2, 0.25, 1.0);
    float coreMask = exp(-v_offsetNorm * v_offsetNorm * 10.0);

    // Single vibrant-orange kinetic pulse gliding along the core strand
    float pulseSpeed = 0.22 + u_boost * 0.32;
    float pulsePhase = fract(v_u * 0.85 - u_time * pulseSpeed);
    float pulseTail = 0.24 + u_boost * 0.14;
    float pulse = smoothstep(0.0, 0.06, pulsePhase) * (1.0 - smoothstep(0.06, pulseTail, pulsePhase));

    float orangeMix = clamp(pulse * coreMask * 1.15 + v_energy * 0.85, 0.0, 1.0);

    // Calm softening behind hero headline
    vec2 calmDelta = vec2(v_ndc.x / 0.62, (v_ndc.y - 0.22) / 0.42);
    float calm = 1.0 - 0.58 * exp(-dot(calmDelta, calmDelta));

    vec3 neutralCol = u_light > 0.5
      ? mix(u_muted, u_ink, 0.22)
      : mix(u_muted, u_ink, 0.20);
    vec3 accentCol = mix(u_primary, u_primaryHover, pulse * 0.5 + (1.0 - abs(v_side)) * 0.25);
    vec3 col = mix(neutralCol, accentCol, smoothstep(0.18, 0.78, orangeMix));

    float baseAlpha = u_light > 0.5
      ? mix(0.11, 0.28, depthFactor * (0.45 + 0.55 * coreMask))
      : mix(0.14, 0.36, depthFactor * (0.45 + 0.55 * coreMask));
    float alpha = mix(baseAlpha, 0.88, orangeMix) * aa * calm;

    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

const STRAND_COUNT = 9
const STRAND_SEGS = 96

const DEFAULT_ANCHORS: [number, number][] = [
  [-0.42, -0.58],
  [0.0, -0.58],
  [0.42, -0.58],
]

function buildStrandGeometry(): { data: Float32Array; vertexCount: number } {
  const vertsPerStrand = (STRAND_SEGS + 1) * 2
  const degens = (STRAND_COUNT - 1) * 2
  const vertexCount = STRAND_COUNT * vertsPerStrand + degens
  const data = new Float32Array(vertexCount * 4)

  let offset = 0
  const pushVertex = (u: number, side: number, offsetNorm: number, idxNorm: number) => {
    data[offset++] = u
    data[offset++] = side
    data[offset++] = offsetNorm
    data[offset++] = idxNorm
  }

  for (let s = 0; s < STRAND_COUNT; s++) {
    const idxNorm = s / (STRAND_COUNT - 1)
    const offsetNorm = idxNorm * 2 - 1

    if (s > 0) {
      const prevIdxNorm = (s - 1) / (STRAND_COUNT - 1)
      const prevOffsetNorm = prevIdxNorm * 2 - 1
      pushVertex(1, 1, prevOffsetNorm, prevIdxNorm)
      pushVertex(0, -1, offsetNorm, idxNorm)
    }

    for (let i = 0; i <= STRAND_SEGS; i++) {
      const u = i / STRAND_SEGS
      pushVertex(u, -1, offsetNorm, idxNorm)
      pushVertex(u, 1, offsetNorm, idxNorm)
    }
  }

  return { data, vertexCount }
}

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

    const buffer = gl.createBuffer()
    if (!buffer) {
      release()
      return
    }

    const geometry = buildStrandGeometry()
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, geometry.data, gl.STATIC_DRAW)

    const aStrand = gl.getAttribLocation(program, 'a_strand')
    if (aStrand >= 0) {
      gl.enableVertexAttribArray(aStrand)
      gl.vertexAttribPointer(aStrand, 4, gl.FLOAT, false, 0, 0)
    }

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
    const uAnchor0 = gl.getUniformLocation(program, 'u_anchor0')
    const uAnchor1 = gl.getUniformLocation(program, 'u_anchor1')
    const uAnchor2 = gl.getUniformLocation(program, 'u_anchor2')
    const uAnchorWeights = gl.getUniformLocation(program, 'u_anchorWeights')
    const uLight = gl.getUniformLocation(program, 'u_light')
    const uMuted = gl.getUniformLocation(program, 'u_muted')
    const uInk = gl.getUniformLocation(program, 'u_ink')
    const uPrimary = gl.getUniformLocation(program, 'u_primary')
    const uPrimaryHover = gl.getUniformLocation(program, 'u_primaryHover')

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = true
    let contextLost = false
    let previousTs = 0
    let simTime = 2.2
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
      muted: Rgb
      ink: Rgb
      primary: Rgb
      primaryHover: Rgb
    } = {
      light: 1,
      muted: [0.33, 0.37, 0.42],
      ink: [0.09, 0.09, 0.11],
      primary: [0.95, 0.32, 0.13],
      primaryHover: [1, 0.41, 0.23],
    }

    const draw = (timestamp: number) => {
      frame = 0
      if (!canvas || !gl || contextLost || gl.isContextLost() || document.hidden) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const dpr = computeCanvasDpr(rect.width, rect.height, 1_350_000)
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
        currentBoost += (boostTargetRef.current - currentBoost) * (1 - Math.exp(-dt * 5.2))
        simTime += dt * (1 + currentBoost * 0.65)

        const followRate = 1 - Math.exp(-dt * 10)
        const prevX = pointerX
        const prevY = pointerY
        pointerX += (targetPointerX - pointerX) * followRate
        pointerY += (targetPointerY - pointerY) * followRate
        pointerActive += (targetPointerActive - pointerActive) * (1 - Math.exp(-dt * 6.5))

        const speed = Math.hypot(pointerX - prevX, pointerY - prevY) / Math.max(0.004, dt)
        pointerVel += (Math.min(1, speed * 0.6) - pointerVel) * (1 - Math.exp(-dt * 9))

        for (let i = 0; i < ripples.length; i++) {
          if (ripples[i][2] >= 0) {
            ripples[i][2] += dt * 1.15
            if (ripples[i][2] > 2.45) ripples[i][2] = -1
          }
        }

        const activeIdx = activeMetricRef.current
        const weightLerp = 1 - Math.exp(-dt * 6)
        for (let i = 0; i < 3; i++) {
          const targetWeight = activeIdx === i ? 1 : 0
          anchorWeights[i] += (targetWeight - anchorWeights[i]) * weightLerp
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
      gl.uniform2f(uAnchor0, anchors[0][0], anchors[0][1])
      gl.uniform2f(uAnchor1, anchors[1][0], anchors[1][1])
      gl.uniform2f(uAnchor2, anchors[2][0], anchors[2][1])
      gl.uniform3f(uAnchorWeights, anchorWeights[0], anchorWeights[1], anchorWeights[2])
      gl.uniform1f(uLight, palette.light)
      gl.uniform3f(uMuted, palette.muted[0], palette.muted[1], palette.muted[2])
      gl.uniform3f(uInk, palette.ink[0], palette.ink[1], palette.ink[2])
      gl.uniform3f(uPrimary, palette.primary[0], palette.primary[1], palette.primary[2])
      gl.uniform3f(
        uPrimaryHover,
        palette.primaryHover[0],
        palette.primaryHover[1],
        palette.primaryHover[2],
      )

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, geometry.vertexCount)
      canvas.classList.add(styles.canvasReady)

      if (!motionQuery.matches && visible) {
        frame = requestAnimationFrame(draw)
      }
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      previousTs = 0
      if (!contextLost && visible && !document.hidden) {
        frame = requestAnimationFrame(draw)
      }
    }

    const syncTheme = () => {
      const root = document.documentElement
      const isDark = root.dataset.theme === 'dark'
      palette = {
        light: isDark ? 0 : 1,
        muted: readCssTokenRgb(root, '--muted', isDark ? [0.61, 0.65, 0.71] : [0.33, 0.37, 0.42]),
        ink: readCssTokenRgb(root, '--ink', isDark ? [0.96, 0.97, 0.98] : [0.09, 0.09, 0.11]),
        primary: readCssTokenRgb(root, '--primary', isDark ? [1, 0.36, 0.18] : [0.95, 0.32, 0.13]),
        primaryHover: readCssTokenRgb(
          root,
          '--primary-hover',
          isDark ? [1, 0.49, 0.34] : [1, 0.41, 0.23],
        ),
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

    const onContextLost = (event: Event) => {
      event.preventDefault()
      contextLost = true
      cancelAnimationFrame(frame)
      frame = 0
    }

    const onContextRestored = () => {
      contextLost = false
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

    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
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
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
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
    <div className={styles.backdrop} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
      <div className={styles.vignette} />
    </div>
  )
}
