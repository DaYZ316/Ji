import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroCadenceCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

const SEG_X = 200
const SEG_Y = 72

type RibbonMesh = {
  uvs: Float32Array
  indices: Uint16Array
}

function createRibbonMesh(segX = SEG_X, segY = SEG_Y): RibbonMesh {
  const cols = segX + 1
  const rows = segY + 1
  const uvs = new Float32Array(cols * rows * 2)
  let ptr = 0
  for (let iy = 0; iy < rows; iy++) {
    const v = iy / segY
    for (let ix = 0; ix < cols; ix++) {
      uvs[ptr++] = ix / segX
      uvs[ptr++] = v
    }
  }

  const indices = new Uint16Array(segX * segY * 6)
  let idx = 0
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * cols + ix
      const b = a + 1
      const c = a + cols
      const d = c + 1
      indices[idx++] = a
      indices[idx++] = b
      indices[idx++] = c
      indices[idx++] = b
      indices[idx++] = d
      indices[idx++] = c
    }
  }

  return { uvs, indices }
}

const vertexShader = `
  precision highp float;

  attribute vec2 a_uv;

  uniform float u_aspect;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform float u_layer;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec3 u_anchorX;
  uniform vec3 u_anchorW;

  varying vec2 v_uv;
  varying vec3 v_worldPos;
  varying vec3 v_normal;
  varying vec2 v_screenUv;
  varying float v_crest;
  varying float v_elevation;
  varying float v_ripple;
  varying float v_pointer;
  varying float v_anchor;

  // Compact 2D Simplex noise for smooth large-scale fluid undulation.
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

  float evalRipple(vec2 worldXy, vec3 ripple, float worldHalfX, float layer) {
    if (ripple.z < 0.0 || ripple.z > 2.6) return 0.0;
    vec2 originWorld = vec2(ripple.x * worldHalfX * 0.68, ripple.y * 1.24);
    float dist = length((worldXy - originWorld) * vec2(0.72, 1.0));
    float radius = pow(ripple.z / 2.6, 0.82) * (1.8 + worldHalfX * 0.34);
    float ring = exp(-pow((dist - radius) * 2.6, 2.0));
    float env = smoothstep(0.0, 0.14, ripple.z) * (1.0 - smoothstep(0.65, 2.6, ripple.z));
    float layerAtten = mix(1.0, 0.48, layer);
    return ring * env * layerAtten;
  }

  vec3 evalSurface(
    vec2 uv,
    float layer,
    out float crestOut,
    out float elevOut,
    out float rippleOut,
    out float pointerOut,
    out float anchorOut
  ) {
    // Derive full-bleed horizontal extent directly from viewport aspect so edges never clip inside.
    float worldHalfX = (3.65 / 1.65) * max(u_aspect, 0.85) * 1.48;
    float u = uv.x;
    float v = uv.y;
    float s = (u - 0.5) * 2.0;
    float w = (v - 0.5) * 2.0;

    // Smooth 2.4s breathing beat (2 * PI / 2.4 = 2.6179938).
    float beat = u_time * 2.6179938;
    float breath = 0.5 + 0.5 * sin(beat);
    float travel = u_time * (0.44 + u_boost * 0.46);

    float x = s * worldHalfX;

    // Foreground sweeps gracefully across the full width; distant echo arcs higher on the opposite diagonal.
    float spineMain =
      -0.50 +
      0.52 * smoothstep(-0.35, 0.95, s) +
      0.30 * pow(max(0.0, -s - 0.15), 1.6) -
      0.12 * cos(s * 2.2);
    float spineEcho =
      0.58 -
      0.76 * smoothstep(-0.85, 0.88, s) +
      0.14 * sin(s * 2.4 + 0.8);
    float yCenter = mix(spineMain, spineEcho, layer);

    float halfW = mix(1.42, 0.96, layer);
    float zBase = mix(0.0, -1.15, layer);

    // KPI metric anchor weights & spatial focus along the full-width ribbon.
    float anchorWeight = clamp(u_anchorW.x + u_anchorW.y + u_anchorW.z, 0.0, 1.0);
    float normX = x / max(worldHalfX * 0.68, 0.5);
    float a0 = exp(-pow((normX - u_anchorX.x) * 3.4, 2.0)) * u_anchorW.x;
    float a1 = exp(-pow((normX - u_anchorX.y) * 3.4, 2.0)) * u_anchorW.y;
    float a2 = exp(-pow((normX - u_anchorX.z) * 3.4, 2.0)) * u_anchorW.z;
    float anchorSpot = clamp(a0 + a1 + a2, 0.0, 1.0);

    // Idle fluid sculptural wave: generous 3D elevation (0.34 - 0.52 world units).
    float n1 = snoise(vec2(s * 1.45 - travel * 0.24 + layer * 2.7, v * 1.15 + u_time * 0.12));
    float n2 = snoise(vec2(s * 2.55 + travel * 0.16, v * 1.9 - u_time * 0.09 + layer * 1.9));
    float waveIdle =
      0.34 * sin(s * 2.4 - travel * 0.95 + w * 0.85) +
      0.24 * n1 +
      0.09 * n2 +
      0.08 * breath * cos(w * 1.45 + s * 1.6 - beat * 0.5);

    // Mode 0 (876 dual-frame): alternating start / peak wave phases across the ribbon width.
    float dualPhase = sin(s * 3.8 - travel * 1.2 + w * 2.6);
    float waveExercises =
      0.36 * dualPhase * (0.76 + 0.24 * sin(beat)) + 0.14 * n1;

    // Mode 1 (4-8 wk mesocycle): progressive amplitude ramp left-to-right, tapering into deload.
    float ramp = smoothstep(0.08, 0.74, u);
    float deload = smoothstep(0.78, 0.98, u);
    float ampRamp = mix(0.35, 1.28, ramp) * (1.0 - 0.58 * deload);
    float waveMesocycle =
      (0.35 * sin(s * 3.0 - travel * 1.0 + w * 0.7) + 0.18 * n1) * ampRamp +
      0.16 * ramp * (1.0 - deload);

    // Mode 2 (28-day adaptive TDEE): outer oscillations smoothly damped onto full-width center baseline.
    float centerDamp = exp(-pow(s * 1.45, 2.0));
    float outerEnv = 1.0 - 0.74 * centerDamp;
    float waveTdee =
      (0.34 * sin(s * 4.2 - travel * 0.85 + w * 0.75) + 0.15 * n2) * outerEnv +
      0.14 * centerDamp * (0.65 + 0.35 * breath);

    float dispZ =
      waveIdle * (1.0 - anchorWeight) +
      waveExercises * u_anchorW.x +
      waveMesocycle * u_anchorW.y +
      waveTdee * u_anchorW.z;

    float layerAmp = mix(1.0, 0.68, layer);
    dispZ *= layerAmp;

    // Graceful cross-ribbon twist strictly clamped to [-0.38, 0.38] rad to prevent self-intersection.
    float twistAngle =
      0.28 * sin(u * 3.14159 - travel * 0.32 + layer * 0.85) +
      0.08 * n1 +
      0.05 * u_pointer.x * u_pointerActive;
    twistAngle = clamp(twistAngle, -0.38, 0.38);

    // Pointer damping lift & velocity wake mapped consistently into world space.
    vec2 approxWorld = vec2(x, yCenter + w * halfW * 0.62);
    vec2 pointerWorld = vec2(u_pointer.x * worldHalfX * 0.68, u_pointer.y * 1.24);
    float pDist = length((approxWorld - pointerWorld) * vec2(0.56, 1.0));
    float pointerField = u_pointerActive * exp(-pDist * pDist * 1.25) * mix(1.0, 0.4, layer);
    float pointerLift = pointerField * (0.22 + 0.18 * u_pointerVel) * cos(pDist * 2.6 - u_time * 2.1);

    // 3-slot click physical ripples lifting the 3D surface.
    float r0 = evalRipple(approxWorld, u_ripple0, worldHalfX, layer);
    float r1 = evalRipple(approxWorld, u_ripple1, worldHalfX, layer);
    float r2 = evalRipple(approxWorld, u_ripple2, worldHalfX, layer);
    float rippleTotal = clamp(r0 + r1 + r2, 0.0, 1.25);

    float totalDispZ = dispZ + pointerLift + rippleTotal * 0.32 + anchorSpot * 0.18;
    float localY = w * halfW * cos(twistAngle);
    float localZ = w * halfW * sin(twistAngle) * 0.56;
    float swellY = totalDispZ * 0.34;

    vec3 worldPos = vec3(x, yCenter + localY + swellY, zBase + localZ + totalDispZ);

    // Traveling crest energy concentrated along sculptural wave peaks.
    float ridgeWave = exp(-pow(w - 0.22 * sin(s * 2.2 - travel * 0.72), 2.0) * 3.2);
    float travellingPulse = 0.5 + 0.5 * sin(s * 2.8 - beat * 0.82 + layer * 1.1);
    float ridgeHeight = smoothstep(0.05, 0.44, dispZ + 0.14);

    crestOut = clamp(
      ridgeWave * (0.24 + 0.56 * ridgeHeight + 0.36 * pow(travellingPulse, 2.0)) +
        u_boost * 0.28 * ridgeWave +
        anchorSpot * 0.56,
      0.0,
      1.0
    );
    elevOut = clamp((totalDispZ + 0.42) / 0.88, 0.0, 1.0);
    rippleOut = clamp(rippleTotal, 0.0, 1.0);
    pointerOut = clamp(pointerField, 0.0, 1.0);
    anchorOut = anchorSpot;

    return worldPos;
  }

  void main() {
    v_uv = a_uv;

    float crest = 0.0;
    float elev = 0.0;
    float rippleEnergy = 0.0;
    float pointerGlow = 0.0;
    float anchorEnergy = 0.0;
    vec3 pos = evalSurface(a_uv, u_layer, crest, elev, rippleEnergy, pointerGlow, anchorEnergy);

    float cU = 0.0;
    float eU = 0.0;
    float rU = 0.0;
    float pU = 0.0;
    float aU = 0.0;
    vec3 posU = evalSurface(
      a_uv + vec2(0.004, 0.0),
      u_layer,
      cU,
      eU,
      rU,
      pU,
      aU
    );

    float cV = 0.0;
    float eV = 0.0;
    float rV = 0.0;
    float pV = 0.0;
    float aV = 0.0;
    vec3 posV = evalSurface(
      a_uv + vec2(0.0, 0.008),
      u_layer,
      cV,
      eV,
      rV,
      pV,
      aV
    );

    v_normal = normalize(cross(posU - pos, posV - pos));
    v_worldPos = pos;
    v_crest = crest;
    v_elevation = elev;
    v_ripple = rippleEnergy;
    v_pointer = pointerGlow;
    v_anchor = anchorEnergy;

    // Gentle low-angle camera (~18 deg tilt) with scroll pitch and subtle pointer parallax.
    float pitch = 0.30 + u_scroll * 0.12 - u_pointer.y * 0.025 * u_pointerActive;
    float yaw = u_pointer.x * 0.038 * u_pointerActive;

    float cp = cos(pitch);
    float sp = sin(pitch);
    float cy = cos(yaw);
    float sy = sin(yaw);

    vec3 p = pos - vec3(0.0, 0.04 - u_scroll * 0.1, 0.0);
    vec3 pYaw = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
    vec3 pView = vec3(pYaw.x, pYaw.y * cp - pYaw.z * sp, pYaw.y * sp + pYaw.z * cp);

    float camDist = 3.25;
    float zCam = pView.z - camDist;
    float focal = 1.65;
    vec2 ndc = vec2(
      (pView.x * focal) / (-zCam * max(u_aspect, 0.45)),
      (pView.y * focal) / (-zCam)
    );

    v_screenUv = ndc * 0.5 + 0.5;
    float depthNdc = clamp((-zCam - 1.0) / 6.0, 0.0, 1.0) * 2.0 - 1.0;
    gl_Position = vec4(ndc, depthNdc, 1.0);
  }
`

const fragmentShaderBody = `
  precision highp float;

  uniform float u_time;
  uniform float u_boost;
  uniform float u_layer;
  uniform float u_light;
  uniform vec3 u_raised;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;

  varying vec2 v_uv;
  varying vec3 v_worldPos;
  varying vec3 v_normal;
  varying vec2 v_screenUv;
  varying float v_crest;
  varying float v_elevation;
  varying float v_ripple;
  varying float v_pointer;
  varying float v_anchor;

  float strandPattern(float coord, float halfWidthPx, out float bandLimit) {
    float dist = abs(fract(coord + 0.5) - 0.5);
    #ifdef HAS_DERIVATIVES
      float fw = max(fwidth(coord), 0.0008);
      float distPx = dist / fw;
      bandLimit = 1.0 - smoothstep(0.42, 0.92, fw);
      return (1.0 - smoothstep(halfWidthPx - 0.55, halfWidthPx + 0.65, distPx)) * bandLimit;
    #else
      bandLimit = 1.0;
      return 1.0 - smoothstep(halfWidthPx * 0.028, halfWidthPx * 0.056, dist);
    #endif
  }

  void main() {
    float intro = smoothstep(0.08, 1.25, u_time);

    // Double-sided safe normal and view vector for 3D fold perception.
    vec3 N = normalize(v_normal);
    vec3 camPos = vec3(0.0, 1.0, 3.25);
    vec3 V = normalize(camPos - v_worldPos);
    if (dot(N, V) < 0.0) {
      N = -N;
    }

    vec3 L1 = normalize(vec3(-0.32, 0.84, 0.52));
    float diff = max(dot(N, L1), 0.0);
    float lightShade = clamp(0.32 + diff * 0.68, 0.0, 1.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);

    // 36 contour strands on foreground, 24 on distant echo, with 1:3 major/minor cadence hierarchy.
    float strandCount = mix(36.0, 24.0, u_layer);
    float strandCoord = v_uv.y * strandCount;
    float strandIndex = floor(strandCoord + 0.5);
    float isMajor = step(mod(abs(strandIndex), 4.0), 0.5);
    float halfWidthPx = mix(0.48, 0.90, isMajor);

    float bandLimit = 1.0;
    float strandMask = strandPattern(strandCoord, halfWidthPx, bandLimit);

    // Longitudinal feathering only; horizontal edges extend cleanly past the viewport.
    float edgeV = smoothstep(0.0, 0.14, v_uv.y) * smoothstep(1.0, 0.86, v_uv.y);

    // Gentle readability attenuation (~45%) behind centered hero headline without breaking lines.
    vec2 titleDelta = (v_screenUv - vec2(0.5, 0.66)) * vec2(1.05, 1.75);
    float titleCalm = exp(-dot(titleDelta, titleDelta) * 2.5);
    float titleAtten = 1.0 - titleCalm * 0.45;

    // Concentrated brand-orange energy only along wave peaks, ripples, pointer glow, and CTA boost.
    float heatRaw = clamp(
      v_crest * (0.56 + 0.28 * v_elevation + 0.24 * fresnel) +
        v_ripple * 0.92 +
        v_pointer * 0.48 +
        v_anchor * 0.42 +
        u_boost * (0.28 * v_crest + 0.16 * fresnel),
      0.0,
      1.0
    );
    float heat = smoothstep(0.32, 0.88, heatRaw);

    // Zero opaque white slab: only an ultra-light grazing fold sheen (<= 0.065 light / <= 0.09 dark).
    float sheenAlpha = fresnel * mix(0.065, 0.09, 1.0 - u_light) * edgeV * titleAtten;
    vec3 sheenColor = u_light > 0.5 ? u_muted : u_raised;

    // Crisp 3D contour lines carry all visual structure and brand-orange energy.
    vec3 neutralLineColor =
      u_light > 0.5 ? mix(u_muted, u_ink, 0.58) : mix(u_muted, u_ink, 0.68);
    vec3 orangeLineColor =
      u_light > 0.5
        ? u_primary
        : mix(u_primary, vec3(1.0, 0.74, 0.48), 0.22 * heat + 0.12 * u_boost);

    float neutralLineAlpha =
      mix(0.15, 0.28, lightShade * 0.5 + v_elevation * 0.5) * mix(1.0, 1.8, isMajor);
    float orangeLineAlpha =
      mix(0.78, 0.96, lightShade * 0.4 + v_elevation * 0.6) * mix(0.92, 1.0, isMajor);

    vec3 lineColor = mix(neutralLineColor, orangeLineColor, heat);
    float lineAlpha = strandMask * mix(neutralLineAlpha, orangeLineAlpha, heat) * edgeV * titleAtten;

    float layerFade = mix(1.0, 0.46, u_layer);
    float totalSheen = sheenAlpha * layerFade * intro;
    float totalLine = lineAlpha * layerFade * intro;

    float alpha = clamp(totalSheen + totalLine * (1.0 - totalSheen * 0.5), 0.0, 0.96);
    if (alpha < 0.004) discard;

    vec3 color = (sheenColor * totalSheen + lineColor * totalLine) / max(alpha, 0.004);
    gl_FragColor = vec4(color, alpha);
  }
`

const UNIFORM_NAMES = [
  'u_aspect',
  'u_time',
  'u_boost',
  'u_scroll',
  'u_layer',
  'u_pointer',
  'u_pointerActive',
  'u_pointerVel',
  'u_ripple0',
  'u_ripple1',
  'u_ripple2',
  'u_anchorX',
  'u_anchorW',
  'u_light',
  'u_raised',
  'u_muted',
  'u_ink',
  'u_primary',
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]
type Uniforms = Record<UniformName, WebGLUniformLocation | null>

type Palette = {
  light: number
  raised: Rgb
  muted: Rgb
  ink: Rgb
  primary: Rgb
}

const PALETTE_LIGHT: Palette = {
  light: 1,
  raised: [0.918, 0.929, 0.949],
  muted: [0.333, 0.369, 0.42],
  ink: [0.086, 0.094, 0.114],
  primary: [0.949, 0.318, 0.133],
}

const PALETTE_DARK: Palette = {
  light: 0,
  raised: [0.133, 0.153, 0.196],
  muted: [0.612, 0.651, 0.71],
  ink: [0.961, 0.969, 0.98],
  primary: [1, 0.365, 0.18],
}

const DEFAULT_ANCHOR_X = [-0.42, 0, 0.42]

type Scene = {
  program: WebGLProgram
  uniforms: Uniforms
  indexCount: number
  release: () => void
}

/**
 * Hero backdrop for the public landing page: full-bleed dual-layer 3D sculpted contour wave
 * ribbons rendered as crisp pixel-antialiased strands with a 1:3 major/minor hierarchy and
 * traveling brand-orange energy crests. Pointer motion tilts and lifts the waves, clicks send
 * 3D physical ripples, and the three hero readouts morph the full-width wave geometry.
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

    const mesh = createRibbonMesh()
    let scene: Scene | null = null

    const buildScene = (): Scene | null => {
      if (gl.isContextLost()) return null
      const hasDerivatives = Boolean(gl.getExtension('OES_standard_derivatives'))
      const fragmentSource = `${
        hasDerivatives
          ? '#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIVATIVES 1\n'
          : ''
      }${fragmentShaderBody}`

      const compiled = compileProgram(gl, vertexShader, fragmentSource)
      if (!compiled) return null

      const vertexBuffer = gl.createBuffer()
      const indexBuffer = gl.createBuffer()
      if (!vertexBuffer || !indexBuffer) {
        if (vertexBuffer) gl.deleteBuffer(vertexBuffer)
        if (indexBuffer) gl.deleteBuffer(indexBuffer)
        compiled.release()
        return null
      }

      gl.useProgram(compiled.program)
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW)

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)

      const aUv = gl.getAttribLocation(compiled.program, 'a_uv')
      gl.enableVertexAttribArray(aUv)
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0)

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.disable(gl.DEPTH_TEST)

      const uniforms = {} as Uniforms
      for (const name of UNIFORM_NAMES) {
        uniforms[name] = gl.getUniformLocation(compiled.program, name)
      }

      return {
        program: compiled.program,
        uniforms,
        indexCount: mesh.indices.length,
        release: () => {
          gl.deleteBuffer(vertexBuffer)
          gl.deleteBuffer(indexBuffer)
          compiled.release()
        },
      }
    }

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = true
    let previousTs = 0
    let simTime = 0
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
    let autoRippleTimer = 2.6
    let lastAutoX = 0
    let lastAutoY = -0.2

    const anchors = [...DEFAULT_ANCHOR_X]
    const anchorWeights: [number, number, number] = [0, 0, 0]

    let palette = PALETTE_LIGHT

    const spawnRipple = (gx: number, gy: number) => {
      ripples[nextRipple] = [gx, gy, 0]
      nextRipple = (nextRipple + 1) % ripples.length
    }

    const pickAmbientRipple = (): [number, number] => {
      let gx = 0
      let gy = -0.2
      for (let attempt = 0; attempt < 5; attempt++) {
        gx = (Math.random() * 2 - 1) * 0.72
        gy = -0.45 + Math.random() * 0.45
        if (Math.hypot(gx - lastAutoX, gy - lastAutoY) >= 0.4) break
      }
      lastAutoX = gx
      lastAutoY = gy
      return [gx, gy]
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

      const dt = previousTs ? Math.min(0.05, (timestamp - previousTs) / 1000) : 0.016
      previousTs = timestamp

      if (!motionQuery.matches) {
        const boostLerp = 1 - Math.exp(-5 * dt)
        const pointerLerp = 1 - Math.exp(-6.5 * dt)
        const activeLerp = 1 - Math.exp(-5 * dt)
        const velLerp = 1 - Math.exp(-9 * dt)
        const anchorLerp = 1 - Math.exp(-6 * dt)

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

        if (targetPointerActive === 0 && currentBoost < 0.2) {
          autoRippleTimer -= dt
          if (autoRippleTimer <= 0) {
            const [rx, ry] = pickAmbientRipple()
            spawnRipple(rx, ry)
            autoRippleTimer = 5 + Math.random() * 3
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

      const { uniforms, indexCount } = scene
      const effectiveTime = motionQuery.matches ? 2.6 : simTime
      const aspect = width / Math.max(1, height)

      gl.uniform1f(uniforms.u_aspect, aspect)
      gl.uniform1f(uniforms.u_time, effectiveTime)
      gl.uniform1f(uniforms.u_boost, currentBoost)
      gl.uniform1f(uniforms.u_scroll, scrollFactor)
      gl.uniform2f(uniforms.u_pointer, pointerX, pointerY)
      gl.uniform1f(uniforms.u_pointerActive, pointerActive)
      gl.uniform1f(uniforms.u_pointerVel, pointerVel)
      gl.uniform3f(uniforms.u_ripple0, ripples[0][0], ripples[0][1], ripples[0][2])
      gl.uniform3f(uniforms.u_ripple1, ripples[1][0], ripples[1][1], ripples[1][2])
      gl.uniform3f(uniforms.u_ripple2, ripples[2][0], ripples[2][1], ripples[2][2])
      gl.uniform3f(uniforms.u_anchorX, anchors[0], anchors[1], anchors[2])
      gl.uniform3f(uniforms.u_anchorW, anchorWeights[0], anchorWeights[1], anchorWeights[2])
      gl.uniform1f(uniforms.u_light, palette.light)
      gl.uniform3f(uniforms.u_raised, palette.raised[0], palette.raised[1], palette.raised[2])
      gl.uniform3f(uniforms.u_muted, palette.muted[0], palette.muted[1], palette.muted[2])
      gl.uniform3f(uniforms.u_ink, palette.ink[0], palette.ink[1], palette.ink[2])
      gl.uniform3f(uniforms.u_primary, palette.primary[0], palette.primary[1], palette.primary[2])

      // Back-to-front dual-ribbon draw: distant echo ribbon first, foreground sculpted wave second.
      gl.uniform1f(uniforms.u_layer, 1)
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0)

      gl.uniform1f(uniforms.u_layer, 0)
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0)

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
      const fallback = isDark ? PALETTE_DARK : PALETTE_LIGHT
      palette = {
        light: isDark ? 0 : 1,
        raised: readCssTokenRgb(root, '--raised', fallback.raised),
        muted: readCssTokenRgb(root, '--muted', fallback.muted),
        ink: readCssTokenRgb(root, '--ink', fallback.ink),
        primary: readCssTokenRgb(root, '--primary', fallback.primary),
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
      autoRippleTimer = 3.2 + Math.random() * 2.4
    }

    const onPointerLeave = () => {
      targetPointerActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      if (motionQuery.matches) return
      const [gx, gy] = toNdcCoords(event.clientX, event.clientY)
      spawnRipple(gx, gy)
      autoRippleTimer = 5 + Math.random() * 3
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
      scene = buildScene()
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

    scene = buildScene()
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
