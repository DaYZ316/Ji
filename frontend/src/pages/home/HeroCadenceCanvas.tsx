import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroCadenceCanvas.module.css'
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
  uniform float u_scroll;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec3 u_anchorX;
  uniform vec3 u_anchorW;
  uniform float u_light;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;

  // One dash inside a repeating cell, anti-aliased by the analytic footprint.
  float cellDash(float f, float halfWidth, float aa) {
    return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, abs(f - 0.5));
  }

  // Shock ring travelling through screen space, used to ignite lane marks and upper arcs.
  float ringField(vec2 frag, vec2 res, vec3 ripple) {
    if (ripple.z < 0.0 || ripple.z > 2.6) return 0.0;
    vec2 origin = ripple.xy * 0.5 + 0.5;
    vec2 delta = (frag / res - origin) * vec2(res.x / res.y, 1.0);
    float radius = pow(ripple.z / 2.6, 0.82) * 1.05;
    float crest = exp(-pow((length(delta) - radius) * 5.2, 2.0));
    return crest * smoothstep(0.0, 0.16, ripple.z) * (1.0 - smoothstep(0.6, 2.6, ripple.z));
  }

  void main() {
    vec2 res = max(u_resolution, vec2(1.0));
    vec2 uv = gl_FragCoord.xy / res;
    vec2 ndc = uv * 2.0 - 1.0;
    float aspect = res.x / res.y;
    float px = 1.0 / res.y;

    float horizon = 0.42 + u_scroll * 0.12 - u_pointer.y * 0.014 * u_pointerActive;
    float depth = horizon - uv.y;
    float intro = smoothstep(0.12, 1.45, u_time);

    float beatPhase = fract(u_time / 2.4);
    float beatEnv = smoothstep(0.0, 0.22, beatPhase) * (1.0 - smoothstep(0.55, 1.0, beatPhase));
    float sway = u_pointer.x * 0.05 * u_pointerActive + sin(u_time * 0.21) * 0.016;

    vec2 pointerUv = u_pointer * 0.5 + 0.5;
    vec2 pointerDelta = (uv - pointerUv) * vec2(aspect, 1.0);
    float pointerDist = length(pointerDelta);
    float pointer = u_pointerActive * exp(-pointerDist * pointerDist * 11.0);

    float r0 = ringField(gl_FragCoord.xy, res, u_ripple0);
    float r1 = ringField(gl_FragCoord.xy, res, u_ripple1);
    float r2 = ringField(gl_FragCoord.xy, res, u_ripple2);
    float rings = clamp(r0 + r1 + r2, 0.0, 1.0);

    vec2 titleDelta = (uv - vec2(0.5, 0.68)) * vec2(aspect * 0.92, 1.65);
    float titleCalm = exp(-dot(titleDelta, titleDelta) * 2.8);

    float anchorA = exp(-pow((ndc.x - u_anchorX.x) * 8.5, 2.0)) * u_anchorW.x;
    float anchorB = exp(-pow((ndc.x - u_anchorX.y) * 8.5, 2.0)) * u_anchorW.y;
    float anchorC = exp(-pow((ndc.x - u_anchorX.z) * 8.5, 2.0)) * u_anchorW.z;
    float anchorGlow = clamp(anchorA + anchorB + anchorC, 0.0, 1.0);
    float anchorWeight = clamp(u_anchorW.x + u_anchorW.y + u_anchorW.z, 0.0, 1.0);

    vec3 neutralNear = mix(u_muted, u_ink, u_light > 0.5 ? 0.52 : 0.74);
    vec3 neutralSky = mix(u_muted, u_ink, u_light > 0.5 ? 0.38 : 0.62);
    vec3 hotColor = u_light > 0.5
      ? mix(u_primary, u_primary * 0.86, 0.14 * (1.0 - u_boost))
      : mix(u_primary, vec3(1.0, 0.76, 0.52), 0.22 + u_boost * 0.25);

    // Upper stadium canopy: concentric cadence arcs and radial guide rays above the horizon.
    float above = max(0.0, uv.y - horizon);
    vec2 arcOrigin = vec2(0.5 + sway * 0.35, horizon - 0.62);
    vec2 arcP = (uv - arcOrigin) * vec2(aspect * 0.62, 1.0);
    float arcR = length(arcP);
    float arcAng = atan(arcP.y, arcP.x);

    float ringCoord = arcR * 8.5 - u_time * (0.14 + u_boost * 0.12);
    float ringF = fract(ringCoord);
    float ringIdx = floor(ringCoord);
    float aaRing = clamp(8.5 * px * 1.4, 0.004, 0.15);
    float arcLine = cellDash(ringF, 0.018, aaRing);

    float dir = mod(abs(ringIdx), 2.0) < 0.5 ? 1.0 : -1.0;
    float arcDashPhase = fract(
      arcAng * 14.0 +
        dir * u_time * (0.18 + u_boost * 0.2) +
        ringIdx * 0.37 +
        pointer * 0.25 +
        rings * 0.45
    );
    float aaArcDash = clamp((14.0 * px / max(arcR, 0.3)) * 1.4, 0.008, 0.25);
    float dashHalfW =
      mix(0.24, 0.31, u_anchorW.y * clamp(ndc.x * 0.5 + 0.5, 0.0, 1.0)) *
      (1.0 - 0.25 * u_anchorW.x * mod(abs(ringIdx), 2.0));
    float arcDash = cellDash(ringF, 0.052, aaRing) * cellDash(arcDashPhase, dashHalfW, aaArcDash);

    float skyWaveR = mix(0.60, 1.42, beatPhase);
    float skyWave = exp(-pow((arcR - skyWaveR) * 5.2, 2.0)) * beatEnv;

    vec2 rayP = vec2((ndc.x - sway) * aspect * 0.5, above + 0.001);
    float rayAngle = atan(rayP.x, rayP.y);
    float rayLines =
      cellDash(
        fract(rayAngle * 7.0 + 0.5),
        0.016,
        clamp((7.0 * px) / max(length(rayP), 0.12), 0.005, 0.2)
      ) *
      smoothstep(0.02, 0.16, above) *
      smoothstep(0.18, 0.55, abs(rayAngle));

    float gun = beatEnv * exp(-pow((uv.y - horizon) * 14.0, 2.0)) * 0.09;
    float horizonLine = exp(-pow((uv.y - horizon) * 120.0, 2.0)) * 0.10;
    float anchorBeam = exp(-above * 4.5) * anchorGlow * 0.22;

    float calmSky = 1.0 - titleCalm * 0.86;
    float skyMask =
      smoothstep(0.0, 0.06, above) *
      (1.0 - smoothstep(0.90, 1.0, uv.y)) *
      (1.0 - smoothstep(0.86, 1.02, abs(ndc.x)));
    float skyBase = (arcLine * 0.15 + arcDash * 0.22 + rayLines * 0.11) * skyMask * calmSky;
    float skyPulse =
      (arcDash * (skyWave * 0.36 + pointer * 0.45 + rings * 0.52 + u_boost * 0.22) +
        arcLine * skyWave * 0.15) *
      skyMask *
      calmSky;
    float skyAlpha = clamp(
      (skyBase + skyPulse + (horizonLine + gun) * (1.0 - titleCalm * 0.72) + anchorBeam + anchorGlow * horizonLine * 0.35) *
        intro,
      0.0,
      0.62
    );
    float skyHeat = clamp(
      skyPulse * 1.8 + gun * 1.4 + anchorGlow * 0.8 + rings * 0.45 * skyMask,
      0.0,
      1.0
    );
    vec3 skyColor = mix(neutralSky, hotColor, skyHeat);

    float floorAlpha = 0.0;
    vec3 floorColor = neutralNear;

    if (depth > 0.0) {
      // Perspective ground: zline grows toward the horizon, wx gives lane coordinates.
      float zline = 0.22 / max(depth, 0.004);
      float flow = u_time * 1.7;
      float wx = (ndc.x - sway) * zline * 0.66;

      float warp = pointer * (0.22 + 0.34 * u_pointerVel) + rings * 0.9;
      float phase = zline * 2.4 + flow + warp;
      float f = fract(phase);
      float aaZ = clamp((0.528 / max(depth * depth, 0.0004)) * px * 2.2, 0.002, 0.5);
      float aaLane = clamp((36.96 * zline / res.x) * 0.85, 0.002, 0.45);
      float laneDash = cellDash(fract(wx * 28.0), 0.31, aaLane);
      float laneIdx = floor(wx * 28.0);
      float u = clamp(ndc.x * 0.5 + 0.5, 0.0, 1.0);

      // 876 dual-frame alternation: neighbouring lanes offset half a beat.
      float parity = mod(abs(laneIdx), 2.0);
      float patternExercises =
        mix(cellDash(f, 0.1, aaZ), cellDash(fract(phase + 0.5), 0.1, aaZ), parity) *
        (0.72 + 0.28 * sin(u_time * 5.236 + laneIdx * 0.7));

      // 4–8 week ramp with a deload gate near the right edge.
      float ramp = smoothstep(0.08, 0.82, u);
      float deload = smoothstep(0.8, 0.92, u) * (1.0 - smoothstep(0.94, 1.0, u));
      float patternMesocycle =
        cellDash(f, mix(0.05, 0.19, ramp) * (1.0 - 0.5 * deload), aaZ) * (1.0 - 0.55 * deload);

      // 28-day TDEE: oscillation converging toward the middle lane.
      float damp = exp(-pow((u - 0.5) * 2.6, 2.0));
      float osc = 0.5 + 0.5 * sin(u * 9.0 - u_time * 1.4);
      float patternTdee = cellDash(f, mix(0.05, 0.2, osc * (0.35 + 0.65 * damp)), aaZ);

      float pattern =
        cellDash(f, 0.15, aaZ) * (1.0 - anchorWeight) +
        patternExercises * u_anchorW.x +
        patternMesocycle * u_anchorW.y +
        patternTdee * u_anchorW.z;

      float beatD = horizon * beatPhase;
      float beatBand =
        exp(-pow((depth - beatD) / (0.042 + beatD * 0.24), 2.0)) * beatEnv;
      float chargeFront = u_boost * exp(-pow((depth - horizon * 0.52) / 0.09, 2.0));

      float marks = clamp(pattern * laneDash * (0.6 + anchorGlow * 0.6), 0.0, 1.4);
      float laneEdge =
        (1.0 - smoothstep(0.0, aaLane * 1.4, min(fract(wx * 28.0), 1.0 - fract(wx * 28.0)))) *
        smoothstep(0.05, 0.3, depth) *
        0.4;

      float horizonFade = smoothstep(0.012, 0.075, depth);
      float edgeFade = 1.0 - smoothstep(0.82, 1.02, abs(ndc.x));
      float bottomFade = smoothstep(0.0, 0.05, uv.y);

      float energy = clamp(
        marks * (0.72 + beatBand * 0.58 + pointer * 0.85 + rings * 0.95 + chargeFront * 0.72) +
          anchorGlow * (0.22 + 0.42 * anchorWeight) +
          rings * 0.14,
        0.0,
        1.35
      );
      float heat = clamp(
        marks * (beatBand * 0.36 + pointer * 0.82 + rings * 0.9 + chargeFront * 0.75) +
          rings * 0.24 +
          anchorGlow * (0.32 + 0.38 * pattern),
        0.0,
        1.0
      );

      float themeBalance = u_light > 0.5 ? 0.84 : 1.0;
      float atenna =
        (1.0 - titleCalm * 0.52) * horizonFade * edgeFade * bottomFade * intro * themeBalance;
      float markAlpha = clamp(marks * (0.3 + energy * 0.62), 0.0, 1.0) * atenna;
      floorAlpha = clamp(
        markAlpha + laneEdge * horizonFade * edgeFade * bottomFade * intro * themeBalance,
        0.0,
        1.0
      );
      floorColor = mix(neutralNear, hotColor, clamp(heat, 0.0, 1.0));
    }

    float alpha = skyAlpha + floorAlpha * (1.0 - skyAlpha);
    if (alpha < 0.004) discard;
    vec3 color = (skyColor * skyAlpha + floorColor * floorAlpha * (1.0 - skyAlpha)) / max(alpha, 0.004);
    gl_FragColor = vec4(color, alpha);
  }
`

const UNIFORM_NAMES = [
  'u_resolution',
  'u_time',
  'u_boost',
  'u_scroll',
  'u_pointer',
  'u_pointerActive',
  'u_pointerVel',
  'u_ripple0',
  'u_ripple1',
  'u_ripple2',
  'u_anchorX',
  'u_anchorW',
  'u_light',
  'u_muted',
  'u_ink',
  'u_primary',
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]
type Uniforms = Record<UniformName, WebGLUniformLocation | null>

type Palette = {
  light: number
  muted: Rgb
  ink: Rgb
  primary: Rgb
}

const PALETTE_LIGHT: Palette = {
  light: 1,
  muted: [0.36, 0.4, 0.45],
  ink: [0.1, 0.11, 0.13],
  primary: [1, 0.42, 0.24],
}

const PALETTE_DARK: Palette = {
  light: 0,
  muted: [0.76, 0.79, 0.83],
  ink: [0.96, 0.97, 0.98],
  primary: [1, 0.42, 0.24],
}

const DEFAULT_ANCHOR_X = [-0.42, 0, 0.42]

type Scene = {
  program: WebGLProgram
  uniforms: Uniforms
  release: () => void
}

/**
 * Hero backdrop for the public landing page: sweeping upper stadium cadence arcs unified with a
 * perspective cadence straight below on a smooth 2.4s beat. Pointer motion brushes and warps the
 * tracks, clicks send soft shock rings through them, and the three hero readouts morph the patterns.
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
      antialias: false,
      powerPreference: 'high-performance',
    })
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
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      const uniforms = {} as Uniforms
      for (const name of UNIFORM_NAMES)
        uniforms[name] = gl.getUniformLocation(compiled.program, name)
      return {
        program: compiled.program,
        uniforms,
        release: () => {
          gl.deleteBuffer(buffer)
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
    let autoRippleTimer = 2.4
    let lastAutoX = 0
    let lastAutoY = -0.3

    const anchors = [...DEFAULT_ANCHOR_X]
    const anchorWeights: [number, number, number] = [0, 0, 0]

    let palette = PALETTE_LIGHT

    const spawnRipple = (gx: number, gy: number) => {
      ripples[nextRipple] = [gx, gy, 0]
      nextRipple = (nextRipple + 1) % ripples.length
    }

    const pickAmbientRipple = (): [number, number] => {
      let gx = 0
      let gy = -0.3
      for (let attempt = 0; attempt < 5; attempt++) {
        gx = (Math.random() * 2 - 1) * 0.7
        gy = -0.6 + Math.random() * 0.24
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

      const dpr = computeCanvasDpr(rect.width, rect.height, 2_400_000)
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
        simTime += dt * (1 + currentBoost * 0.9)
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
            autoRippleTimer = 4.2 + Math.random() * 3.2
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

      const { uniforms } = scene
      const effectiveTime = motionQuery.matches ? 3.1 : simTime
      gl.uniform2f(uniforms.u_resolution, width, height)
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
      gl.uniform3f(uniforms.u_muted, palette.muted[0], palette.muted[1], palette.muted[2])
      gl.uniform3f(uniforms.u_ink, palette.ink[0], palette.ink[1], palette.ink[2])
      gl.uniform3f(uniforms.u_primary, palette.primary[0], palette.primary[1], palette.primary[2])

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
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
        muted: readCssTokenRgb(root, '--muted', isDark ? PALETTE_DARK.muted : PALETTE_LIGHT.muted),
        ink: readCssTokenRgb(root, '--ink', isDark ? PALETTE_DARK.ink : PALETTE_LIGHT.ink),
        primary: readCssTokenRgb(root, '--primary', PALETTE_LIGHT.primary),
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
      autoRippleTimer = 2.6 + Math.random() * 2
    }

    const onPointerLeave = () => {
      targetPointerActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      if (motionQuery.matches) return
      const [gx, gy] = toNdcCoords(event.clientX, event.clientY)
      spawnRipple(gx, gy)
      autoRippleTimer = 4.2 + Math.random() * 3.2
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
