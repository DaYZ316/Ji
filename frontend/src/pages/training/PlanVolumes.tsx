import { useEffect, useRef } from 'react'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Vector2,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three'
import styles from './TrainingPage.module.css'

export type Volume = { id: string; name: string; exerciseCount: number }

type Props = {
  volumes: Volume[]
  active: number
  /** performance.now() 时间点；书卷入场等到页面波浪转场结束后再播放 */
  readyAt: number
  numeral: (index: number) => string
  onActivate: (index: number) => void
  onOpen: (index: number) => void
}

/**
 * 「抽卷」：每份计划是一卷线装秘籍，厚度随动作数变化。当前计划从书堆中抽出、
 * 抬起并翻向读者，封面盖上品牌橙「迹」字朱印；切换时先落回原高度再推回书堆。
 * 画面只做装饰，计划的操作与读屏信息都在右侧目录中。
 */
export function PlanVolumes(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const controller = useRef<Controller | undefined>(undefined)

  useEffect(() => {
    latest.current = props
  })

  useEffect(() => {
    const element = host.current
    if (!element) return
    const created = createController(element, latest)
    controller.current = created
    return () => {
      created?.dispose()
      controller.current = undefined
    }
  }, [])

  const signature = props.volumes.map((v) => `${v.id}\u0000${v.name}\u0000${v.exerciseCount}`)
  const key = signature.join('\u0001')
  useEffect(() => {
    controller.current?.setVolumes(latest.current.volumes)
  }, [key])
  useEffect(() => {
    controller.current?.select(props.active)
  }, [props.active, key])

  return <div ref={host} className={styles.volumesCanvas} aria-hidden="true" />
}

type Controller = {
  setVolumes: (volumes: Volume[]) => void
  select: (index: number) => void
  dispose: () => void
}

type Palette = {
  ink: Color
  surface: Color
  primary: Color
  line: Color
  css: { ink: string; surface: string; primary: string; muted: string }
  font: string
}

type Channel = { value: number; velocity: number; target: number }
type Pose = { x: Channel; y: Channel; z: Channel; rx: Channel; ry: Channel }

type Book = {
  id: string
  name: string
  index: number
  count: number
  thickness: number
  jitterX: number
  jitterY: number
  group: Group
  body: Mesh
  pose: Pose
  enterAt: number
  seal: Mesh
  sealMaterial: MeshBasicMaterial
  sealT: number
  phase: 'rest' | 'out' | 'lifted' | 'down'
  phaseTimer?: number
  leaving?: number
  disposables: { dispose: () => void }[]
  strip: { canvas: HTMLCanvasElement; texture: CanvasTexture }
  edge: { canvas: HTMLCanvasElement; texture: CanvasTexture }
}

const WIDTH = 1
const DEPTH = 1.42
const GAP = 0.014
const STACK_X = -0.64
const OUT_X = 0.68
const STRIP = { width: 0.17, height: 0.62, x: -WIDTH / 2 + 0.16, z: -DEPTH / 2 + 0.42 }
const SEAL = { size: 0.11, x: -WIDTH / 2 + 0.33, z: -DEPTH / 2 + 0.66 }
const ENTER_STEP = 70
const FOV = 28
const BOB_PERIOD = 4800
const LEAVE_DURATION = 320

function channel(value: number): Channel {
  return { value, velocity: 0, target: value }
}

function hash(text: string) {
  let value = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

function thicknessOf(count: number) {
  return 0.07 + (Math.min(Math.max(count, 0), 50) / 50) * 0.14
}

function readPalette(element: HTMLElement): Palette {
  const probe = document.createElement('span')
  probe.hidden = true
  element.append(probe)
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const read = (token: string) => {
    probe.style.color = `var(${token})`
    const computed = getComputedStyle(probe).color
    if (!context) return computed
    // Normalise any modern colour syntax to sRGB bytes that three.js can parse.
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = computed
    context.fillRect(0, 0, 1, 1)
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data
    return `rgb(${r}, ${g}, ${b})`
  }
  const css = {
    ink: read('--ink'),
    surface: read('--surface'),
    primary: read('--primary'),
    muted: read('--muted'),
  }
  const line = read('--border-strong')
  const font = getComputedStyle(element).fontFamily
  probe.remove()
  return {
    ink: new Color().setStyle(css.ink),
    surface: new Color().setStyle(css.surface),
    primary: new Color().setStyle(css.primary),
    line: new Color().setStyle(line),
    css,
    font,
  }
}

function canvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return { canvas, texture }
}

const CJK = /[㐀-鿿豈-﫿]/

function drawStrip(target: Book['strip'], name: string, palette: Palette) {
  const { canvas, texture } = target
  const context = canvas.getContext('2d')
  if (!context) return
  const { width, height } = canvas
  const inset = width * 0.08
  context.fillStyle = palette.css.surface
  context.fillRect(0, 0, width, height)
  context.strokeStyle = palette.css.ink
  context.lineWidth = Math.max(2, width * 0.02)
  context.strokeRect(inset, inset, width - inset * 2, height - inset * 2)
  context.fillStyle = palette.css.ink
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const top = inset * 2.4
  const available = height - top * 2
  const chars = Array.from(name.trim())
  // 字数少时题签写大，最多约十字一列，更长的名称截断
  const size = CJK.test(name)
    ? Math.min(width * 0.5, Math.max(width * 0.3, available / (chars.length * 1.1)))
    : width * 0.42
  context.font = `600 ${size}px ${palette.font}`
  if (CJK.test(name)) {
    const step = size * 1.1
    const fit = Math.max(1, Math.floor(available / step))
    const shown = chars.length > fit ? [...chars.slice(0, fit - 1), '…'] : chars
    shown.forEach((char, i) => {
      context.fillText(char, width / 2, top + step * (i + 0.5))
    })
  } else {
    let text = name.trim()
    while (text.length > 1 && context.measureText(text + '…').width > available)
      text = text.slice(0, -1)
    if (text !== name.trim()) text += '…'
    context.save()
    context.translate(width / 2, top)
    context.rotate(Math.PI / 2)
    context.textAlign = 'left'
    context.fillText(text, 0, 0)
    context.restore()
  }
  texture.needsUpdate = true
}

function drawEdge(target: Book['edge'], label: string, palette: Palette) {
  const { canvas, texture } = target
  const context = canvas.getContext('2d')
  if (!context) return
  const { width, height } = canvas
  context.fillStyle = palette.css.surface
  context.fillRect(0, 0, width, height)
  context.strokeStyle = palette.css.muted
  context.globalAlpha = 0.28
  context.lineWidth = 1
  for (let y = height * 0.22; y < height * 0.9; y += Math.max(4, height * 0.16)) {
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(width, y)
    context.stroke()
  }
  context.globalAlpha = 1
  const size = Math.min(height * 0.62, 30)
  context.font = `600 ${size}px ${palette.font}`
  context.textBaseline = 'middle'
  const labelWidth = context.measureText(label).width
  context.fillStyle = palette.css.surface
  context.fillRect(width * 0.06 - size * 0.3, 0, labelWidth + size * 0.6, height)
  context.fillStyle = palette.css.ink
  context.fillText(label, width * 0.06, height / 2)
  texture.needsUpdate = true
}

function drawSeal(target: { canvas: HTMLCanvasElement; texture: CanvasTexture }, palette: Palette) {
  const { canvas, texture } = target
  const context = canvas.getContext('2d')
  if (!context) return
  const { width } = canvas
  context.clearRect(0, 0, width, width)
  context.fillStyle = palette.css.primary
  context.fillRect(width * 0.04, width * 0.04, width * 0.92, width * 0.92)
  context.strokeStyle = palette.css.surface
  context.lineWidth = width * 0.035
  context.strokeRect(width * 0.13, width * 0.13, width * 0.74, width * 0.74)
  context.fillStyle = palette.css.surface
  context.font = `600 ${width * 0.52}px ${palette.font}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('迹', width / 2, width * 0.53)
  texture.needsUpdate = true
}

function stitchGeometry(thickness: number) {
  const y = thickness / 2 + 0.002
  const hole = WIDTH / 2 - 0.085
  const edge = WIDTH / 2 + 0.001
  const ends = DEPTH / 2 - 0.07
  // 四眼钉：沿书脊一列四个针眼，线绕过书脊，两端再包到书顶与书根
  const holes = [-0.4, -0.13, 0.13, 0.4].map((f) => f * (DEPTH - 0.14))
  const first = holes[0] ?? -ends
  const lastHole = holes[holes.length - 1] ?? ends
  // 封面上的线用纸色、绕过书脊的线用墨色，两面都看得见
  const cover: number[] = [hole, y, first, hole, y, lastHole]
  const spine: number[] = []
  for (const z of holes) {
    cover.push(hole, y, z, edge, y, z)
    spine.push(edge, y, z, edge, -y, z)
  }
  cover.push(hole, y, first, hole, y, -DEPTH / 2 - 0.001)
  cover.push(hole, y, lastHole, hole, y, DEPTH / 2 + 0.001)
  return [cover, spine].map((points) => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
    return geometry
  }) as [BufferGeometry, BufferGeometry]
}

function createController(
  element: HTMLDivElement,
  latest: { current: Props },
): Controller | undefined {
  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  } catch {
    return undefined
  }
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  element.append(renderer.domElement)

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50)
  const world = new Group()
  scene.add(world)

  let palette = readPalette(element)
  const coverMaterial = new MeshBasicMaterial({ color: palette.ink })
  const pageMaterial = new MeshBasicMaterial({ color: palette.surface })
  const edgeMaterial = new LineBasicMaterial({ color: palette.ink })
  const threadMaterial = new LineBasicMaterial({ color: palette.surface })
  const trayMaterial = new LineBasicMaterial({ color: palette.line })
  const fore = canvasTexture(256, 32)
  const sealTexture = canvasTexture(128, 128)
  const foreMaterial = new MeshBasicMaterial({ map: fore.texture })
  const sealGeometry = new PlaneGeometry(SEAL.size, SEAL.size)
  const stripGeometry = new PlaneGeometry(STRIP.width, STRIP.height)

  // 书堆下方一圈 1px 书案线，标出书堆的位置
  const trayPad = 0.12
  const x0 = STACK_X - WIDTH / 2 - trayPad
  const x1 = STACK_X + WIDTH / 2 + trayPad
  const z0 = -DEPTH / 2 - trayPad
  const z1 = DEPTH / 2 + trayPad
  const trayGeometry = new BufferGeometry()
  trayGeometry.setAttribute(
    'position',
    new Float32BufferAttribute([x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1], 3),
  )
  const tray = new LineLoop(trayGeometry, trayMaterial)
  world.add(tray)

  const books = new Map<string, Book>()
  const leaving = new Set<Book>()
  let order: Book[] = []
  let active = -1
  let stackTop = 0
  let firstBuild = true
  let frame = 0
  let last = 0
  let visible = true
  let hovered = -1
  const tilt = { x: channel(0), y: channel(0) }
  const pointer = new Vector2()
  const raycaster = new Raycaster()

  function drawShared() {
    const context = fore.canvas.getContext('2d')
    if (context) {
      context.fillStyle = palette.css.surface
      context.fillRect(0, 0, 256, 32)
      context.strokeStyle = palette.css.muted
      context.globalAlpha = 0.28
      for (let y = 6; y < 30; y += 5) {
        context.beginPath()
        context.moveTo(0, y)
        context.lineTo(256, y)
        context.stroke()
      }
      context.globalAlpha = 1
      fore.texture.needsUpdate = true
    }
    drawSeal(sealTexture, palette)
  }

  function drawBook(book: Book) {
    drawStrip(book.strip, book.name, palette)
    drawEdge(book.edge, latest.current.numeral(book.index), palette)
  }

  function createBook(volume: Volume, index: number, enterAt: number): Book {
    const thickness = thicknessOf(volume.exerciseCount)
    const seed = hash(volume.id)
    const group = new Group()
    const geometry = new BoxGeometry(WIDTH, thickness, DEPTH)
    const edge = canvasTexture(512, Math.max(32, Math.round((512 * thickness) / WIDTH)))
    const edgeMaterial2 = new MeshBasicMaterial({ map: edge.texture })
    // BoxGeometry 材质顺序：+x 书脊、-x 书口、+y 封面、-y 封底、+z 书根、-z 书顶
    const body = new Mesh(geometry, [
      pageMaterial,
      foreMaterial,
      coverMaterial,
      coverMaterial,
      edgeMaterial2,
      foreMaterial,
    ])
    body.userData.id = volume.id
    const edges = new LineSegments(new EdgesGeometry(geometry), edgeMaterial)
    const [coverStitch, spineStitch] = stitchGeometry(thickness)
    const stitches = new LineSegments(coverStitch, threadMaterial)
    const spineStitches = new LineSegments(spineStitch, edgeMaterial)
    const strip = canvasTexture(192, 700)
    const stripMaterial = new MeshBasicMaterial({ map: strip.texture })
    const stripMesh = new Mesh(stripGeometry, stripMaterial)
    stripMesh.rotation.x = -Math.PI / 2
    stripMesh.position.set(STRIP.x, thickness / 2 + 0.003, STRIP.z)
    const sealMaterial = new MeshBasicMaterial({
      map: sealTexture.texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    const seal = new Mesh(sealGeometry, sealMaterial)
    seal.rotation.x = -Math.PI / 2
    seal.position.set(SEAL.x, thickness / 2 + 0.004, SEAL.z)
    seal.visible = false
    group.add(body, edges, stitches, spineStitches, stripMesh, seal)
    world.add(group)
    const book: Book = {
      id: volume.id,
      name: volume.name,
      index,
      count: volume.exerciseCount,
      thickness,
      jitterX: (((seed >>> 3) % 5) - 2) * 0.014,
      jitterY: ((seed % 7) - 3) * 0.014,
      group,
      body,
      pose: { x: channel(0), y: channel(0), z: channel(0), rx: channel(0), ry: channel(0) },
      enterAt,
      seal,
      sealMaterial,
      sealT: 0,
      phase: 'rest',
      disposables: [
        geometry,
        edges.geometry,
        coverStitch,
        spineStitch,
        edge.texture,
        edgeMaterial2,
        strip.texture,
        stripMaterial,
        sealMaterial,
      ],
      strip,
      edge,
    }
    drawBook(book)
    return book
  }

  function disposeBook(book: Book) {
    window.clearTimeout(book.phaseTimer)
    world.remove(book.group)
    for (const item of book.disposables) item.dispose()
  }

  function restTarget(book: Book, slotY: number) {
    const { pose } = book
    pose.x.target = STACK_X + book.jitterX
    pose.y.target = slotY
    pose.z.target = 0
    pose.rx.target = 0
    pose.ry.target = book.jitterY
  }

  function liftedY() {
    return Math.max(stackTop * 0.55, 0.12) + 0.36
  }

  function applyTargets(instant: boolean) {
    if (instant) for (const book of order) book.phase = book.index === active ? 'lifted' : 'rest'
    // 抬起的那卷让出位置，上方书卷落下补位；放回前（down）先重新留出空位
    let y = 0
    let full = 0
    const slots = new Map<Book, number>()
    for (let i = order.length - 1; i >= 0; i -= 1) {
      const book = order[i]
      if (!book) continue
      slots.set(book, y + book.thickness / 2)
      full += book.thickness + GAP
      if (book.phase !== 'lifted') y += book.thickness + GAP
    }
    stackTop = full
    for (const book of order) {
      restTarget(book, slots.get(book) ?? 0)
      if (book.phase === 'out' || book.phase === 'lifted') {
        book.pose.x.target = OUT_X
        book.pose.ry.target = -0.16
        book.pose.z.target = 0.18
      }
      if (book.phase === 'lifted') {
        book.pose.y.target = liftedY()
        book.pose.rx.target = 0.58
      }
      if (book.phase === 'down') {
        book.pose.x.target = OUT_X
        book.pose.z.target = 0.18
        book.pose.ry.target = -0.16
      }
      if (instant) snap(book.pose)
    }
    fitCamera()
  }

  function snap(pose: Pose) {
    for (const item of Object.values(pose)) {
      item.value = item.target
      item.velocity = 0
    }
  }

  function setPhase(book: Book, phase: Book['phase']) {
    window.clearTimeout(book.phaseTimer)
    book.phase = phase
    if (phase === 'out') {
      book.phaseTimer = window.setTimeout(() => {
        if (book.index === active) setPhase(book, 'lifted')
      }, 140)
    }
    if (phase === 'down') {
      book.phaseTimer = window.setTimeout(() => {
        if (book.index !== active) setPhase(book, 'rest')
      }, 180)
    }
    applyTargets(false)
    wake()
  }

  function setVolumes(volumes: Volume[]) {
    const now = performance.now()
    const start = Math.max(now, latest.current.readyAt)
    const next: Book[] = []
    const seen = new Set<string>()
    volumes.forEach((volume, index) => {
      seen.add(volume.id)
      const existing = books.get(volume.id)
      if (existing && existing.count === volume.exerciseCount) {
        existing.index = index
        if (existing.name !== volume.name) existing.name = volume.name
        drawBook(existing)
        next.push(existing)
        return
      }
      if (existing) {
        disposeBook(existing)
        books.delete(volume.id)
      }
      const enterAt = firstBuild
        ? start + (volumes.length - 1 - index) * ENTER_STEP
        : existing
          ? now
          : now + 60
      const book = createBook(volume, index, enterAt)
      if (existing) {
        // 动作数变化只换书的厚度，沿用原位置继续过渡，不重新入场
        book.pose = existing.pose
        book.phase = existing.phase
        book.sealT = existing.sealT
      }
      books.set(volume.id, book)
      next.push(book)
    })
    for (const [id, book] of books) {
      if (seen.has(id)) continue
      books.delete(id)
      window.clearTimeout(book.phaseTimer)
      if (reduce.matches) {
        disposeBook(book)
        continue
      }
      // 删除的书卷上浮收拢后移除，下方书卷随即补位
      book.leaving = now
      book.pose.y.target = book.pose.y.value + 0.5
      leaving.add(book)
    }
    order = next
    const instantAll = reduce.matches
    applyTargets(instantAll)
    for (const book of order) {
      if (book.enterAt > now && !instantAll) {
        // 新书卷从上方落入自己的位置
        snap(book.pose)
        book.pose.y.value = book.pose.y.target + 2.4
        book.group.visible = false
      }
    }
    firstBuild = false
    select(latest.current.active, true)
    wake()
  }

  function select(index: number, quiet = false) {
    const next = Math.min(Math.max(index, 0), order.length - 1)
    if (next === active && !quiet) return
    const previous = active
    active = next
    for (const book of order) {
      const isActive = book.index === active
      if (reduce.matches) {
        book.phase = isActive ? 'lifted' : 'rest'
        continue
      }
      if (isActive && (book.phase === 'rest' || book.phase === 'down')) setPhase(book, 'out')
      else if (!isActive && (book.phase === 'lifted' || book.phase === 'out'))
        setPhase(book, 'down')
    }
    applyTargets(reduce.matches)
    if (reduce.matches) {
      for (const book of order) book.sealT = book.index === active ? 1 : 0
    }
    if (previous !== active || quiet) wake()
  }

  function fitCamera() {
    const width = element.clientWidth || 1
    const height = element.clientHeight || 1
    const aspect = width / height
    camera.aspect = aspect
    const span = Math.tan(((FOV / 2) * Math.PI) / 180) * 2
    const distance = Math.max(3.9 + stackTop * 0.85, 2.7 / (span * aspect) + 0.4)
    const lookY = stackTop * 0.42 + 0.22
    camera.position.set(0.02, lookY + distance * 0.6, distance * 0.8)
    camera.lookAt(0.02, lookY, 0.05)
    camera.updateProjectionMatrix()
  }

  function resize() {
    const width = element.clientWidth
    const height = element.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    fitCamera()
    wake()
  }

  function step(item: Channel, dt: number) {
    // 轻微欠阻尼弹簧：到位时略有回弹，反向切换时自然接续当前速度
    const stiffness = 130
    const damping = 17
    item.velocity += ((item.target - item.value) * stiffness - item.velocity * damping) * dt
    item.value += item.velocity * dt
    return Math.abs(item.velocity) > 1e-4 || Math.abs(item.target - item.value) > 1e-4
  }

  function tick(time: number) {
    frame = 0
    const dt = Math.min((time - (last || time)) / 1000, 1 / 30)
    last = time
    const still = reduce.matches
    const blocked = root.hasAttribute('data-startup')
    let moving = false
    if (blocked) {
      // 首屏启动遮罩存在时整体顺延入场，保留书卷之间的节拍
      for (const book of order) if (!book.group.visible) book.enterAt += dt * 1000
    }
    for (const book of [...order, ...leaving]) {
      if (!book.group.visible && book.leaving === undefined) {
        if (blocked || time < book.enterAt) {
          moving = true
          continue
        }
        book.group.visible = true
      }
      const { pose } = book
      if (still) snap(pose)
      else for (const item of Object.values(pose)) moving = step(item, dt) || moving
      const bob =
        !still && book.phase === 'lifted' ? Math.sin((time / BOB_PERIOD) * Math.PI * 2) * 0.012 : 0
      book.group.position.set(pose.x.value, pose.y.value + bob, pose.z.value)
      book.group.rotation.set(pose.rx.value, pose.ry.value, 0, 'YXZ')
      const sealGoal = book.phase === 'lifted' ? 1 : 0
      if (still) book.sealT = sealGoal
      else {
        const before = book.sealT
        book.sealT += (sealGoal - book.sealT) * (1 - Math.exp(-dt * 9))
        if (Math.abs(book.sealT - sealGoal) < 0.002) book.sealT = sealGoal
        moving = moving || before !== book.sealT
      }
      book.seal.visible = book.sealT > 0.001
      book.sealMaterial.opacity = book.sealT
      book.seal.scale.setScalar(1.6 - 0.6 * book.sealT)
      if (book.leaving !== undefined) {
        const left = 1 - (time - book.leaving) / LEAVE_DURATION
        book.group.scale.setScalar(Math.max(0, left))
        if (left <= 0) {
          leaving.delete(book)
          disposeBook(book)
        } else moving = true
      }
      if (book.phase === 'lifted' && !still) moving = true
    }
    if (still) {
      tilt.x.value = 0
      tilt.y.value = 0
    } else {
      moving = step(tilt.x, dt) || moving
      moving = step(tilt.y, dt) || moving
    }
    world.rotation.set(tilt.x.value, tilt.y.value, 0)
    renderer.render(scene, camera)
    if (moving && visible) frame = requestAnimationFrame(tick)
    else last = 0
  }

  function wake() {
    if (!frame && visible) frame = requestAnimationFrame(tick)
  }

  function pick(event: MouseEvent) {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObjects(order.map((book) => book.body))[0]
    const id = hit?.object.userData.id as string | undefined
    return id ? (books.get(id)?.index ?? -1) : -1
  }

  function onMove(event: PointerEvent) {
    const index = pick(event)
    renderer.domElement.dataset.hover = index >= 0 ? 'true' : 'false'
    if (event.pointerType === 'mouse') {
      if (index >= 0 && index !== hovered) latest.current.onActivate(index)
      hovered = index
      if (!reduce.matches) {
        const rect = renderer.domElement.getBoundingClientRect()
        tilt.y.target = ((event.clientX - rect.left) / rect.width - 0.5) * 0.16
        tilt.x.target = ((event.clientY - rect.top) / rect.height - 0.5) * 0.06
        wake()
      }
    }
  }

  function onLeave() {
    hovered = -1
    tilt.x.target = 0
    tilt.y.target = 0
    renderer.domElement.dataset.hover = 'false'
    wake()
  }

  function onClick(event: MouseEvent) {
    const index = pick(event)
    if (index < 0) return
    if (index === active) latest.current.onOpen(index)
    else latest.current.onActivate(index)
  }

  function refreshTheme() {
    palette = readPalette(element)
    coverMaterial.color.copy(palette.ink)
    pageMaterial.color.copy(palette.surface)
    edgeMaterial.color.copy(palette.ink)
    threadMaterial.color.copy(palette.surface)
    trayMaterial.color.copy(palette.line)
    drawShared()
    for (const book of order) drawBook(book)
    // 同步绘制，主题转场捕获新快照时画面已是新主题
    renderer.render(scene, camera)
    wake()
  }

  const canvas = renderer.domElement
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('click', onClick)
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(element)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting && !document.hidden
    if (visible) wake()
  })
  intersection.observe(element)
  const onVisibility = () => {
    visible = !document.hidden
    if (visible) wake()
  }
  document.addEventListener('visibilitychange', onVisibility)
  const themeObserver = new MutationObserver((records) => {
    if (records.some((record) => record.attributeName === 'data-theme')) refreshTheme()
    else wake()
  })
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-startup'] })
  darkQuery.addEventListener('change', refreshTheme)
  const onReduce = () => {
    applyTargets(reduce.matches)
    wake()
  }
  reduce.addEventListener('change', onReduce)
  let alive = true
  Promise.all([
    document.fonts.load(`600 48px ${palette.font}`, '迹卷一二三四五六七八九十'),
    document.fonts.ready,
  ]).then(
    () => {
      if (alive) refreshTheme()
    },
    () => undefined,
  )

  drawShared()
  resize()

  return {
    setVolumes,
    select: (index) => select(index),
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('click', onClick)
      resizeObserver.disconnect()
      intersection.disconnect()
      themeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      darkQuery.removeEventListener('change', refreshTheme)
      reduce.removeEventListener('change', onReduce)
      for (const book of [...books.values(), ...leaving]) disposeBook(book)
      const shared: (Material | Texture | BufferGeometry)[] = [
        coverMaterial,
        pageMaterial,
        edgeMaterial,
        threadMaterial,
        trayMaterial,
        foreMaterial,
        fore.texture,
        sealTexture.texture,
        sealGeometry,
        stripGeometry,
        tray.geometry,
      ]
      for (const item of shared) item.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
