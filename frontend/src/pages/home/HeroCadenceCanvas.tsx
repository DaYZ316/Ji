import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroCadenceCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

const SEG_X = 160
const SEG_Y = 64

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

  float evalRipple(vec2 worldXy, vec3 ripple, float layer) {
    if (ripple.z < 0.0 || ripple.z > 2.6) return 0.0;
    float spanX = mix(2.3, 3.6, clamp((u_aspect - 0.75) / 1.5, 0.0, 1.0));
    vec2 originWorld = vec2(ripple.x * spanX * 0.5, ripple.y * 1.15);
    float dist = length((worldXy - originWorld) * vec2(0.75, 1.0));
    float radius = pow(ripple.z / 2.6, 0.82) * 2.25;
    float ring = exp(-pow((dist - radius) * 3.1, 2.0));
    float env = smoothstep(0.0, 0.14, ripple.z) * (1.0 - smoothstep(0.65, 2.6, ripple.z));
    float layerAtten = mix(1.0, 0.52, layer);
    return ring * env * layerAtten;
  }

  vec3 evalSurface(
    vec2 uv,
    float layer,
    out float crestOut,
    out float rippleOut,
    out float pointerOut,
    out float anchorOut
  ) {
    float spanX = mix(2.3, 3.6, clamp((u_aspect - 0.75) / 1.5, 0.0, 1.0));
    float u = uv.x;
    float v = uv.y;
    float s = (u - 0.5) * 2.0;
    float w = (v - 0.5) * 2.0;

    // Smooth 2.4s breathing beat (2 * PI / 2.4 = 2.6179938).
    float beat = u_time * 2.6179938;
    float breath = 0.5 + 0.5 * sin(beat);
    float travel = u_time * (0.46 + u_boost * 0.48);

    // Base ribbon placement: foreground sweeps diagonally up-right; echo arcs softly higher & deeper.
    float x = s * spanX * mix(0.54, 0.58, layer);
    float spineMain = -0.34 + 0.54 * smoothstep(0.06, 0.94, u) + 0.09 * sin(u * 3.4 - 0.6);
    float spineEcho = 0.34 - 0.22 * smoothstep(0.08, 0.92, u) + 0.11 * sin(u * 2.9 + 1.1);
    float yCenter = mix(spineMain, spineEcho, layer);

    float halfW = mix(0.86, 0.56, layer);
    float zBase = mix(0.0, -1.25, layer);

    // KPI metric anchor weights & smooth spatial coupling.
    float anchorWeight = clamp(u_anchorW.x + u_anchorW.y + u_anchorW.z, 0.0, 1.0);
    float a0 = exp(-pow((s - u_anchorX.x) * 3.8, 2.0)) * u_anchorW.x;
    float a1 = exp(-pow((s - u_anchorX.y) * 3.8, 2.0)) * u_anchorW.y;
    float a2 = exp(-pow((s - u_anchorX.z) * 3.8, 2.0)) * u_anchorW.z;
    float anchorSpot = clamp(a0 + a1 + a2, 0.0, 1.0);

    // Idle fluid wave: dual-octave sine + smooth simplex undulation.
    float n1 = snoise(vec2(u * 2.2 - travel * 0.28 + layer * 3.1, v * 1.1 + u_time * 0.14));
    float n2 = snoise(vec2(u * 3.8 + travel * 0.19, v * 1.8 - u_time * 0.11 + layer * 1.7));
    float waveIdle =
      0.16 * sin(u * 5.2 - travel * 1.05 + v * 1.2) +
      0.11 * n1 +
      0.045 * n2 +
      0.045 * breath * cos(w * 1.4 + u * 2.4 - beat * 0.5);

    // Mode 0 (876 dual-frame): alternating start / peak wave phases across the ribbon width.
    float dualPhase = sin(u * 7.2 - travel * 1.35 + v * 3.14159);
    float waveExercises =
      0.17 * dualPhase * (0.75 + 0.25 * sin(beat)) + 0.07 * n1;

    // Mode 1 (4-8 wk mesocycle): progressive amplitude ramp left-to-right, tapering into deload.
    float ramp = smoothstep(0.08, 0.78, u);
    float deload = smoothstep(0.78, 0.96, u);
    float ampRamp = mix(0.32, 1.32, ramp) * (1.0 - 0.58 * deload);
    float waveMesocycle =
      (0.18 * sin(u * 6.0 - travel * 1.1 + v * 0.9) + 0.09 * n1) * ampRamp +
      0.08 * ramp * (1.0 - deload);

    // Mode 2 (28-day adaptive TDEE): outer oscillations damped toward calm center baseline.
    float centerDamp = exp(-pow((u - 0.5) * 2.8, 2.0));
    float outerEnv = 1.0 - 0.78 * centerDamp;
    float waveTdee =
      (0.16 * sin(u * 8.4 - travel * 0.9 + w * 0.8) + 0.08 * n2) * outerEnv +
      0.09 * centerDamp * (0.65 + 0.35 * breath);

    float dispZ =
      waveIdle * (1.0 - anchorWeight) +
      waveExercises * u_anchorW.x +
      waveMesocycle * u_anchorW.y +
      waveTdee * u_anchorW.z;

    float layerAmp = mix(1.0, 0.72, layer);
    dispZ *= layerAmp;

    // Controlled sculptural twist (<= 0.34 rad) so single layer never self-intersects.
    float twistAngle =
      0.24 * sin(u * 3.14159 - travel * 0.34 + layer * 0.9) +
      0.08 * n1 +
      0.05 * u_pointer.x * u_pointerActive;
    twistAngle = clamp(twistAngle, -0.34, 0.34);

    // Pointer damping lift & velocity wake.
    vec2 approxWorld = vec2(x, yCenter + w * halfW * 0.55);
    vec2 pointerWorld = vec2(u_pointer.x * spanX * 0.5, u_pointer.y * 1.15);
    float pDist = length((approxWorld - pointerWorld) * vec2(0.72, 1.0));
    float pointerField = u_pointerActive * exp(-pDist * pDist * 1.65) * mix(1.0, 0.42, layer);

    float pointerLift = pointerField * (0.14 + 0.14 * u_pointerVel) * cos(pDist * 3.2 - u_time * 2.2);

    // 3-slot click physical ripples lifting the 3D mesh.
    float r0 = evalRipple(approxWorld, u_ripple0, layer);
    float r1 = evalRipple(approxWorld, u_ripple1, layer);
    float r2 = evalRipple(approxWorld, u_ripple2, layer);
    float rippleTotal = clamp(r0 + r1 + r2, 0.0, 1.25);

    float totalDispZ = dispZ + pointerLift + rippleTotal * 0.19 + anchorSpot * 0.09;
    float localY = w * halfW * cos(twistAngle);
    float localZ = w * halfW * sin(twistAngle) * 0.52;

    // Gentle vertical swell following the wave height for natural sculptural silhouette.
    float swellY = totalDispZ * 0.28;

    vec3 worldPos = vec3(x, yCenter + localY + swellY, zBase + localZ + totalDispZ);

    // Traveling crest energy band along the sculptural ridge.
    float ridgeWave = exp(-pow(w - 0.16 * sin(u * 4.5 - travel * 0.8), 2.0) * 3.6);
    float travellingPulse = 0.5 + 0.5 * sin(u * 4.4 - beat * 0.85 + layer * 1.2);
    float ridgeHeight = smoothstep(0.02, 0.26, dispZ + 0.09);

    crestOut = clamp(
      ridgeWave * (0.28 + 0.48 * ridgeHeight + 0.32 * pow(travellingPulse, 2.0)) +
        u_boost * 0.22 * ridgeWave +
        anchorSpot * 0.52,
      0.0,
      1.0
    );
    rippleOut = clamp(rippleTotal, 0.0, 1.0);
    pointerOut = clamp(pointerField, 0.0, 1.0);
    anchorOut = anchorSpot;

    return worldPos;
  }

  void main() {
    v_uv = a_uv;

    float crest = 0.0;
    float rippleEnergy = 0.0;
    float pointerGlow = 0.0;
    float anchorEnergy = 0.0;
    vec3 pos = evalSurface(a_uv, u_layer, crest, rippleEnergy, pointerGlow, anchorEnergy);

    // Finite-difference analytic surface normal on the GPU.
    float cU = 0.0;
    float rU = 0.0;
    float pU = 0.0;
    float aU = 0.0;
    vec3 posU = evalSurface(
      a_uv + vec2(0.0045, 0.0),
      u_layer,
      cU,
      rU,
      pU,
      aU
    );

    float cV = 0.0;
    float rV = 0.0;
    float pV = 0.0;
    float aV = 0.0;
    vec3 posV = evalSurface(
      a_uv + vec2(0.0, 0.009),
      u_layer,
      cV,
      rV,
      pV,
      aV
    );

    vec3 dPdu = posU - pos;
    vec3 dPdv = posV - pos;
    v_normal = normalize(cross(dPdu, dPdv));
    v_worldPos = pos;
    v_crest = crest;
    v_ripple = rippleEnergy;
    v_pointer = pointerGlow;
    v_anchor = anchorEnergy;

    // Gentle low-angle camera (~26 deg tilt) with pointer parallax & scroll pitch.
    float pitch = 0.45 + u_scroll * 0.14 - u_pointer.y * 0.03 * u_pointerActive;
    float yaw = u_pointer.x * 0.045 * u_pointerActive;

    float cp = cos(pitch);
    float sp = sin(pitch);
    float cy = cos(yaw);
    float sy = sin(yaw);

    // Transform world point to camera space.
    vec3 p = pos - vec3(0.0, 0.05 - u_scroll * 0.12, 0.0);
    vec3 pYaw = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
    vec3 pView = vec3(pYaw.x, pYaw.y * cp - pYaw.z * sp, pYaw.y * sp + pYaw.z * cp);

    float camDist = mix(3.1, 3.6, clamp((u_aspect - 0.75) / 1.5, 0.0, 1.0));
    float zCam = pView.z - camDist;
    float focal = 1.68;
    vec2 ndc = vec2((pView.x * focal) / (-zCam * max(u_aspect, 0.45)), (pView.y * focal) / (-zCam));

    v_screenUv = ndc * 0.5 + 0.5;
    float depthNdc = clamp((-zCam - 1.2) / 5.5, 0.0, 1.0) * 2.0 - 1.0;
    gl_Position = vec4(ndc, depthNdc, 1.0);
  }
`

const fragmentShaderBody = `
  precision highp float;

  uniform float u_time;
  uniform float u_boost;
  uniform float u_layer;
  uniform float u_light;
  uniform vec3 u_ground;
  uniform vec3 u_surface;
  uniform vec3 u_raised;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;

  varying vec2 v_uv;
  varying vec3 v_worldPos;
  varying vec3 v_normal;
  varying vec2 v_screenUv;
  varying float v_crest;
  varying float v_ripple;
  varying float v_pointer;
  varying float v_anchor;

  float fibrePattern(float coord, float halfW, float fallbackWidth) {
    float dist = abs(fract(coord) - 0.5);
    #ifdef HAS_DERIVATIVES
      float fw = max(fwidth(coord), 0.004);
      return 1.0 - smoothstep(halfW - fw * 0.9, halfW + fw * 0.9, dist);
    #else
      return 1.0 - smoothstep(halfW - fallbackWidth, halfW + fallbackWidth, dist);
    #endif
  }

  void main() {
    float intro = smoothstep(0.08, 1.25, u_time);

    // Double-sided safe normal and view vector.
    vec3 N = normalize(v_normal);
    vec3 camPos = vec3(0.0, 1.35, 3.35);
    vec3 V = normalize(camPos - v_worldPos);
    if (dot(N, V) < 0.0) {
      N = -N;
    }

    vec3 L1 = normalize(vec3(-0.35, 0.82, 0.55));
    vec3 L2 = normalize(vec3(0.65, 0.25, 0.65));
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float lightShade = clamp(0.28 + diff1 * 0.58 + diff2 * 0.24, 0.0, 1.0);

    vec3 H = normalize(L1 + V);
    float spec = pow(max(dot(N, H), 0.0), 22.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

    // 28 anti-aliased longitudinal fibres flowing along the sculpted ribbon.
    float fibreCoord = v_uv.y * 28.0;
    float fibres = fibrePattern(fibreCoord, 0.055, 0.036);

    // Subtle transverse cadence ticks visible mainly along energized crests & ripples.
    float tickCoord = v_uv.x * 84.0 - u_time * (0.28 + u_boost * 0.25);
    float ticks = fibrePattern(tickCoord, 0.045, 0.042);

    // Soft feathering along ribbon edges and ends to avoid hard polygon boundaries.
    float edgeV = smoothstep(0.0, 0.14, v_uv.y) * smoothstep(1.0, 0.86, v_uv.y);
    float edgeU = smoothstep(0.0, 0.07, v_uv.x) * smoothstep(1.0, 0.93, v_uv.x);
    float ribbonMask = edgeV * edgeU;

    // Gentle readability breathing room behind centered hero headline (no hard cutout).
    vec2 titleDelta = (v_screenUv - vec2(0.5, 0.64)) * vec2(1.1, 1.75);
    float titleCalm = exp(-dot(titleDelta, titleDelta) * 2.6);
    float titleAtten = 1.0 - titleCalm * 0.26;

    // Restrained brand-orange energy concentration on wave crests, Fresnel rims, ripples & hover.
    float orangeEnergy = clamp(
      v_crest * (0.48 + 0.34 * fresnel) +
        v_ripple * 0.88 +
        v_pointer * 0.42 +
        v_anchor * 0.36 +
        u_boost * (0.22 * v_crest + 0.12 * fresnel),
      0.0,
      1.0
    );
    float orangePeak = smoothstep(0.26, 0.92, orangeEnergy);

    vec3 color;
    float baseAlpha;

    if (u_light > 0.5) {
      // Air Active (light): matte ceramic folds (raised -> surface) with crisp graphite fibres.
      vec3 foldShadow = mix(u_raised, u_muted, 0.22);
      vec3 foldLit = mix(u_surface, u_ground, 0.08);
      vec3 baseTone = mix(foldShadow, foldLit, smoothstep(0.18, 0.88, lightShade));
      baseTone = mix(baseTone, u_surface, spec * 0.38 + fresnel * 0.28);

      vec3 graphite = mix(u_muted, u_ink, 0.45);
      float fibreWeight = fibres * (0.16 + 0.18 * fresnel + 0.16 * v_crest);
      baseTone = mix(baseTone, graphite, clamp(fibreWeight, 0.0, 0.46));

      float crestLine = fibres * orangePeak * 0.65 + ticks * orangePeak * 0.22;
      vec3 hotOrange = mix(u_primary, u_primary * 0.92, 0.12 * (1.0 - u_boost));
      color = mix(baseTone, hotOrange, clamp(orangePeak * 0.52 + crestLine * 0.48, 0.0, 0.92));

      baseAlpha = mix(0.66, 0.9, smoothstep(0.08, 0.72, edgeV)) * (0.76 + 0.24 * orangePeak);
    } else {
      // Night Pulse (dark): obsidian sculptural silk folds with silver-grey Fresnel rims.
      vec3 silkValley = mix(u_ground, u_surface, 0.55);
      vec3 silkSlope = mix(u_surface, u_raised, 0.78);
      vec3 baseTone = mix(silkValley, silkSlope, smoothstep(0.16, 0.86, lightShade));
      vec3 rimTint = mix(u_muted, u_ink, 0.42);
      baseTone = mix(baseTone, rimTint, fresnel * 0.26 + spec * 0.16);

      float fibreWeight = fibres * (0.14 + 0.26 * fresnel + 0.18 * lightShade);
      baseTone = mix(baseTone, rimTint, clamp(fibreWeight, 0.0, 0.48));

      vec3 warmOrange = mix(u_primary, vec3(1.0, 0.76, 0.52), 0.26 * orangePeak + 0.18 * u_boost);
      float crestLine = fibres * orangePeak * 0.72 + ticks * orangePeak * 0.25;
      color = mix(baseTone, warmOrange, clamp(orangePeak * 0.62 + crestLine * 0.45, 0.0, 0.96));

      baseAlpha = mix(0.62, 0.88, smoothstep(0.08, 0.72, edgeV)) * (0.78 + 0.22 * orangePeak);
    }

    // Distant echo ribbon is lighter and softer to frame depth without competing with the foreground.
    float layerFade = mix(1.0, 0.48, u_layer);
    if (u_layer > 0.5) {
      color = mix(color, mix(u_raised, u_surface, 0.5), 0.22);
    }

    float alpha = clamp(baseAlpha * ribbonMask * titleAtten * layerFade * intro, 0.0, 0.94);
    if (alpha < 0.004) discard;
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
  'u_ground',
  'u_surface',
  'u_raised',
  'u_muted',
  'u_ink',
  'u_primary',
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]
type Uniforms = Record<UniformName, WebGLUniformLocation | null>

type Palette = {
  light: number
  ground: Rgb
  surface: Rgb
  raised: Rgb
  muted: Rgb
  ink: Rgb
  primary: Rgb
}

const PALETTE_LIGHT: Palette = {
  light: 1,
  ground: [0.953, 0.957, 0.965],
  surface: [1, 1, 1],
  raised: [0.918, 0.929, 0.949],
  muted: [0.333, 0.369, 0.42],
  ink: [0.086, 0.094, 0.114],
  primary: [0.949, 0.318, 0.133],
}

const PALETTE_DARK: Palette = {
  light: 0,
  ground: [0.051, 0.059, 0.075],
  surface: [0.086, 0.098, 0.125],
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
 * Hero backdrop for the public landing page: dual-layer 3D sculpted kinetic wave ribbons with
 * procedural anti-aliased fibres, smooth 2.4s breathing cadence, and traveling brand-orange
 * crests. Pointer motion gently tilts and lifts the mesh, clicks send 3D physical ripples,
 * and the three hero readouts morph the wave geometry.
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
        gx = (Math.random() * 2 - 1) * 0.68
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
      gl.uniform3f(uniforms.u_ground, palette.ground[0], palette.ground[1], palette.ground[2])
      gl.uniform3f(uniforms.u_surface, palette.surface[0], palette.surface[1], palette.surface[2])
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
        ground: readCssTokenRgb(root, '--ground', fallback.ground),
        surface: readCssTokenRgb(root, '--surface', fallback.surface),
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
