import { type RefObject, useEffect, useRef } from 'react'
import styles from './HeroKineticCanvas.module.css'
import { compileProgram, computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

/* -------------------------------------------------------------------------- */
/*  Pass 1: Domain-warped fluid silk terrain + analytical anti-aliased lines  */
/* -------------------------------------------------------------------------- */

const terrainVertexShader = `
  precision highp float;
  attribute vec2 a_pos;
  varying vec2 v_ndc;

  void main() {
    v_ndc = a_pos;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`

const terrainFragmentShader = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec4 u_trail[10];
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec2 u_anchor0;
  uniform vec2 u_anchor1;
  uniform vec2 u_anchor2;
  uniform vec3 u_anchorWeights;
  uniform float u_light;
  uniform vec3 u_ground;
  uniform vec3 u_surface;
  uniform vec3 u_raised;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;
  uniform vec3 u_primaryHover;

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

  float fbm2(vec2 p) {
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    float val = 0.0;
    float amp = 0.54;
    val += amp * snoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
    val += amp * snoise(p);
    return val;
  }

  float fbm3(vec2 p) {
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    float val = 0.0;
    float amp = 0.52;
    val += amp * snoise(p);
    p = rot * p * 2.02 + vec2(11.3, 23.9);
    amp *= 0.5;
    val += amp * snoise(p);
    p = rot * p * 2.04 + vec2(29.7, 7.1);
    amp *= 0.5;
    val += amp * snoise(p);
    return val;
  }

  float ripplePulse(vec2 st, float aspect, vec3 rip, out vec2 pushDir, out float energyOut) {
    pushDir = vec2(0.0);
    energyOut = 0.0;
    if (rip.z < 0.0 || rip.z > 2.65) return 0.0;
    vec2 diff = st - vec2(rip.x * aspect, rip.y);
    float d = length(diff);
    float radius = rip.z * 0.96;
    float band = exp(-pow((d - radius) / 0.11, 2.0));
    float fade = 1.0 - smoothstep(0.35, 2.6, rip.z);
    energyOut = band * fade;
    pushDir = diff / max(0.001, d);
    return energyOut * sin((d - radius) * 20.0);
  }

  float evalSilkSurface(vec2 st, vec2 ndc, float baseWeight, float t) {
    vec2 flow = vec2(0.11, 0.072) * (t * 0.68);
    vec2 p = st * 1.15 - flow;
    vec2 q = vec2(
      fbm2(p + vec2(0.0, 0.0)),
      fbm2(p + vec2(5.2, 1.3))
    );
    vec2 r = vec2(
      fbm2(p + 2.3 * q + vec2(1.7, 9.2) - flow * 0.45),
      fbm2(p + 2.3 * q + vec2(8.3, 2.8) + flow * 0.30)
    );
    float silk = fbm3(p + 2.05 * r);

    // Base momentum slope (bottom-left -> top-right)
    float baseField = silk * 0.42 + (ndc.x * 0.46 + ndc.y * 0.34) * 0.14;

    // Metric 0: dual-frame alternating rhythm harmonics
    float pLeft = exp(-pow((ndc.x + 0.36) * 2.3, 2.0)) * (0.5 + 0.5 * sin(t * 2.1 + st.y * 2.2));
    float pRight = exp(-pow((ndc.x - 0.36) * 2.3, 2.0)) * (0.5 + 0.5 * cos(t * 2.1 - st.y * 2.2));
    float exField = silk * 0.30 + (pLeft + pRight) * 0.24;

    // Metric 1: progressive 4-8 week overload with deload trough
    float u = clamp((ndc.x + 1.0) * 0.5, 0.0, 1.0);
    float ramp = smoothstep(0.08, 0.72, u) * 0.32 - smoothstep(0.70, 0.96, u) * 0.22;
    float microSteps = sin(u * 18.85 - t * 1.05) * 0.04;
    float mesoField = silk * 0.28 + ramp + microSteps;

    // Metric 2: damped TDEE calibration converging toward equilibrium band
    float damping = mix(1.0, 0.18, smoothstep(0.06, 0.90, u));
    float osc = sin(ndc.x * 5.0 - t * 1.55 + st.y * 1.3) * 0.20 * damping;
    float eqBand = exp(-pow((ndc.y + 0.18) * 2.6, 2.0)) * smoothstep(0.2, 0.9, u) * 0.22;
    float tdeeField = silk * 0.26 + osc + eqBand;

    return
      baseField * baseWeight +
      exField * u_anchorWeights.x +
      mesoField * u_anchorWeights.y +
      tdeeField * u_anchorWeights.z;
  }

  void main() {
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    vec2 st0 = vec2(v_ndc.x * aspect, v_ndc.y);
    st0 += vec2(
      u_pointer.x * 0.042 * u_pointerActive,
      -u_scroll * 0.22 - u_pointer.y * 0.032 * u_pointerActive
    );

    float wakeEnergy = 0.0;
    vec2 warpedSt = st0;

    // 10-node directional pointer velocity trail advection & micro-vortex
    for (int i = 0; i < 10; i++) {
      vec4 tr = u_trail[i];
      if (tr.z > 0.006) {
        vec2 diff = warpedSt - vec2(tr.x * aspect, tr.y);
        float d2 = dot(diff, diff);
        float falloff = tr.z * exp(-d2 * 13.5);
        vec2 dir = vec2(cos(tr.w), sin(tr.w));
        vec2 perp = vec2(-dir.y, dir.x);
        warpedSt -= (dir * 0.13 + perp * sin(d2 * 16.0 - u_time * 3.2) * 0.055) * falloff;
        wakeEnergy += falloff * 0.65;
      }
    }

    // Active pointer magnetic displacement
    vec2 pDiff = warpedSt - vec2(u_pointer.x * aspect, u_pointer.y);
    float pDist = length(pDiff);
    float pInfl = u_pointerActive * exp(-pDist * pDist * 7.0);
    warpedSt -= (pDiff / max(0.001, pDist)) * pInfl * (0.055 + 0.075 * u_pointerVel);
    wakeEnergy += pInfl * (0.40 + 0.60 * u_pointerVel);

    // Three concurrent click/tap radial shockwaves
    vec2 rDir0, rDir1, rDir2;
    float rEn0, rEn1, rEn2;
    float rWave0 = ripplePulse(warpedSt, aspect, u_ripple0, rDir0, rEn0);
    float rWave1 = ripplePulse(warpedSt, aspect, u_ripple1, rDir1, rEn1);
    float rWave2 = ripplePulse(warpedSt, aspect, u_ripple2, rDir2, rEn2);
    warpedSt -= (rDir0 * rEn0 + rDir1 * rEn1 + rDir2 * rEn2) * 0.095;
    float rippleEnergy = rEn0 + rEn1 + rEn2;
    float rippleHeight = (rWave0 + rWave1 + rWave2) * 0.14 + rippleEnergy * 0.16;

    // KPI metric spatial anchors
    vec2 a0Diff = st0 - vec2(u_anchor0.x * aspect, u_anchor0.y);
    vec2 a1Diff = st0 - vec2(u_anchor1.x * aspect, u_anchor1.y);
    vec2 a2Diff = st0 - vec2(u_anchor2.x * aspect, u_anchor2.y);
    float a0 = exp(-dot(a0Diff, a0Diff) * 14.0);
    float a1 = exp(-dot(a1Diff, a1Diff) * 14.0);
    float a2 = exp(-dot(a2Diff, a2Diff) * 14.0);
    float ambientAnchor = (a0 + a1 + a2) * (0.28 + 0.10 * sin(u_time * 1.4));
    float activeAnchor = a0 * u_anchorWeights.x + a1 * u_anchorWeights.y + a2 * u_anchorWeights.z;

    float baseWeight = max(0.0, 1.0 - (u_anchorWeights.x + u_anchorWeights.y + u_anchorWeights.z));

    vec2 pxStep = vec2(2.0 * aspect, 2.0) / max(vec2(1.0), u_resolution);
    float hBase = evalSilkSurface(warpedSt, v_ndc, baseWeight, u_time);
    float hDx = evalSilkSurface(warpedSt + vec2(pxStep.x, 0.0), v_ndc + vec2(pxStep.x / aspect, 0.0), baseWeight, u_time);
    float hDy = evalSilkSurface(warpedSt + vec2(0.0, pxStep.y), v_ndc + vec2(0.0, pxStep.y), baseWeight, u_time);

    float extraH = rippleHeight + wakeEnergy * 0.14 + ambientAnchor * 0.05 + activeAnchor * 0.22;
    float h = hBase + extraH;
    float hx = hDx + extraH;
    float hy = hDy + extraH;

    // 3D silk relief normal & lighting
    vec3 N = normalize(vec3((h - hx) * 2.1, (h - hy) * 2.1, 0.044));
    vec3 L = normalize(vec3(-0.42, 0.68, 0.60));
    float diff = clamp(dot(N, L), 0.0, 1.0);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(N, H), 0.0), 16.0);
    float fresnel = pow(1.0 - max(N.z, 0.0), 2.2);

    // Analytical screen-space anti-aliased topographic contour isolines
    float contourFreq = 11.5;
    float phase = h * contourFreq;
    float gradMag = max(0.0006, length(vec2(hx - h, hy - h)) * contourFreq);
    float distFine = abs(fract(phase - 0.5) - 0.5) / gradMag;
    float fineLine = 1.0 - smoothstep(0.42, 1.42, distFine);

    float majorPhase = phase / 3.0;
    float distMajor = abs(fract(majorPhase - 0.5) - 0.5) / (gradMag / 3.0);
    float majorLine = 1.0 - smoothstep(0.55, 1.65, distMajor);

    // Hero calm zone for razor-sharp headline legibility
    vec2 calmDelta = vec2(v_ndc.x / 0.66, (v_ndc.y - 0.15) / 0.46);
    float calmMask = 1.0 - 0.66 * exp(-dot(calmDelta, calmDelta));

    // Seamless vertical fade into header / marquee
    float vEdge = smoothstep(-1.0, -0.72, v_ndc.y) * (1.0 - smoothstep(0.68, 1.0, v_ndc.y));

    float crestEnergy = smoothstep(0.14, 0.42, hBase);
    float kineticEnergy = clamp(
      crestEnergy * 0.48 +
      wakeEnergy * 0.85 +
      rippleEnergy * 1.15 +
      activeAnchor * 0.95 +
      u_boost * 0.25 * (crestEnergy + 0.2),
      0.0,
      1.0
    );

    // Dual-theme silk body & contour palette
    vec3 silkColor;
    vec3 neutralContour;
    float bodyMix;
    float lineAlpha;

    if (u_light > 0.5) {
      vec3 trough = mix(u_ground, u_raised, 0.55);
      vec3 ridge = mix(u_ground, u_surface, 0.92);
      silkColor = mix(trough, ridge, smoothstep(0.25, 0.88, diff) + spec * 0.35);
      silkColor = mix(silkColor, u_primaryHover, fresnel * kineticEnergy * 0.24);
      neutralContour = mix(u_muted, u_ink, 0.22);
      bodyMix = 0.78;
      lineAlpha = (fineLine * 0.10 + majorLine * 0.14) * calmMask;
    } else {
      vec3 trough = u_ground;
      vec3 ridge = mix(u_surface, u_raised, 0.48);
      silkColor = mix(trough, ridge, smoothstep(0.28, 0.92, diff) * 0.75 + spec * 0.42);
      silkColor = mix(silkColor, u_primary, fresnel * kineticEnergy * 0.36);
      neutralContour = mix(u_muted, u_surface, 0.32);
      bodyMix = 0.88;
      lineAlpha = (fineLine * 0.13 + majorLine * 0.20) * calmMask;
    }

    float orangeMix = smoothstep(0.26, 0.86, kineticEnergy);
    vec3 contourColor = mix(neutralContour, mix(u_primary, u_primaryHover, spec + kineticEnergy * 0.3), orangeMix);
    float contourBoostAlpha = mix(1.0, 2.35, orangeMix);

    vec3 outColor = mix(silkColor, contourColor, clamp(lineAlpha * contourBoostAlpha, 0.0, 0.88));
    // Softly blend toward u_ground at extreme top/bottom so header and marquee stay crisp
    outColor = mix(u_ground, outColor, vEdge * bodyMix + clamp(lineAlpha * contourBoostAlpha, 0.0, 0.55) * vEdge);

    gl_FragColor = vec4(outColor, vEdge);
  }
`

/* -------------------------------------------------------------------------- */
/*  Pass 2: 3D Flowing Kinetic Ribbons (single batched TRIANGLE_STRIP)        */
/* -------------------------------------------------------------------------- */

const ribbonVertexShader = `
  precision highp float;

  attribute vec4 a_ribbon; // (u, side, ribbonNorm, seed)

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec4 u_trail[6];
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec2 u_anchor0;
  uniform vec2 u_anchor1;
  uniform vec2 u_anchor2;
  uniform vec3 u_anchorWeights;

  varying float v_u;
  varying float v_side;
  varying float v_ribbonNorm;
  varying float v_seed;
  varying float v_energy;
  varying float v_isBg;
  varying vec2 v_ndc;

  vec3 evalRibbonCurve(
    float u,
    float rNorm,
    float seed,
    float aspect,
    out float localEnergy
  ) {
    float isBg = step(0.60, rNorm);
    float t = u_time * (0.48 + u_boost * 0.28);

    // Sweep bottom-left -> top-right with athletic S-arch
    float x = mix(-1.28, 1.28, u);
    float laneSpread = (rNorm - 0.5) * 1.18;
    float climb = (u - 0.5) * 0.56;
    float waveA = sin(u * 4.4 + seed * 6.28318 - t * (0.85 + 0.35 * sin(seed * 9.0))) * (0.14 + isBg * 0.07);
    float waveB = cos(u * 6.8 - t * 1.1 + rNorm * 8.0) * 0.048;

    // Gentle arch away from top-center headline, grazing lower KPI stage
    float centerArch = -exp(-pow((u - 0.5) * 2.5, 2.0)) * 0.14 * (1.0 - rNorm * 0.5);
    float y = climb + laneSpread * 0.68 + waveA + waveB + centerArch - u_scroll * 0.22;
    float z = 0.18 * sin(u * 3.8 + seed * 4.5 - t * 0.7) + isBg * 0.55;

    // KPI metric harmonic modulation
    float exMod = sin(u * 12.56 - u_time * 2.4 + seed * 3.0) * 0.065;
    float mesoMod = smoothstep(0.15, 0.75, u) * 0.12 - smoothstep(0.75, 0.96, u) * 0.16;
    float tdeeMod = mix(y, -0.22 + sin(u * 8.0 - u_time * 1.8) * 0.04, 0.42) - y;

    y += exMod * u_anchorWeights.x + mesoMod * u_anchorWeights.y + tdeeMod * u_anchorWeights.z;

    // Pull closer toward active KPI anchor in lower strip
    vec2 activePos =
      u_anchor0 * u_anchorWeights.x +
      u_anchor1 * u_anchorWeights.y +
      u_anchor2 * u_anchorWeights.z;
    float activeSum = min(1.0, u_anchorWeights.x + u_anchorWeights.y + u_anchorWeights.z);
    if (activeSum > 0.01) {
      float dxA = (x - activePos.x) * aspect;
      float dyA = y - activePos.y;
      float attr = exp(-(dxA * dxA + dyA * dyA) * 3.2) * activeSum;
      y = mix(y, activePos.y, attr * 0.32);
      z -= attr * 0.14;
    }

    vec2 st = vec2(x * aspect, y);
    float wake = 0.0;

    // Pointer magnetic push
    if (u_pointerActive > 0.01) {
      vec2 pd = st - vec2(u_pointer.x * aspect, u_pointer.y);
      float pd2 = dot(pd, pd);
      float pForce = u_pointerActive * exp(-pd2 * 6.0);
      vec2 pNorm = pd / max(0.02, sqrt(pd2));
      x += (pNorm.x / aspect) * pForce * (0.06 + 0.08 * u_pointerVel);
      y += pNorm.y * pForce * (0.06 + 0.08 * u_pointerVel);
      z -= pForce * 0.12;
      wake += pForce * (0.55 + 0.45 * u_pointerVel);
    }

    // First 6 trail nodes bend ribbons with lingering fluid momentum
    for (int i = 0; i < 6; i++) {
      vec4 tr = u_trail[i];
      if (tr.z > 0.01) {
        vec2 td = st - vec2(tr.x * aspect, tr.y);
        float td2 = dot(td, td);
        float tForce = tr.z * exp(-td2 * 9.5);
        vec2 dir = vec2(cos(tr.w), sin(tr.w));
        vec2 perp = vec2(-dir.y, dir.x);
        x += ((dir.x * 0.05 + perp.x * 0.07 * sin(seed * 12.0)) / aspect) * tForce;
        y += (dir.y * 0.05 + perp.y * 0.07 * sin(seed * 12.0)) * tForce;
        wake += tForce * 0.42;
      }
    }

    // Concurrent shockwave ripples
    float ripEnergy = 0.0;
    for (int j = 0; j < 3; j++) {
      vec3 rip = j == 0 ? u_ripple0 : (j == 1 ? u_ripple1 : u_ripple2);
      if (rip.z >= 0.0 && rip.z <= 2.6) {
        vec2 rd = st - vec2(rip.x * aspect, rip.y);
        float dist = length(rd);
        float radius = rip.z * 0.96;
        float band = exp(-pow((dist - radius) / 0.12, 2.0)) * (1.0 - smoothstep(0.35, 2.55, rip.z));
        vec2 rDir = rd / max(0.002, dist);
        y += rDir.y * band * 0.095;
        x += (rDir.x / aspect) * band * 0.075;
        z -= band * 0.16;
        ripEnergy += band;
      }
    }

    localEnergy = clamp(wake + ripEnergy * 1.25 + activeSum * 0.45, 0.0, 1.0);
    return vec3(x, y, z);
  }

  void main() {
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    float u = a_ribbon.x;
    float side = a_ribbon.y;
    float rNorm = a_ribbon.z;
    float seed = a_ribbon.w;
    float isBg = step(0.60, rNorm);

    float e0, e1;
    vec3 pos0 = evalRibbonCurve(u, rNorm, seed, aspect, e0);
    vec3 pos1 = evalRibbonCurve(min(1.0, u + 0.014), rNorm, seed, aspect, e1);

    // Project with subtle 3D perspective
    float persp0 = 1.0 / (1.0 + pos0.z * 0.35);
    float persp1 = 1.0 / (1.0 + pos1.z * 0.35);
    vec2 p0 = pos0.xy * persp0;
    vec2 p1 = pos1.xy * persp1;

    // Compute screen-space perpendicular normal in aspect-corrected space
    vec2 dirAspect = vec2((p1.x - p0.x) * aspect, p1.y - p0.y);
    vec2 tang = dirAspect / max(0.0001, length(dirAspect));
    vec2 normAspect = vec2(-tang.y, tang.x);

    float taper = sin(u * 3.14159265);
    float baseWidth = isBg > 0.5
      ? mix(0.020, 0.036, fract(seed * 3.7))
      : mix(0.0042, 0.0095, fract(seed * 5.3));
    float halfWidth = baseWidth * taper * (1.0 + e0 * 0.45 + u_boost * 0.22);

    vec2 offsetNdc = vec2(normAspect.x / aspect, normAspect.y) * (side * halfWidth);
    vec2 finalNdc = p0 + offsetNdc;

    v_u = u;
    v_side = side;
    v_ribbonNorm = rNorm;
    v_seed = seed;
    v_energy = e0;
    v_isBg = isBg;
    v_ndc = finalNdc;

    gl_Position = vec4(finalNdc, 0.0, 1.0);
  }
`

const ribbonFragmentShader = `
  precision highp float;

  uniform float u_time;
  uniform float u_boost;
  uniform float u_light;
  uniform vec3 u_surface;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;
  uniform vec3 u_primaryHover;

  varying float v_u;
  varying float v_side;
  varying float v_ribbonNorm;
  varying float v_seed;
  varying float v_energy;
  varying float v_isBg;
  varying vec2 v_ndc;

  void main() {
    float absSide = abs(v_side);
    float edgeFeather = v_isBg > 0.5
      ? (1.0 - smoothstep(0.0, 1.0, absSide))
      : (1.0 - smoothstep(0.28, 1.0, absSide));

    float endFade = smoothstep(0.0, 0.09, v_u) * (1.0 - smoothstep(0.91, 1.0, v_u));

    // Traveling kinetic light pulse along each ribbon
    float pulseSpeed = 0.24 + u_boost * 0.36 + v_seed * 0.08;
    float pulsePhase = fract(v_u * 1.15 - u_time * pulseSpeed + v_seed * 2.13);
    float pulseTail = 0.32 + u_boost * 0.16;
    float pulse = smoothstep(0.0, 0.09, pulsePhase) * (1.0 - smoothstep(0.09, pulseTail, pulsePhase));

    // Calm zone softening around centered hero heading
    vec2 calmDelta = vec2(v_ndc.x / 0.68, (v_ndc.y - 0.16) / 0.44);
    float calm = 1.0 - 0.62 * exp(-dot(calmDelta, calmDelta));

    float orangeMix = clamp(pulse * 0.92 + v_energy * 0.78, 0.0, 1.0);
    vec3 neutralCol = u_light > 0.5
      ? mix(u_muted, u_ink, 0.25)
      : mix(u_muted, u_surface, 0.38);
    vec3 accentCol = mix(u_primary, u_primaryHover, pulse * 0.55 + (1.0 - absSide) * 0.25);
    vec3 col = mix(neutralCol, accentCol, smoothstep(0.18, 0.78, orangeMix));

    float baseAlpha = v_isBg > 0.5
      ? (u_light > 0.5 ? 0.085 : 0.13)
      : (u_light > 0.5 ? 0.20 : 0.28);
    float pulseAlpha = v_isBg > 0.5 ? 0.18 : (0.52 + u_boost * 0.18);
    float alpha = (baseAlpha + orangeMix * pulseAlpha) * edgeFeather * endFade * calm;

    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

/* -------------------------------------------------------------------------- */
/*  Pass 3: Non-grid curl-flow depth motes                                    */
/* -------------------------------------------------------------------------- */

const moteVertexShader = `
  precision highp float;

  attribute vec4 a_mote; // (initX, initY, depth, phase)

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_boost;
  uniform float u_scroll;
  uniform vec2 u_pointer;
  uniform float u_pointerActive;
  uniform float u_pointerVel;
  uniform vec4 u_trail[6];
  uniform vec3 u_ripple0;
  uniform vec3 u_ripple1;
  uniform vec3 u_ripple2;
  uniform vec2 u_anchor0;
  uniform vec2 u_anchor1;
  uniform vec2 u_anchor2;
  uniform vec3 u_anchorWeights;

  varying float v_energy;
  varying float v_depth;
  varying float v_wrapFade;
  varying vec2 v_ndc;

  void main() {
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    float depth = a_mote.z;
    float phase = a_mote.w;
    float speed = (0.045 + depth * 0.055) * (1.0 + u_boost * 0.55);

    // Seamless diagonal flow wrap (bottom-left -> top-right)
    vec2 drift = vec2(0.85, 0.58) * (u_time * speed);
    vec2 base = mod(a_mote.xy + drift + vec2(1.22, 1.15), vec2(2.44, 2.30)) - vec2(1.22, 1.15);

    float wrapFade =
      smoothstep(1.21, 0.92, abs(base.x)) *
      smoothstep(1.14, 0.84, abs(base.y));

    // Organic curl-like non-periodic deflection
    float swirlX = sin(base.y * 3.1 + u_time * 0.65 + phase) * 0.065;
    float swirlY = cos(base.x * 2.6 - u_time * 0.55 + phase * 1.4) * 0.055 - u_scroll * 0.18;
    vec2 pos = base + vec2(swirlX / aspect, swirlY);

    vec2 st = vec2(pos.x * aspect, pos.y);
    float wake = 0.0;

    if (u_pointerActive > 0.01) {
      vec2 pd = st - vec2(u_pointer.x * aspect, u_pointer.y);
      float pd2 = dot(pd, pd);
      float infl = u_pointerActive * exp(-pd2 * 6.5);
      vec2 tang = vec2(-pd.y, pd.x) / max(0.02, sqrt(pd2));
      pos += vec2(tang.x / aspect, tang.y) * infl * (0.04 + 0.06 * u_pointerVel);
      wake += infl * (0.5 + 0.5 * u_pointerVel);
    }

    for (int i = 0; i < 6; i++) {
      vec4 tr = u_trail[i];
      if (tr.z > 0.01) {
        vec2 td = st - vec2(tr.x * aspect, tr.y);
        float td2 = dot(td, td);
        float infl = tr.z * exp(-td2 * 11.0);
        vec2 dir = vec2(cos(tr.w), sin(tr.w));
        pos += vec2(dir.x / aspect, dir.y) * infl * 0.05;
        wake += infl * 0.45;
      }
    }

    float ripEn = 0.0;
    for (int j = 0; j < 3; j++) {
      vec3 rip = j == 0 ? u_ripple0 : (j == 1 ? u_ripple1 : u_ripple2);
      if (rip.z >= 0.0 && rip.z <= 2.6) {
        vec2 rd = st - vec2(rip.x * aspect, rip.y);
        float d = length(rd);
        float radius = rip.z * 0.96;
        float band = exp(-pow((d - radius) / 0.11, 2.0)) * (1.0 - smoothstep(0.35, 2.55, rip.z));
        pos += vec2(rd.x / aspect, rd.y) / max(0.01, d) * band * 0.045;
        ripEn += band;
      }
    }

    vec2 a0d = st - vec2(u_anchor0.x * aspect, u_anchor0.y);
    vec2 a1d = st - vec2(u_anchor1.x * aspect, u_anchor1.y);
    vec2 a2d = st - vec2(u_anchor2.x * aspect, u_anchor2.y);
    float activeAnc =
      exp(-dot(a0d, a0d) * 12.0) * u_anchorWeights.x +
      exp(-dot(a1d, a1d) * 12.0) * u_anchorWeights.y +
      exp(-dot(a2d, a2d) * 12.0) * u_anchorWeights.z;

    float pulse = 0.5 + 0.5 * sin(u_time * 1.8 + phase * 3.1);
    v_energy = clamp(wake + ripEn * 1.2 + activeAnc * 0.9 + pulse * 0.22 + u_boost * 0.25, 0.0, 1.0);
    v_depth = depth;
    v_wrapFade = wrapFade;
    v_ndc = pos;

    float dprScale = clamp(u_resolution.y / 840.0, 0.72, 1.55);
    float bokehSize = mix(2.2, 6.2, depth) + v_energy * 2.6;
    gl_PointSize = bokehSize * dprScale;
    gl_Position = vec4(pos, 0.0, 1.0);
  }
`

const moteFragmentShader = `
  precision highp float;

  uniform float u_light;
  uniform vec3 u_surface;
  uniform vec3 u_muted;
  uniform vec3 u_ink;
  uniform vec3 u_primary;
  uniform vec3 u_primaryHover;

  varying float v_energy;
  varying float v_depth;
  varying float v_wrapFade;
  varying vec2 v_ndc;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;

    // Near/far motes get softer bokeh edges, mid-plane motes stay crisp
    float softness = mix(0.24, 0.04, abs(v_depth - 0.55) * 1.4);
    float disc = 1.0 - smoothstep(softness, 0.5, d);

    vec2 calmDelta = vec2(v_ndc.x / 0.66, (v_ndc.y - 0.16) / 0.44);
    float calm = 1.0 - 0.62 * exp(-dot(calmDelta, calmDelta));

    vec3 neutralCol = u_light > 0.5
      ? mix(u_muted, u_ink, 0.28)
      : mix(u_muted, u_surface, 0.35);
    vec3 warmCol = mix(u_primary, u_primaryHover, 1.0 - smoothstep(0.0, 0.28, d));
    float orangeMix = smoothstep(0.32, 0.85, v_energy);
    vec3 col = mix(neutralCol, warmCol, orangeMix);

    float depthAlpha = mix(0.28, 0.72, 1.0 - abs(v_depth - 0.55));
    float baseAlpha = u_light > 0.5 ? 0.32 : 0.44;
    float alpha = mix(baseAlpha, 0.86, orangeMix) * disc * depthAlpha * v_wrapFade * calm;

    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

/* -------------------------------------------------------------------------- */
/*  Geometry Builders (Zero runtime allocations inside RAF loop)              */
/* -------------------------------------------------------------------------- */

const TRAIL_COUNT = 10
const RIBBON_COUNT = 16
const RIBBON_SEGS = 68
const MOTE_COUNT = 200

const DEFAULT_ANCHORS: [number, number][] = [
  [-0.42, -0.58],
  [0.0, -0.58],
  [0.42, -0.58],
]

function halton(index: number, base: number): number {
  let result = 0
  let f = 1 / base
  let i = index
  while (i > 0) {
    result += f * (i % base)
    i = Math.floor(i / base)
    f /= base
  }
  return result
}

function buildRibbonGeometry(): { data: Float32Array; vertexCount: number } {
  const vertsPerRibbon = (RIBBON_SEGS + 1) * 2
  const degens = (RIBBON_COUNT - 1) * 2
  const vertexCount = RIBBON_COUNT * vertsPerRibbon + degens
  const data = new Float32Array(vertexCount * 4)

  let offset = 0
  const pushVertex = (u: number, side: number, rNorm: number, seed: number) => {
    data[offset++] = u
    data[offset++] = side
    data[offset++] = rNorm
    data[offset++] = seed
  }

  for (let r = 0; r < RIBBON_COUNT; r++) {
    const rNorm = r / (RIBBON_COUNT - 1)
    const seed = (((r * 0.61803398875 + 0.13) % 1) + 1) % 1

    if (r > 0) {
      const prevRNorm = (r - 1) / (RIBBON_COUNT - 1)
      const prevSeed = ((((r - 1) * 0.61803398875 + 0.13) % 1) + 1) % 1
      pushVertex(1, 1, prevRNorm, prevSeed)
      pushVertex(0, -1, rNorm, seed)
    }

    for (let s = 0; s <= RIBBON_SEGS; s++) {
      const u = s / RIBBON_SEGS
      pushVertex(u, -1, rNorm, seed)
      pushVertex(u, 1, rNorm, seed)
    }
  }

  return { data, vertexCount }
}

function buildMoteGeometry(): Float32Array {
  const data = new Float32Array(MOTE_COUNT * 4)
  let offset = 0
  for (let i = 0; i < MOTE_COUNT; i++) {
    const hx = halton(i + 1, 2) * 2.44 - 1.22
    const hy = halton(i + 1, 3) * 2.3 - 1.15
    const depth = halton(i + 1, 5)
    const phase = halton(i + 1, 7) * Math.PI * 2
    data[offset++] = hx
    data[offset++] = hy
    data[offset++] = depth
    data[offset++] = phase
  }
  return data
}

type TerrainUniforms = {
  resolution: WebGLUniformLocation | null
  time: WebGLUniformLocation | null
  boost: WebGLUniformLocation | null
  scroll: WebGLUniformLocation | null
  pointer: WebGLUniformLocation | null
  pointerActive: WebGLUniformLocation | null
  pointerVel: WebGLUniformLocation | null
  trail: WebGLUniformLocation | null
  ripple0: WebGLUniformLocation | null
  ripple1: WebGLUniformLocation | null
  ripple2: WebGLUniformLocation | null
  anchor0: WebGLUniformLocation | null
  anchor1: WebGLUniformLocation | null
  anchor2: WebGLUniformLocation | null
  anchorWeights: WebGLUniformLocation | null
  light: WebGLUniformLocation | null
  ground: WebGLUniformLocation | null
  surface: WebGLUniformLocation | null
  raised: WebGLUniformLocation | null
  muted: WebGLUniformLocation | null
  ink: WebGLUniformLocation | null
  primary: WebGLUniformLocation | null
  primaryHover: WebGLUniformLocation | null
}

type RibbonUniforms = {
  resolution: WebGLUniformLocation | null
  time: WebGLUniformLocation | null
  boost: WebGLUniformLocation | null
  scroll: WebGLUniformLocation | null
  pointer: WebGLUniformLocation | null
  pointerActive: WebGLUniformLocation | null
  pointerVel: WebGLUniformLocation | null
  trail: WebGLUniformLocation | null
  ripple0: WebGLUniformLocation | null
  ripple1: WebGLUniformLocation | null
  ripple2: WebGLUniformLocation | null
  anchor0: WebGLUniformLocation | null
  anchor1: WebGLUniformLocation | null
  anchor2: WebGLUniformLocation | null
  anchorWeights: WebGLUniformLocation | null
  light: WebGLUniformLocation | null
  surface: WebGLUniformLocation | null
  muted: WebGLUniformLocation | null
  ink: WebGLUniformLocation | null
  primary: WebGLUniformLocation | null
  primaryHover: WebGLUniformLocation | null
}

type MoteUniforms = {
  resolution: WebGLUniformLocation | null
  time: WebGLUniformLocation | null
  boost: WebGLUniformLocation | null
  scroll: WebGLUniformLocation | null
  pointer: WebGLUniformLocation | null
  pointerActive: WebGLUniformLocation | null
  pointerVel: WebGLUniformLocation | null
  trail: WebGLUniformLocation | null
  ripple0: WebGLUniformLocation | null
  ripple1: WebGLUniformLocation | null
  ripple2: WebGLUniformLocation | null
  anchor0: WebGLUniformLocation | null
  anchor1: WebGLUniformLocation | null
  anchor2: WebGLUniformLocation | null
  anchorWeights: WebGLUniformLocation | null
  light: WebGLUniformLocation | null
  surface: WebGLUniformLocation | null
  muted: WebGLUniformLocation | null
  ink: WebGLUniformLocation | null
  primary: WebGLUniformLocation | null
  primaryHover: WebGLUniformLocation | null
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
    const backdrop = backdropRef.current
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!backdrop || !canvas || !stage) return

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!gl) return

    const terrainCompiled = compileProgram(gl, terrainVertexShader, terrainFragmentShader)
    const ribbonCompiled = compileProgram(gl, ribbonVertexShader, ribbonFragmentShader)
    const moteCompiled = compileProgram(gl, moteVertexShader, moteFragmentShader)
    if (!terrainCompiled || !ribbonCompiled || !moteCompiled) {
      terrainCompiled?.release()
      ribbonCompiled?.release()
      moteCompiled?.release()
      return
    }

    const terrainBuffer = gl.createBuffer()
    const ribbonBuffer = gl.createBuffer()
    const moteBuffer = gl.createBuffer()
    if (!terrainBuffer || !ribbonBuffer || !moteBuffer) {
      if (terrainBuffer) gl.deleteBuffer(terrainBuffer)
      if (ribbonBuffer) gl.deleteBuffer(ribbonBuffer)
      if (moteBuffer) gl.deleteBuffer(moteBuffer)
      terrainCompiled.release()
      ribbonCompiled.release()
      moteCompiled.release()
      return
    }

    // Upload static GPU geometries once
    gl.bindBuffer(gl.ARRAY_BUFFER, terrainBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

    const ribbonGeo = buildRibbonGeometry()
    gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, ribbonGeo.data, gl.STATIC_DRAW)

    const moteData = buildMoteGeometry()
    gl.bindBuffer(gl.ARRAY_BUFFER, moteBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, moteData, gl.STATIC_DRAW)

    const aTerrainPos = gl.getAttribLocation(terrainCompiled.program, 'a_pos')
    const aRibbon = gl.getAttribLocation(ribbonCompiled.program, 'a_ribbon')
    const aMote = gl.getAttribLocation(moteCompiled.program, 'a_mote')

    const terrainU: TerrainUniforms = {
      resolution: gl.getUniformLocation(terrainCompiled.program, 'u_resolution'),
      time: gl.getUniformLocation(terrainCompiled.program, 'u_time'),
      boost: gl.getUniformLocation(terrainCompiled.program, 'u_boost'),
      scroll: gl.getUniformLocation(terrainCompiled.program, 'u_scroll'),
      pointer: gl.getUniformLocation(terrainCompiled.program, 'u_pointer'),
      pointerActive: gl.getUniformLocation(terrainCompiled.program, 'u_pointerActive'),
      pointerVel: gl.getUniformLocation(terrainCompiled.program, 'u_pointerVel'),
      trail: gl.getUniformLocation(terrainCompiled.program, 'u_trail[0]'),
      ripple0: gl.getUniformLocation(terrainCompiled.program, 'u_ripple0'),
      ripple1: gl.getUniformLocation(terrainCompiled.program, 'u_ripple1'),
      ripple2: gl.getUniformLocation(terrainCompiled.program, 'u_ripple2'),
      anchor0: gl.getUniformLocation(terrainCompiled.program, 'u_anchor0'),
      anchor1: gl.getUniformLocation(terrainCompiled.program, 'u_anchor1'),
      anchor2: gl.getUniformLocation(terrainCompiled.program, 'u_anchor2'),
      anchorWeights: gl.getUniformLocation(terrainCompiled.program, 'u_anchorWeights'),
      light: gl.getUniformLocation(terrainCompiled.program, 'u_light'),
      ground: gl.getUniformLocation(terrainCompiled.program, 'u_ground'),
      surface: gl.getUniformLocation(terrainCompiled.program, 'u_surface'),
      raised: gl.getUniformLocation(terrainCompiled.program, 'u_raised'),
      muted: gl.getUniformLocation(terrainCompiled.program, 'u_muted'),
      ink: gl.getUniformLocation(terrainCompiled.program, 'u_ink'),
      primary: gl.getUniformLocation(terrainCompiled.program, 'u_primary'),
      primaryHover: gl.getUniformLocation(terrainCompiled.program, 'u_primaryHover'),
    }

    const ribbonU: RibbonUniforms = {
      resolution: gl.getUniformLocation(ribbonCompiled.program, 'u_resolution'),
      time: gl.getUniformLocation(ribbonCompiled.program, 'u_time'),
      boost: gl.getUniformLocation(ribbonCompiled.program, 'u_boost'),
      scroll: gl.getUniformLocation(ribbonCompiled.program, 'u_scroll'),
      pointer: gl.getUniformLocation(ribbonCompiled.program, 'u_pointer'),
      pointerActive: gl.getUniformLocation(ribbonCompiled.program, 'u_pointerActive'),
      pointerVel: gl.getUniformLocation(ribbonCompiled.program, 'u_pointerVel'),
      trail: gl.getUniformLocation(ribbonCompiled.program, 'u_trail[0]'),
      ripple0: gl.getUniformLocation(ribbonCompiled.program, 'u_ripple0'),
      ripple1: gl.getUniformLocation(ribbonCompiled.program, 'u_ripple1'),
      ripple2: gl.getUniformLocation(ribbonCompiled.program, 'u_ripple2'),
      anchor0: gl.getUniformLocation(ribbonCompiled.program, 'u_anchor0'),
      anchor1: gl.getUniformLocation(ribbonCompiled.program, 'u_anchor1'),
      anchor2: gl.getUniformLocation(ribbonCompiled.program, 'u_anchor2'),
      anchorWeights: gl.getUniformLocation(ribbonCompiled.program, 'u_anchorWeights'),
      light: gl.getUniformLocation(ribbonCompiled.program, 'u_light'),
      surface: gl.getUniformLocation(ribbonCompiled.program, 'u_surface'),
      muted: gl.getUniformLocation(ribbonCompiled.program, 'u_muted'),
      ink: gl.getUniformLocation(ribbonCompiled.program, 'u_ink'),
      primary: gl.getUniformLocation(ribbonCompiled.program, 'u_primary'),
      primaryHover: gl.getUniformLocation(ribbonCompiled.program, 'u_primaryHover'),
    }

    const moteU: MoteUniforms = {
      resolution: gl.getUniformLocation(moteCompiled.program, 'u_resolution'),
      time: gl.getUniformLocation(moteCompiled.program, 'u_time'),
      boost: gl.getUniformLocation(moteCompiled.program, 'u_boost'),
      scroll: gl.getUniformLocation(moteCompiled.program, 'u_scroll'),
      pointer: gl.getUniformLocation(moteCompiled.program, 'u_pointer'),
      pointerActive: gl.getUniformLocation(moteCompiled.program, 'u_pointerActive'),
      pointerVel: gl.getUniformLocation(moteCompiled.program, 'u_pointerVel'),
      trail: gl.getUniformLocation(moteCompiled.program, 'u_trail[0]'),
      ripple0: gl.getUniformLocation(moteCompiled.program, 'u_ripple0'),
      ripple1: gl.getUniformLocation(moteCompiled.program, 'u_ripple1'),
      ripple2: gl.getUniformLocation(moteCompiled.program, 'u_ripple2'),
      anchor0: gl.getUniformLocation(moteCompiled.program, 'u_anchor0'),
      anchor1: gl.getUniformLocation(moteCompiled.program, 'u_anchor1'),
      anchor2: gl.getUniformLocation(moteCompiled.program, 'u_anchor2'),
      anchorWeights: gl.getUniformLocation(moteCompiled.program, 'u_anchorWeights'),
      light: gl.getUniformLocation(moteCompiled.program, 'u_light'),
      surface: gl.getUniformLocation(moteCompiled.program, 'u_surface'),
      muted: gl.getUniformLocation(moteCompiled.program, 'u_muted'),
      ink: gl.getUniformLocation(moteCompiled.program, 'u_ink'),
      primary: gl.getUniformLocation(moteCompiled.program, 'u_primary'),
      primaryHover: gl.getUniformLocation(moteCompiled.program, 'u_primaryHover'),
    }

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = true
    let contextLost = false
    let previousTs = 0
    let simTime = 2.4
    let currentBoost = 0
    let scrollFactor = 0

    let targetPointerX = 0
    let targetPointerY = 0
    let pointerX = 0
    let pointerY = 0
    let pointerVelX = 0
    let pointerVelY = 0
    let pointerActive = 0
    let targetPointerActive = 0
    let pointerVel = 0

    // 10-node velocity trail: [ndcX, ndcY, energy, travelAngle]
    const trailData = new Float32Array(TRAIL_COUNT * 4)
    const trailView6 = trailData.subarray(0, 6 * 4)
    let trailHead = 0
    let trailEmitAccum = 0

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
      surface: Rgb
      raised: Rgb
      muted: Rgb
      ink: Rgb
      primary: Rgb
      primaryHover: Rgb
    } = {
      light: 1,
      ground: [0.95, 0.96, 0.97],
      surface: [1, 1, 1],
      raised: [0.92, 0.93, 0.95],
      muted: [0.33, 0.37, 0.42],
      ink: [0.09, 0.09, 0.11],
      primary: [0.95, 0.32, 0.13],
      primaryHover: [1, 0.41, 0.23],
    }

    const bindSharedUniforms = (
      u: TerrainUniforms | RibbonUniforms | MoteUniforms,
      width: number,
      height: number,
      trailUniformData: Float32Array,
    ) => {
      gl.uniform2f(u.resolution, width, height)
      gl.uniform1f(u.time, simTime)
      gl.uniform1f(u.boost, currentBoost)
      gl.uniform1f(u.scroll, scrollFactor)
      gl.uniform2f(u.pointer, pointerX, pointerY)
      gl.uniform1f(u.pointerActive, pointerActive)
      gl.uniform1f(u.pointerVel, pointerVel)
      gl.uniform4fv(u.trail, trailUniformData)
      gl.uniform3f(u.ripple0, ripples[0][0], ripples[0][1], ripples[0][2])
      gl.uniform3f(u.ripple1, ripples[1][0], ripples[1][1], ripples[1][2])
      gl.uniform3f(u.ripple2, ripples[2][0], ripples[2][1], ripples[2][2])
      gl.uniform2f(u.anchor0, anchors[0][0], anchors[0][1])
      gl.uniform2f(u.anchor1, anchors[1][0], anchors[1][1])
      gl.uniform2f(u.anchor2, anchors[2][0], anchors[2][1])
      gl.uniform3f(u.anchorWeights, anchorWeights[0], anchorWeights[1], anchorWeights[2])
      gl.uniform1f(u.light, palette.light)
      gl.uniform3f(u.surface, palette.surface[0], palette.surface[1], palette.surface[2])
      gl.uniform3f(u.muted, palette.muted[0], palette.muted[1], palette.muted[2])
      gl.uniform3f(u.ink, palette.ink[0], palette.ink[1], palette.ink[2])
      gl.uniform3f(u.primary, palette.primary[0], palette.primary[1], palette.primary[2])
      gl.uniform3f(
        u.primaryHover,
        palette.primaryHover[0],
        palette.primaryHover[1],
        palette.primaryHover[2],
      )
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
        simTime += dt * (1 + currentBoost * 0.72)

        // Spring-damped pointer follower
        const followRate = 1 - Math.exp(-dt * 11)
        const prevX = pointerX
        const prevY = pointerY
        pointerX += (targetPointerX - pointerX) * followRate
        pointerY += (targetPointerY - pointerY) * followRate
        pointerActive += (targetPointerActive - pointerActive) * (1 - Math.exp(-dt * 6.5))

        const vx = (pointerX - prevX) / Math.max(0.004, dt)
        const vy = (pointerY - prevY) / Math.max(0.004, dt)
        pointerVelX += (vx - pointerVelX) * 0.35
        pointerVelY += (vy - pointerVelY) * 0.35
        const speed = Math.hypot(pointerVelX, pointerVelY)
        pointerVel += (Math.min(1, speed * 0.65) - pointerVel) * (1 - Math.exp(-dt * 9))

        // Advect & exponentially decay existing trail nodes
        const decay = Math.exp(-dt * 1.65)
        for (let i = 0; i < TRAIL_COUNT; i++) {
          const base = i * 4
          const e = trailData[base + 2]
          if (e > 0.001) {
            const angle = trailData[base + 3]
            trailData[base] += Math.cos(angle) * dt * 0.055 * e
            trailData[base + 1] += Math.sin(angle) * dt * 0.055 * e
            trailData[base + 2] = e * decay
          } else {
            trailData[base + 2] = 0
          }
        }

        // Emit new directional trail node when moving
        trailEmitAccum += dt
        if (pointerActive > 0.15 && speed > 0.045 && trailEmitAccum >= 0.022) {
          trailEmitAccum = 0
          const base = trailHead * 4
          trailData[base] = pointerX
          trailData[base + 1] = pointerY
          trailData[base + 2] = Math.min(1, 0.25 + speed * 0.55)
          trailData[base + 3] = Math.atan2(pointerVelY, pointerVelX)
          trailHead = (trailHead + 1) % TRAIL_COUNT
        }

        for (let i = 0; i < ripples.length; i++) {
          if (ripples[i][2] >= 0) {
            ripples[i][2] += dt * 1.15
            if (ripples[i][2] > 2.65) ripples[i][2] = -1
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
        trailData.fill(0)
        for (let i = 0; i < ripples.length; i++) ripples[i][2] = -1
        const activeIdx = activeMetricRef.current
        anchorWeights[0] = activeIdx === 0 ? 1 : 0
        anchorWeights[1] = activeIdx === 1 ? 1 : 0
        anchorWeights[2] = activeIdx === 2 ? 1 : 0
      }

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      // Pass 1: Fluid domain-warped silk terrain & anti-aliased topographic contours
      gl.useProgram(terrainCompiled.program)
      bindSharedUniforms(terrainU, width, height, trailData)
      gl.uniform3f(terrainU.ground, palette.ground[0], palette.ground[1], palette.ground[2])
      gl.uniform3f(terrainU.raised, palette.raised[0], palette.raised[1], palette.raised[2])
      gl.bindBuffer(gl.ARRAY_BUFFER, terrainBuffer)
      if (aTerrainPos >= 0) {
        gl.enableVertexAttribArray(aTerrainPos)
        gl.vertexAttribPointer(aTerrainPos, 2, gl.FLOAT, false, 0, 0)
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (aTerrainPos >= 0) gl.disableVertexAttribArray(aTerrainPos)

      // Pass 2: 3D flowing kinetic ribbons
      gl.useProgram(ribbonCompiled.program)
      bindSharedUniforms(ribbonU, width, height, trailView6)
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer)
      if (aRibbon >= 0) {
        gl.enableVertexAttribArray(aRibbon)
        gl.vertexAttribPointer(aRibbon, 4, gl.FLOAT, false, 0, 0)
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, ribbonGeo.vertexCount)
      if (aRibbon >= 0) gl.disableVertexAttribArray(aRibbon)

      // Pass 3: Curl-flow depth bokeh motes
      gl.useProgram(moteCompiled.program)
      bindSharedUniforms(moteU, width, height, trailView6)
      gl.bindBuffer(gl.ARRAY_BUFFER, moteBuffer)
      if (aMote >= 0) {
        gl.enableVertexAttribArray(aMote)
        gl.vertexAttribPointer(aMote, 4, gl.FLOAT, false, 0, 0)
      }
      gl.drawArrays(gl.POINTS, 0, MOTE_COUNT)
      if (aMote >= 0) gl.disableVertexAttribArray(aMote)

      canvas.classList.add(styles.canvasReady)
      backdrop.classList.add(styles.backdropReady)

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
        ground: readCssTokenRgb(root, '--ground', isDark ? [0.05, 0.06, 0.07] : [0.95, 0.96, 0.97]),
        surface: readCssTokenRgb(root, '--surface', isDark ? [0.09, 0.1, 0.13] : [1, 1, 1]),
        raised: readCssTokenRgb(root, '--raised', isDark ? [0.13, 0.15, 0.2] : [0.92, 0.93, 0.95]),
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
      gl.deleteBuffer(terrainBuffer)
      gl.deleteBuffer(ribbonBuffer)
      gl.deleteBuffer(moteBuffer)
      terrainCompiled.release()
      ribbonCompiled.release()
      moteCompiled.release()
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
