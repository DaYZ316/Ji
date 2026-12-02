import { useEffect, useRef } from 'react'
import type * as THREE from 'three'
import styles from './ExerciseStageCanvas.module.css'
import { computeCanvasDpr, readCssTokenRgb, type Rgb } from './webglUtils'

export type ExerciseStageItem = {
  id: string
  name: string
  category: string
  muscle: string
  equipment: string
  frame0: string
  frame1: string
}

export type ExerciseStageCanvasProps = {
  items: readonly ExerciseStageItem[]
  visibleIds: readonly string[]
  activeId: string
  revealed: boolean
  onSelect: (id: string) => void
  onReady?: () => void
}

const CARD_W = 2.94
const CARD_H = 2.74
const CARD_ASPECT = CARD_W / CARD_H
const PHOTO_RATIO = 1.5
// 3:2 photo sits at the top of the card; remaining bottom height is the solid surface cardBody.
const PHOTO_HEIGHT_FRAC = CARD_W / PHOTO_RATIO / CARD_H
const PHOTO_BOTTOM_UV = 1 - PHOTO_HEIGHT_FRAC
const FLOOR_Y = -1.62

const cardVertexShader = `
  uniform float uVelocity;
  uniform float uMorphPulse;
  uniform vec2 uPulseOrigin;
  uniform float uHover;
  uniform vec2 uPointerUv;
  uniform float uCurve;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Subtle architectural stadium arc curvature
    float cx = uv.x - 0.5;
    pos.z -= (cx * cx) * uCurve;

    // Velocity-driven elastic ribbon flex during orbit drag/snap
    pos.z += cx * uVelocity * 0.34;
    pos.x += (uv.y - 0.5) * uVelocity * 0.05;

    // Subtle kinetic ripple when switching between start and peak poses
    if (uMorphPulse > 0.001) {
      float d = length((uv - uPulseOrigin) * vec2(1.073, 1.0));
      float wave = sin(d * 22.0 - (1.0 - uMorphPulse) * 15.0);
      float env = exp(-d * 4.4) * uMorphPulse;
      pos.z += wave * env * 0.065;
    }

    // Gentle magnetic lift toward cursor on desktop hover
    if (uHover > 0.001) {
      float hd = length((uv - uPointerUv) * vec2(1.073, 1.0));
      pos.z += exp(-hd * hd * 6.0) * uHover * 0.048;
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const cardFragmentShader = `
  precision highp float;

  uniform sampler2D uTex0;
  uniform sampler2D uTex1;
  uniform sampler2D uBodyTex;
  uniform sampler2D uBadgeTex;
  uniform float uTex0Ready;
  uniform float uTex1Ready;
  uniform float uAspect0;
  uniform float uAspect1;
  uniform float uCardAspect;
  uniform float uPhotoBottom;
  uniform float uBadgeWidth;
  uniform float uPose;
  uniform float uFocus;
  uniform float uAlpha;
  uniform float uHover;
  uniform vec2 uPointerUv;
  uniform float uLight;
  uniform vec3 uPrimary;
  uniform vec3 uGround;
  uniform vec3 uSurface;
  uniform vec3 uInk;
  uniform vec3 uBorder;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, float imgAspect, float targetAspect) {
    vec2 res = uv;
    if (imgAspect > targetAspect) {
      float s = targetAspect / imgAspect;
      res.x = (uv.x - 0.5) * s + 0.5;
    } else if (imgAspect < targetAspect) {
      float s = imgAspect / targetAspect;
      res.y = (uv.y - 0.5) * s + 0.5;
    }
    return res;
  }

  float roundedBoxSdf(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  void main() {
    vec2 aspectScale = vec2(uCardAspect, 1.0);
    vec2 p = vUv * aspectScale;
    vec2 centered = (vUv - 0.5) * aspectScale;
    float cardSdf = roundedBoxSdf(centered, aspectScale * 0.5, 0.074);
    float cardMask = 1.0 - smoothstep(-0.004, 0.004, cardSdf);
    if (cardMask <= 0.002 || uAlpha <= 0.002) discard;

    // 1. Sample lower cardBody (title, primary muscle in brand-ink, divider, equipment)
    float bodyV = clamp(vUv.y / max(0.001, uPhotoBottom), 0.0, 1.0);
    vec3 bodyCol = texture2D(uBodyTex, vec2(vUv.x, bodyV)).rgb;

    // 2. Sample upper 3:2 exercise stage photo with dual-frame kinetic light-blade wipe
    float photoV = clamp((vUv.y - uPhotoBottom) / max(0.001, 1.0 - uPhotoBottom), 0.0, 1.0);
    vec2 photoUv = vec2(vUv.x, photoV);

    // Subtle 1.04x photo zoom on hover matching ExerciseCard
    float zoom = mix(1.0, 1.04, uHover);
    vec2 zoomedPhotoUv = (photoUv - 0.5) / zoom + 0.5;

    float sweep = photoUv.x * 0.84 + (1.0 - photoUv.y) * 0.16;
    float edge = mix(-0.12, 1.12, uPose);
    float wipe = smoothstep(edge + 0.055, edge - 0.055, sweep);

    float bladeDist = abs(sweep - edge);
    float motionBell = sin(clamp(uPose, 0.0, 1.0) * 3.14159265);
    float blade = exp(-pow(bladeDist / 0.052, 2.0)) * motionBell;

    vec2 uv0 = coverUv(zoomedPhotoUv + vec2(blade * 0.015, 0.0), uAspect0, 1.5);
    vec2 uv1 = coverUv(zoomedPhotoUv - vec2(blade * 0.015, 0.0), uAspect1, 1.5);

    vec3 col0 = uTex0Ready > 0.5 ? texture2D(uTex0, clamp(uv0, 0.0, 1.0)).rgb : uSurface;
    vec3 col1 = uTex1Ready > 0.5 ? texture2D(uTex1, clamp(uv1, 0.0, 1.0)).rgb : col0;
    vec3 photo = mix(col0, col1, wipe);
    photo = mix(photo, uPrimary, blade * 0.72);

    // 3. Bottom-left frosted category pill (mirrors .category in ExercisesPage.module.css)
    float pillPadX = 0.044 * uCardAspect;
    float pillPadY = 0.036;
    float catH = 0.086;
    float catW = clamp(uBadgeWidth, 0.14, 0.42);
    vec2 catCenter = vec2(pillPadX + catW * 0.5, uPhotoBottom + pillPadY + catH * 0.5);
    float catSdf = roundedBoxSdf(p - catCenter, vec2(catW, catH) * 0.5, catH * 0.5);
    float catMask = 1.0 - smoothstep(-0.003, 0.003, catSdf);
    if (catMask > 0.001) {
      vec3 tintBase = uLight > 0.5 ? uInk : uSurface;
      vec3 glintBase = uLight > 0.5 ? uSurface : uInk;
      vec3 pillFill = mix(photo, tintBase, 0.42);
      float pillBorder = smoothstep(-0.008, -0.002, catSdf) * catMask;
      pillFill = mix(pillFill, glintBase, pillBorder * 0.25);

      vec2 badgeLocal = (p - (catCenter - vec2(catW, catH) * 0.5)) / vec2(catW, catH);
      vec4 badgeSample = texture2D(uBadgeTex, clamp(badgeLocal, 0.0, 1.0));
      pillFill = mix(pillFill, badgeSample.rgb, badgeSample.a);
      photo = mix(photo, pillFill, catMask);
    }

    // 4. Bottom-right dual-segment frameRail pill (mirrors .frameRail in ExercisesPage.module.css)
    float railW = 0.168;
    float railH = 0.068;
    vec2 railCenter = vec2(uCardAspect - pillPadX - railW * 0.5, uPhotoBottom + pillPadY + railH * 0.5);
    float railSdf = roundedBoxSdf(p - railCenter, vec2(railW, railH) * 0.5, railH * 0.5);
    float railMask = 1.0 - smoothstep(-0.003, 0.003, railSdf);
    if (railMask > 0.001) {
      vec3 railCol = uSurface;
      float segH = 0.015;
      float segGap = 0.014;
      float w1 = mix(0.068, 0.038, uPose);
      float w2 = mix(0.038, 0.068, uPose);
      float totalSegW = w1 + segGap + w2;
      float leftX = railCenter.x - totalSegW * 0.5;

      vec2 seg1Center = vec2(leftX + w1 * 0.5, railCenter.y);
      float seg1Mask = 1.0 - smoothstep(-0.0025, 0.0025, roundedBoxSdf(p - seg1Center, vec2(w1, segH) * 0.5, segH * 0.5));
      vec3 seg1Col = mix(uPrimary, uBorder, uPose);

      vec2 seg2Center = vec2(leftX + w1 + segGap + w2 * 0.5, railCenter.y);
      float seg2Mask = 1.0 - smoothstep(-0.0025, 0.0025, roundedBoxSdf(p - seg2Center, vec2(w2, segH) * 0.5, segH * 0.5));
      vec3 seg2Col = mix(uBorder, uPrimary, uPose);

      railCol = mix(railCol, seg1Col, seg1Mask);
      railCol = mix(railCol, seg2Col, seg2Mask);
      photo = mix(photo, railCol, railMask);
    }

    // Combine photo area and cardBody cleanly
    float photoAreaMask = smoothstep(uPhotoBottom - 0.002, uPhotoBottom + 0.002, vUv.y);
    vec3 cardCol = mix(bodyCol, photo, photoAreaMask);

    // Gentle focus hierarchy: center card stays crisp, flanking cards recede softly into ground
    float dimAmount = (1.0 - uFocus) * (uLight > 0.5 ? 0.24 : 0.30);
    vec3 finalCol = mix(cardCol, uGround, dimAmount);

    // Precision 1px edge highlight tracking cursor on hovered card
    float rim = smoothstep(-0.011, -0.002, cardSdf) * (1.0 - smoothstep(-0.002, 0.004, cardSdf));
    float pointerSpot = exp(-length((vUv - uPointerUv) * aspectScale) * 2.4);
    float rimGlow = rim * uHover * (0.28 + pointerSpot * 0.72);
    finalCol = mix(finalCol, uPrimary, rimGlow * 0.85);

    float outAlpha = cardMask * uAlpha * mix(0.72, 1.0, uFocus);
    gl_FragColor = vec4(finalCol, outAlpha);
  }
`

const shadowVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const shadowFragmentShader = `
  precision highp float;
  uniform vec3 uInk;
  uniform vec3 uPrimary;
  uniform float uFocus;
  uniform float uAlpha;
  uniform float uLight;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.0, 1.85);
    float d = length(p);
    float soft = exp(-d * d * 7.5);
    vec3 tint = mix(uInk, uPrimary, uFocus * 0.18);
    float strength = (uLight > 0.5 ? 0.14 : 0.24) * mix(0.35, 1.0, uFocus);
    gl_FragColor = vec4(tint, soft * strength * uAlpha);
  }
`

type CardVisualState = {
  alpha: number
  scale: number
  slotAngle: number
  targetSlotAngle: number
  inFilter: boolean
  pose: number
  morphPulse: number
  pulseOriginX: number
  pulseOriginY: number
  hover: number
  pointerU: number
  pointerV: number
  focus: number
  revealProgress: number
  revealVel: number
}

function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return diff
}

function rgbToCss(rgb: Rgb): string {
  return `rgb(${Math.round(rgb[0] * 255)}, ${Math.round(rgb[1] * 255)}, ${Math.round(rgb[2] * 255)})`
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  const chars = Array.from(text)
  while (chars.length > 1 && ctx.measureText(`${chars.join('')}…`).width > maxWidth) {
    chars.pop()
  }
  return `${chars.join('')}…`
}

function buildEllipsePoints(
  Three: typeof THREE,
  rx: number,
  rz: number,
  segments: number,
  startAngle = 0,
  endAngle = Math.PI * 2,
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const a = startAngle + (endAngle - startAngle) * t
    pts.push(new Three.Vector3(Math.sin(a) * rx, 0, Math.cos(a) * rz))
  }
  return pts
}

export function ExerciseStageCanvas({
  items,
  visibleIds,
  activeId,
  revealed,
  onSelect,
  onReady,
}: ExerciseStageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const propsRef = useRef({
    items,
    visibleIds,
    activeId,
    revealed,
    onSelect,
    onReady,
  })

  const syncLayoutRef = useRef<(() => void) | null>(null)
  const refreshTextTexturesRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    propsRef.current = {
      items,
      visibleIds,
      activeId,
      revealed,
      onSelect,
      onReady,
    }
  }, [items, visibleIds, activeId, revealed, onSelect, onReady])

  useEffect(() => {
    syncLayoutRef.current?.()
  }, [visibleIds, activeId, revealed])

  useEffect(() => {
    refreshTextTexturesRef.current?.()
  }, [items])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let disposed = false
    let cleanupRuntime: (() => void) | null = null

    void import('three')
      .then((Three) => {
        if (disposed) return

        let renderer: THREE.WebGLRenderer
        try {
          renderer = new Three.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
          })
        } catch {
          return
        }

        renderer.setClearColor(0x000000, 0)
        renderer.outputColorSpace = Three.SRGBColorSpace
        const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())

        const scene = new Three.Scene()
        const camera = new Three.PerspectiveCamera(36, 16 / 9, 0.1, 40)
        const stageGroup = new Three.Group()
        scene.add(stageGroup)

        const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')

        let palette: {
          light: number
          ground: Rgb
          surface: Rgb
          ink: Rgb
          brandInk: Rgb
          muted: Rgb
          border: Rgb
          primary: Rgb
        } = {
          light: 1,
          ground: [0.97, 0.97, 0.98],
          surface: [1, 1, 1],
          ink: [0.1, 0.11, 0.13],
          brandInk: [0.68, 0.21, 0.08],
          muted: [0.36, 0.4, 0.45],
          border: [0.82, 0.84, 0.88],
          primary: [1, 0.42, 0.24],
        }

        const toVec3 = (rgb: Rgb) => new Three.Vector3(rgb[0], rgb[1], rgb[2])
        const toColor = (rgb: Rgb) => new Three.Color(rgb[0], rgb[1], rgb[2])

        // 3D Stadium Runway Floor (elliptical track lines + 72 radial ticks + active orange sector arc)
        const floorGroup = new Three.Group()
        floorGroup.position.y = FLOOR_Y
        stageGroup.add(floorGroup)

        const outerTrackGeo = new Three.BufferGeometry().setFromPoints(
          buildEllipsePoints(Three, 4.95, 2.58, 128),
        )
        const outerTrackMat = new Three.LineBasicMaterial({
          color: toColor(palette.border),
          transparent: true,
          opacity: 0.55,
        })
        const outerTrack = new Three.LineLoop(outerTrackGeo, outerTrackMat)
        floorGroup.add(outerTrack)

        const innerTrackGeo = new Three.BufferGeometry().setFromPoints(
          buildEllipsePoints(Three, 4.18, 2.12, 128),
        )
        const innerTrackMat = new Three.LineBasicMaterial({
          color: toColor(palette.border),
          transparent: true,
          opacity: 0.36,
        })
        const innerTrack = new Three.LineLoop(innerTrackGeo, innerTrackMat)
        floorGroup.add(innerTrack)

        const tickVertices: number[] = []
        const tickCount = 72
        for (let i = 0; i < tickCount; i++) {
          const a = (i / tickCount) * Math.PI * 2
          const major = i % 6 === 0
          const rIn = major ? 4.32 : 4.44
          const rOut = 4.62
          const zIn = major ? 2.2 : 2.27
          const zOut = 2.38
          tickVertices.push(
            Math.sin(a) * rIn,
            0,
            Math.cos(a) * zIn,
            Math.sin(a) * rOut,
            0,
            Math.cos(a) * zOut,
          )
        }
        const ticksGeo = new Three.BufferGeometry()
        ticksGeo.setAttribute('position', new Three.Float32BufferAttribute(tickVertices, 3))
        const ticksMat = new Three.LineBasicMaterial({
          color: toColor(palette.muted),
          transparent: true,
          opacity: 0.34,
        })
        const ticksMesh = new Three.LineSegments(ticksGeo, ticksMat)
        floorGroup.add(ticksMesh)

        const activeArcGeo = new Three.BufferGeometry().setFromPoints(
          buildEllipsePoints(Three, 4.66, 2.41, 36, -0.32, 0.32),
        )
        const activeArcMat = new Three.LineBasicMaterial({
          color: toColor(palette.primary),
          transparent: true,
          opacity: 0.92,
        })
        const activeArc = new Three.Line(activeArcGeo, activeArcMat)
        floorGroup.add(activeArc)

        // Shared Geometries & Texture Loader
        const cardGeo = new Three.PlaneGeometry(CARD_W, CARD_H, 32, 20)
        const shadowGeo = new Three.PlaneGeometry(CARD_W * 1.16, CARD_W * 0.68)
        const loader = new Three.TextureLoader()

        type CardNode = {
          id: string
          index: number
          mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
          shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
          tex0: THREE.Texture | null
          tex1: THREE.Texture | null
          bodyCanvas: HTMLCanvasElement
          bodyTex: THREE.CanvasTexture
          badgeCanvas: HTMLCanvasElement
          badgeTex: THREE.CanvasTexture
          state: CardVisualState
        }

        const cardNodes: CardNode[] = []
        const cardMap = new Map<string, CardNode>()
        const texturesToDispose: THREE.Texture[] = []

        const loadCardTexture = (
          url: string,
          onLoaded: (tex: THREE.Texture, aspect: number) => void,
        ) => {
          const tex = loader.load(url, (loaded) => {
            if (disposed) {
              loaded.dispose()
              return
            }
            loaded.colorSpace = Three.SRGBColorSpace
            loaded.minFilter = Three.LinearFilter
            loaded.magFilter = Three.LinearFilter
            loaded.generateMipmaps = false
            const img = loaded.image as
              { naturalWidth?: number; naturalHeight?: number } | undefined
            const w = img?.naturalWidth || 4
            const h = img?.naturalHeight || 3
            onLoaded(loaded, w / Math.max(1, h))
            scheduleFrame()
          })
          texturesToDispose.push(tex)
          return tex
        }

        const paintCardBodyAndBadge = (node: CardNode, item: ExerciseStageItem) => {
          const fontFamily =
            getComputedStyle(document.documentElement).getPropertyValue('--font-family').trim() ||
            "'Manrope', 'MiSans', sans-serif"

          // Paint crisp HiDPI cardBody (matches ExerciseCard .cardBody)
          const bCanvas = node.bodyCanvas
          const bCtx = bCanvas.getContext('2d')
          if (bCtx) {
            const w = bCanvas.width
            const h = bCanvas.height
            const padX = 62
            bCtx.clearRect(0, 0, w, h)
            bCtx.fillStyle = rgbToCss(palette.surface)
            bCtx.fillRect(0, 0, w, h)

            bCtx.textBaseline = 'middle'
            bCtx.textAlign = 'left'

            // Exercise title
            bCtx.font = `600 60px ${fontFamily}`
            bCtx.fillStyle = rgbToCss(palette.ink)
            const titleText = fitText(bCtx, item.name, w - padX * 2)
            bCtx.fillText(titleText, padX, 102)

            // Meta line: primary muscle (brand-ink) | equipment (muted)
            bCtx.font = `600 44px ${fontFamily}`
            const availableMeta = w - padX * 2
            const muscleMaxW = availableMeta * 0.58
            const muscleText = fitText(bCtx, item.muscle, muscleMaxW)
            bCtx.fillStyle = rgbToCss(palette.brandInk)
            bCtx.fillText(muscleText, padX, 194)

            const muscleW = bCtx.measureText(muscleText).width
            const dividerX = padX + muscleW + 24
            bCtx.fillStyle = rgbToCss(palette.border)
            bCtx.fillRect(dividerX, 174, 3.5, 40)

            const equipX = dividerX + 24
            const equipMaxW = Math.max(40, w - padX - equipX)
            bCtx.font = `500 44px ${fontFamily}`
            bCtx.fillStyle = rgbToCss(palette.muted)
            const equipText = fitText(bCtx, item.equipment, equipMaxW)
            bCtx.fillText(equipText, equipX, 194)

            node.bodyTex.needsUpdate = true
          }

          // Paint category pill text texture & update adaptive pill width uniform
          const pCanvas = node.badgeCanvas
          const pCtx = pCanvas.getContext('2d')
          if (pCtx) {
            const w = pCanvas.width
            const h = pCanvas.height
            pCtx.clearRect(0, 0, w, h)
            pCtx.font = `600 40px ${fontFamily}`
            const measuredText = pCtx.measureText(item.category).width
            const pillHeight = 0.086
            // Scale text width into card-aspect space with generous capsule horizontal padding
            const normalizedTextRatio = Math.min(0.76, (measuredText + 84) / w)
            const badgeWidth = Math.max(
              0.145,
              Math.min(0.38, pillHeight * (w / h) * normalizedTextRatio),
            )
            node.mesh.material.uniforms.uBadgeWidth.value = badgeWidth

            pCtx.fillStyle = palette.light > 0.5 ? rgbToCss(palette.surface) : rgbToCss(palette.ink)
            pCtx.textAlign = 'center'
            pCtx.textBaseline = 'middle'
            pCtx.fillText(item.category, w / 2, h / 2 + 2, w - 56)
            node.badgeTex.needsUpdate = true
          }
        }

        const initialItems = propsRef.current.items
        initialItems.forEach((item, index) => {
          const bodyCanvas = document.createElement('canvas')
          bodyCanvas.width = 1024
          bodyCanvas.height = 292
          const bodyTex = new Three.CanvasTexture(bodyCanvas)
          bodyTex.colorSpace = Three.SRGBColorSpace
          bodyTex.anisotropy = maxAnisotropy
          texturesToDispose.push(bodyTex)

          const badgeCanvas = document.createElement('canvas')
          badgeCanvas.width = 320
          badgeCanvas.height = 96
          const badgeTex = new Three.CanvasTexture(badgeCanvas)
          badgeTex.colorSpace = Three.SRGBColorSpace
          badgeTex.anisotropy = maxAnisotropy
          texturesToDispose.push(badgeTex)

          const mat = new Three.ShaderMaterial({
            vertexShader: cardVertexShader,
            fragmentShader: cardFragmentShader,
            transparent: true,
            depthWrite: true,
            side: Three.FrontSide,
            uniforms: {
              uTex0: { value: null },
              uTex1: { value: null },
              uBodyTex: { value: bodyTex },
              uBadgeTex: { value: badgeTex },
              uTex0Ready: { value: 0 },
              uTex1Ready: { value: 0 },
              uAspect0: { value: PHOTO_RATIO },
              uAspect1: { value: PHOTO_RATIO },
              uCardAspect: { value: CARD_ASPECT },
              uPhotoBottom: { value: PHOTO_BOTTOM_UV },
              uBadgeWidth: { value: 0.16 },
              uPose: { value: 0 },
              uFocus: { value: 0 },
              uAlpha: { value: 0 },
              uHover: { value: 0 },
              uPointerUv: { value: new Three.Vector2(0.5, 0.5) },
              uMorphPulse: { value: 0 },
              uPulseOrigin: { value: new Three.Vector2(0.5, 0.64) },
              uVelocity: { value: 0 },
              uCurve: { value: 0.14 },
              uLight: { value: palette.light },
              uPrimary: { value: toVec3(palette.primary) },
              uGround: { value: toVec3(palette.ground) },
              uSurface: { value: toVec3(palette.surface) },
              uInk: { value: toVec3(palette.ink) },
              uBorder: { value: toVec3(palette.border) },
            },
          })

          const mesh = new Three.Mesh(cardGeo, mat)
          mesh.userData = { id: item.id }
          stageGroup.add(mesh)

          const shadowMat = new Three.ShaderMaterial({
            vertexShader: shadowVertexShader,
            fragmentShader: shadowFragmentShader,
            transparent: true,
            depthWrite: false,
            uniforms: {
              uInk: { value: toVec3(palette.ink) },
              uPrimary: { value: toVec3(palette.primary) },
              uFocus: { value: 0 },
              uAlpha: { value: 0 },
              uLight: { value: palette.light },
            },
          })
          const shadowMesh = new Three.Mesh(shadowGeo, shadowMat)
          shadowMesh.rotation.x = -Math.PI / 2
          shadowMesh.position.y = FLOOR_Y + 0.015
          stageGroup.add(shadowMesh)

          const node: CardNode = {
            id: item.id,
            index,
            mesh,
            shadowMesh,
            tex0: null,
            tex1: null,
            bodyCanvas,
            bodyTex,
            badgeCanvas,
            badgeTex,
            state: {
              alpha: 0,
              scale: 0.85,
              slotAngle: (index / Math.max(1, initialItems.length)) * Math.PI * 2,
              targetSlotAngle: (index / Math.max(1, initialItems.length)) * Math.PI * 2,
              inFilter: true,
              pose: 0,
              morphPulse: 0,
              pulseOriginX: 0.5,
              pulseOriginY: 0.64,
              hover: 0,
              pointerU: 0.5,
              pointerV: 0.5,
              focus: 0,
              revealProgress: propsRef.current.revealed ? 1 : 0,
              revealVel: 0,
            },
          }

          node.tex0 = loadCardTexture(item.frame0, (tex, aspect) => {
            mat.uniforms.uTex0.value = tex
            mat.uniforms.uTex0Ready.value = 1
            mat.uniforms.uAspect0.value = aspect
          })
          node.tex1 = loadCardTexture(item.frame1, (tex, aspect) => {
            mat.uniforms.uTex1.value = tex
            mat.uniforms.uTex1Ready.value = 1
            mat.uniforms.uAspect1.value = aspect
          })

          cardNodes.push(node)
          cardMap.set(item.id, node)
        })

        // Orbit & interaction state
        let orbitAngle = 0
        let targetOrbitAngle = 0
        let orbitVel = 0
        let revealStartTs = propsRef.current.revealed ? performance.now() : 0
        let wasRevealed = propsRef.current.revealed

        let hoverCardId: string | null = null
        let touchPoseId: string | null = null
        let parallaxX = 0
        let parallaxY = 0
        let targetParallaxX = 0
        let targetParallaxY = 0

        let dragMode: 'none' | 'pending' | 'orbit' | 'scroll' = 'none'
        let activePointerId = -1
        let activePointerType = 'mouse'
        let downX = 0
        let downY = 0
        let lastX = 0
        let lastTime = 0
        let dragStartAngle = 0
        let dragVel = 0
        let didDragOrbit = false

        let visible = true
        let frame = 0
        let prevTs = 0
        let readySignaled = false
        let widthCss = 1
        let heightCss = 1

        const raycaster = new Three.Raycaster()
        const pointerNdc = new Three.Vector2()

        const repaintAllCardTexts = () => {
          const currentItems = propsRef.current.items
          for (const item of currentItems) {
            const node = cardMap.get(item.id)
            if (node) paintCardBodyAndBadge(node, item)
          }
        }

        const computeSlotAngles = () => {
          const { visibleIds, activeId, revealed: isRevealed } = propsRef.current
          if (isRevealed && !wasRevealed) {
            wasRevealed = true
            revealStartTs = performance.now()
          }
          const count = visibleIds.length
          if (count === 0) return

          const span = count === 2 ? Math.PI * 0.42 : Math.PI * 2
          visibleIds.forEach((id, idx) => {
            const node = cardMap.get(id)
            if (!node) return
            node.state.inFilter = true
            if (count === 1) {
              node.state.targetSlotAngle = 0
            } else if (count === 2) {
              node.state.targetSlotAngle = idx === 0 ? -span * 0.5 : span * 0.5
            } else {
              node.state.targetSlotAngle = (idx / count) * Math.PI * 2
            }
          })

          for (const node of cardNodes) {
            if (!visibleIds.includes(node.id)) {
              node.state.inFilter = false
            }
          }

          const activeNode = cardMap.get(activeId)
          if (activeNode && activeNode.state.inFilter) {
            const desiredOrbit = -activeNode.state.targetSlotAngle
            targetOrbitAngle = orbitAngle + normalizeAngleDiff(desiredOrbit, orbitAngle)
          }
          if (touchPoseId && touchPoseId !== activeId) {
            touchPoseId = null
          }
        }

        const updateCanvasCursor = (cursor: 'grab' | 'grabbing' | 'pointer') => {
          if (canvas.dataset.cursor !== cursor) {
            canvas.dataset.cursor = cursor
          }
        }

        const syncSize = () => {
          const rect = canvas.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) return
          widthCss = rect.width
          heightCss = rect.height
          const dpr = computeCanvasDpr(rect.width, rect.height, 1_400_000)
          const pixelW = Math.max(1, Math.round(rect.width * dpr))
          const pixelH = Math.max(1, Math.round(rect.height * dpr))
          renderer.setPixelRatio(dpr)
          renderer.setSize(rect.width, rect.height, false)
          if (canvas.width !== pixelW || canvas.height !== pixelH) {
            canvas.width = pixelW
            canvas.height = pixelH
          }
          camera.aspect = rect.width / rect.height
          camera.updateProjectionMatrix()
        }

        const syncTheme = () => {
          const root = document.documentElement
          const isDark = root.dataset.theme === 'dark'
          palette = {
            light: isDark ? 0 : 1,
            ground: readCssTokenRgb(
              root,
              '--ground',
              isDark ? [0.06, 0.07, 0.08] : [0.97, 0.97, 0.98],
            ),
            surface: readCssTokenRgb(root, '--surface', isDark ? [0.08, 0.09, 0.11] : [1, 1, 1]),
            ink: readCssTokenRgb(root, '--ink', isDark ? [0.97, 0.97, 0.98] : [0.1, 0.11, 0.13]),
            brandInk: readCssTokenRgb(
              root,
              '--brand-ink',
              isDark ? [1, 0.6, 0.45] : [0.68, 0.21, 0.08],
            ),
            muted: readCssTokenRgb(
              root,
              '--muted',
              isDark ? [0.76, 0.79, 0.83] : [0.36, 0.4, 0.45],
            ),
            border: readCssTokenRgb(
              root,
              '--border-strong',
              isDark ? [0.19, 0.22, 0.27] : [0.82, 0.84, 0.88],
            ),
            primary: readCssTokenRgb(root, '--primary', [1, 0.42, 0.24]),
          }

          outerTrackMat.color.copy(toColor(palette.border))
          innerTrackMat.color.copy(toColor(palette.border))
          ticksMat.color.copy(toColor(palette.muted))
          activeArcMat.color.copy(toColor(palette.primary))

          for (const node of cardNodes) {
            const u = node.mesh.material.uniforms
            u.uLight.value = palette.light
            ;(u.uPrimary.value as THREE.Vector3).copy(toVec3(palette.primary))
            ;(u.uGround.value as THREE.Vector3).copy(toVec3(palette.ground))
            ;(u.uSurface.value as THREE.Vector3).copy(toVec3(palette.surface))
            ;(u.uInk.value as THREE.Vector3).copy(toVec3(palette.ink))
            ;(u.uBorder.value as THREE.Vector3).copy(toVec3(palette.border))

            const su = node.shadowMesh.material.uniforms
            su.uLight.value = palette.light
            ;(su.uInk.value as THREE.Vector3).copy(toVec3(palette.ink))
            ;(su.uPrimary.value as THREE.Vector3).copy(toVec3(palette.primary))
          }

          repaintAllCardTexts()
          draw(performance.now())
        }

        const getResponsiveGeometry = () => {
          const aspect = widthCss / Math.max(1, heightCss)
          const compact = widthCss < 640
          const radiusX = compact ? 3.35 : aspect > 1.75 ? 4.35 : 3.9
          const radiusZ = compact ? 1.8 : 2.25
          const camZ = compact ? 8.35 : aspect < 1.3 ? 7.55 : aspect > 2.0 ? 6.45 : 6.75
          const camY = compact ? 0.56 : 0.46
          return { radiusX, radiusZ, camZ, camY }
        }

        const draw = (ts: number) => {
          frame = 0
          if (disposed || document.hidden) return
          if (widthCss <= 1 || heightCss <= 1) return

          const dt = prevTs ? Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000)) : 0.016
          prevTs = ts
          const reduced = motionQuery.matches
          const { revealed: isRevealed } = propsRef.current
          const { radiusX, radiusZ, camZ, camY } = getResponsiveGeometry()

          if (reduced) {
            orbitAngle = targetOrbitAngle
            orbitVel = 0
            parallaxX = 0
            parallaxY = 0
          } else {
            if (dragMode !== 'orbit') {
              const diff = normalizeAngleDiff(targetOrbitAngle, orbitAngle)
              const springAccel = diff * 120 - orbitVel * 18
              orbitVel += springAccel * dt
              orbitAngle += orbitVel * dt
            }
            parallaxX += (targetParallaxX - parallaxX) * Math.min(1, dt * 8)
            parallaxY += (targetParallaxY - parallaxY) * Math.min(1, dt * 8)
          }

          camera.position.set(parallaxX * 0.28, camY - parallaxY * 0.14, camZ)
          camera.lookAt(0, -0.06, 0.25)

          let needsMoreFrames = !reduced && (dragMode === 'orbit' || Math.abs(orbitVel) > 0.002)
          if (!reduced && Math.abs(normalizeAngleDiff(targetOrbitAngle, orbitAngle)) > 0.001) {
            needsMoreFrames = true
          }

          let leadAngle = 0
          let bestZ = -Infinity

          for (const node of cardNodes) {
            const st = node.state
            const isHovered = hoverCardId === node.id && dragMode !== 'orbit'
            const targetPose = isHovered || touchPoseId === node.id ? 1 : 0

            if (reduced) {
              st.slotAngle = st.targetSlotAngle
              st.alpha = st.inFilter ? 1 : 0
              st.scale = st.inFilter ? 1 : 0.72
              st.pose = targetPose
              st.morphPulse = 0
              st.hover = isHovered ? 1 : 0
              st.revealProgress = isRevealed ? 1 : 0
            } else {
              st.slotAngle +=
                normalizeAngleDiff(st.targetSlotAngle, st.slotAngle) * Math.min(1, dt * 10)
              const targetAlpha = st.inFilter ? 1 : 0
              const targetScale = st.inFilter ? 1 : 0.74
              st.alpha += (targetAlpha - st.alpha) * Math.min(1, dt * 10)
              st.scale += (targetScale - st.scale) * Math.min(1, dt * 10)
              st.pose += (targetPose - st.pose) * Math.min(1, dt * 10.5)
              st.morphPulse = Math.max(0, st.morphPulse - dt * 2.1)
              st.hover += ((isHovered ? 1 : 0) - st.hover) * Math.min(1, dt * 11)

              if (isRevealed) {
                const elapsed = Math.max(0, ts - revealStartTs - node.index * 85)
                if (elapsed > 0) {
                  const springForce = (1 - st.revealProgress) * 145 - st.revealVel * 20
                  st.revealVel += springForce * dt
                  st.revealProgress = Math.max(
                    0,
                    Math.min(1.06, st.revealProgress + st.revealVel * dt),
                  )
                }
              } else {
                st.revealProgress = 0
                st.revealVel = 0
              }

              if (
                Math.abs(targetAlpha - st.alpha) > 0.005 ||
                Math.abs(targetPose - st.pose) > 0.004 ||
                st.morphPulse > 0.005 ||
                Math.abs((isHovered ? 1 : 0) - st.hover) > 0.005 ||
                (isRevealed && Math.abs(1 - st.revealProgress) > 0.003)
              ) {
                needsMoreFrames = true
              }
            }

            const worldAngle = st.slotAngle + orbitAngle
            const sinA = Math.sin(worldAngle)
            const cosA = Math.cos(worldAngle)

            const rawFocus = Math.max(0, Math.min(1, (cosA + 0.35) / 1.35))
            st.focus = Math.pow(rawFocus, 1.35)

            const revealEase = Math.max(0, Math.min(1, st.revealProgress))
            const depthOffset = (1 - revealEase) * -2.2 + (st.inFilter ? 0 : -1.1)
            const liftOffset = (1 - revealEase) * -0.45 + st.focus * 0.08

            const posX = sinA * radiusX
            const posZ = cosA * radiusZ + depthOffset
            const posY = liftOffset

            if (st.inFilter && posZ > bestZ) {
              bestZ = posZ
              leadAngle = worldAngle
            }

            const cardScale = st.scale * (0.78 + 0.24 * st.focus) * (0.9 + 0.1 * revealEase)
            node.mesh.position.set(posX, posY, posZ)
            node.mesh.rotation.y = sinA * 0.36
            node.mesh.rotation.x = (1 - revealEase) * 0.22 - st.hover * 0.025
            node.mesh.rotation.z = -orbitVel * 0.018 * st.focus
            node.mesh.scale.setScalar(cardScale)
            node.mesh.visible = st.alpha > 0.01 && revealEase > 0.01
            node.mesh.renderOrder = Math.round((posZ + 10) * 100)

            const u = node.mesh.material.uniforms
            u.uPose.value = st.pose
            u.uFocus.value = st.focus
            u.uAlpha.value = st.alpha * revealEase
            u.uHover.value = st.hover
            ;(u.uPointerUv.value as THREE.Vector2).set(st.pointerU, st.pointerV)
            u.uMorphPulse.value = st.morphPulse
            ;(u.uPulseOrigin.value as THREE.Vector2).set(st.pulseOriginX, st.pulseOriginY)
            u.uVelocity.value = Math.max(-1.4, Math.min(1.4, orbitVel * 0.28))

            node.shadowMesh.position.set(posX, FLOOR_Y + 0.015, posZ)
            node.shadowMesh.scale.set(cardScale, cardScale, 1)
            node.shadowMesh.visible = node.mesh.visible
            const su = node.shadowMesh.material.uniforms
            su.uFocus.value = st.focus
            su.uAlpha.value = st.alpha * revealEase
          }

          // Align the 3D orange floor arc directly along the elliptical track toward the active front card
          const arcPosAttr = activeArcGeo.getAttribute('position') as THREE.BufferAttribute
          for (let i = 0; i <= 36; i++) {
            const a = leadAngle + (i / 36 - 0.5) * 0.68
            arcPosAttr.setXYZ(i, Math.sin(a) * 4.66, 0, Math.cos(a) * 2.41)
          }
          arcPosAttr.needsUpdate = true
          floorGroup.scale.set(radiusX / 4.45, 1, radiusZ / 2.28)

          renderer.render(scene, camera)

          if (!readySignaled) {
            readySignaled = true
            canvas.dataset.ready = 'true'
            propsRef.current.onReady?.()
          }

          if (
            !reduced &&
            visible &&
            (needsMoreFrames || Math.abs(parallaxX - targetParallaxX) > 0.004)
          ) {
            frame = requestAnimationFrame(draw)
          }
        }

        const scheduleFrame = () => {
          if (disposed) return
          if (!frame && visible && !document.hidden) {
            prevTs = 0
            frame = requestAnimationFrame(draw)
          }
        }

        syncLayoutRef.current = () => {
          computeSlotAngles()
          scheduleFrame()
        }

        refreshTextTexturesRef.current = () => {
          repaintAllCardTexts()
          scheduleFrame()
        }

        const hitTestCards = (clientX: number, clientY: number) => {
          const rect = canvas.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) return null
          pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
          pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
          raycaster.setFromCamera(pointerNdc, camera)
          const activeMeshes = cardNodes
            .filter((n) => n.state.inFilter && n.mesh.visible)
            .map((n) => n.mesh)
          const hits = raycaster.intersectObjects(activeMeshes, false)
          return hits[0] ?? null
        }

        const snapToNearestVisible = (projectedAngle: number) => {
          const { visibleIds } = propsRef.current
          let bestId: string | null = null
          let bestDiff = Infinity
          for (const id of visibleIds) {
            const node = cardMap.get(id)
            if (!node) continue
            const world = node.state.targetSlotAngle + projectedAngle
            const diff = Math.abs(normalizeAngleDiff(0, world))
            if (diff < bestDiff) {
              bestDiff = diff
              bestId = id
            }
          }
          if (bestId) {
            const chosen = cardMap.get(bestId)
            if (chosen) {
              targetOrbitAngle =
                orbitAngle + normalizeAngleDiff(-chosen.state.targetSlotAngle, orbitAngle)
              propsRef.current.onSelect(bestId)
            }
          }
          scheduleFrame()
        }

        const onPointerDown = (e: PointerEvent) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return
          activePointerId = e.pointerId
          activePointerType = e.pointerType
          downX = e.clientX
          downY = e.clientY
          lastX = e.clientX
          lastTime = performance.now()
          dragStartAngle = orbitAngle
          dragVel = 0
          didDragOrbit = false
          dragMode = 'pending'
          if (e.pointerType !== 'touch') {
            dragMode = 'orbit'
            canvas.setPointerCapture(e.pointerId)
            updateCanvasCursor('grabbing')
          }
        }

        const onPointerMove = (e: PointerEvent) => {
          const rect = canvas.getBoundingClientRect()
          if (e.pointerType !== 'touch' && rect.width > 0 && rect.height > 0) {
            targetParallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 2
            targetParallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 2
          }

          if (dragMode === 'pending' && e.pointerId === activePointerId) {
            const dx = e.clientX - downX
            const dy = e.clientY - downY
            if (Math.hypot(dx, dy) > 8) {
              if (Math.abs(dx) >= Math.abs(dy)) {
                dragMode = 'orbit'
                canvas.setPointerCapture(e.pointerId)
              } else {
                dragMode = 'scroll'
                return
              }
            }
          }

          if (dragMode === 'orbit' && e.pointerId === activePointerId) {
            const dx = e.clientX - downX
            if (Math.abs(dx) > 5) {
              didDragOrbit = true
              hoverCardId = null
              touchPoseId = null
            }
            const now = performance.now()
            const dt = Math.max(0.004, (now - lastTime) / 1000)
            const sensitivity = 2.6 / Math.max(300, widthCss)
            const nextAngle = dragStartAngle + dx * sensitivity
            dragVel = ((e.clientX - lastX) * sensitivity) / dt
            orbitAngle = nextAngle
            targetOrbitAngle = nextAngle
            orbitVel = dragVel * 0.35
            lastX = e.clientX
            lastTime = now
            scheduleFrame()
            return
          }

          if (e.pointerType !== 'touch') {
            const hit = hitTestCards(e.clientX, e.clientY)
            if (hit) {
              const id = String(hit.object.userData.id ?? '') || null
              const enteredNew = id !== null && id !== hoverCardId
              hoverCardId = id
              const node = id ? cardMap.get(id) : undefined
              if (node && hit.uv) {
                node.state.pointerU = hit.uv.x
                node.state.pointerV = hit.uv.y
                if (enteredNew && !motionQuery.matches) {
                  node.state.pulseOriginX = hit.uv.x
                  node.state.pulseOriginY = hit.uv.y
                  node.state.morphPulse = 0.72
                }
              }
              updateCanvasCursor(id && id !== propsRef.current.activeId ? 'pointer' : 'grab')
            } else {
              hoverCardId = null
              updateCanvasCursor('grab')
            }
            scheduleFrame()
          }
        }

        const finishPointer = (e: PointerEvent) => {
          if (e.pointerId !== activePointerId) return
          if (dragMode === 'orbit' && canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId)
          }

          if (dragMode === 'scroll') {
            dragMode = 'none'
            activePointerId = -1
            return
          }

          const wasDrag = didDragOrbit
          const releaseVel = dragVel
          dragMode = 'none'
          activePointerId = -1
          updateCanvasCursor(
            activePointerType === 'touch'
              ? 'grab'
              : hoverCardId && hoverCardId !== propsRef.current.activeId
                ? 'pointer'
                : 'grab',
          )

          if (wasDrag) {
            const projected = orbitAngle + Math.max(-1.2, Math.min(1.2, releaseVel * 0.22))
            snapToNearestVisible(projected)
            return
          }

          const hit = hitTestCards(e.clientX, e.clientY)
          if (!hit) return
          const hitId = String(hit.object.userData.id ?? '')
          if (!hitId) return

          if (hitId !== propsRef.current.activeId) {
            touchPoseId = null
            propsRef.current.onSelect(hitId)
          } else if (activePointerType === 'touch') {
            touchPoseId = touchPoseId === hitId ? null : hitId
            const node = cardMap.get(hitId)
            if (node && hit.uv && !motionQuery.matches) {
              node.state.pulseOriginX = hit.uv.x
              node.state.pulseOriginY = hit.uv.y
              node.state.morphPulse = 0.85
            }
            scheduleFrame()
          }
        }

        const onPointerLeave = () => {
          hoverCardId = null
          targetParallaxX = 0
          targetParallaxY = 0
          if (dragMode !== 'orbit') updateCanvasCursor('grab')
          scheduleFrame()
        }

        const themeObserver = new MutationObserver(syncTheme)
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-theme'],
        })

        const resizeObserver = new ResizeObserver(() => {
          syncSize()
          scheduleFrame()
        })
        resizeObserver.observe(canvas)

        const intersectionObserver = new IntersectionObserver(([entry]) => {
          visible = entry?.isIntersecting ?? false
          if (visible) scheduleFrame()
          else {
            cancelAnimationFrame(frame)
            frame = 0
          }
        })
        intersectionObserver.observe(canvas)

        canvas.addEventListener('pointerdown', onPointerDown)
        canvas.addEventListener('pointermove', onPointerMove)
        canvas.addEventListener('pointerup', finishPointer)
        canvas.addEventListener('pointercancel', finishPointer)
        canvas.addEventListener('pointerleave', onPointerLeave)
        document.addEventListener('visibilitychange', scheduleFrame)
        motionQuery.addEventListener('change', scheduleFrame)

        if (typeof document !== 'undefined' && 'fonts' in document) {
          void document.fonts.ready.then(() => {
            if (disposed) return
            repaintAllCardTexts()
            scheduleFrame()
          })
        }

        updateCanvasCursor('grab')
        computeSlotAngles()
        orbitAngle = targetOrbitAngle
        syncSize()
        syncTheme()

        cleanupRuntime = () => {
          syncLayoutRef.current = null
          refreshTextTexturesRef.current = null
          cancelAnimationFrame(frame)
          themeObserver.disconnect()
          resizeObserver.disconnect()
          intersectionObserver.disconnect()
          canvas.removeEventListener('pointerdown', onPointerDown)
          canvas.removeEventListener('pointermove', onPointerMove)
          canvas.removeEventListener('pointerup', finishPointer)
          canvas.removeEventListener('pointercancel', finishPointer)
          canvas.removeEventListener('pointerleave', onPointerLeave)
          document.removeEventListener('visibilitychange', scheduleFrame)
          motionQuery.removeEventListener('change', scheduleFrame)

          for (const tex of texturesToDispose) tex.dispose()
          for (const node of cardNodes) {
            node.mesh.material.dispose()
            node.shadowMesh.material.dispose()
          }
          cardGeo.dispose()
          shadowGeo.dispose()
          outerTrackGeo.dispose()
          outerTrackMat.dispose()
          innerTrackGeo.dispose()
          innerTrackMat.dispose()
          ticksGeo.dispose()
          ticksMat.dispose()
          activeArcGeo.dispose()
          activeArcMat.dispose()
          renderer.dispose()
        }
      })
      .catch(() => {
        // Keep static fallback visible if dynamic chunk loading or WebGL initialization fails.
      })

    return () => {
      disposed = true
      cleanupRuntime?.()
    }
  }, [])

  return <canvas ref={canvasRef} className={styles.canvas} />
}
