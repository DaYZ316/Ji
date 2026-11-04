import styles from './CardZoom.module.css'

// The opened card is remembered so the list can shrink the page back into it after returning.
let opened: { id: string; image?: string; leftAt?: number } | undefined

const returnWindow = 4000
const transitionFallback = 900

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function placeLayer(layer: HTMLElement, rect: DOMRect) {
  layer.style.setProperty('--zoom-left', rect.left + 'px')
  layer.style.setProperty('--zoom-top', rect.top + 'px')
  layer.style.setProperty('--zoom-width', rect.width + 'px')
  layer.style.setProperty('--zoom-height', rect.height + 'px')
}

function createLayer(image: string | undefined, rect: DOMRect, state?: 'expanded') {
  const layer = document.createElement('div')
  layer.className = styles.layer
  layer.setAttribute('aria-hidden', 'true')
  if (state) layer.dataset.state = state
  placeLayer(layer, rect)
  if (image) {
    const picture = document.createElement('img')
    picture.className = styles.image
    picture.src = image
    picture.alt = ''
    layer.append(picture)
  }
  document.body.append(layer)
  // Read layout once so the starting geometry is committed before the state changes.
  layer.getBoundingClientRect()
  return layer
}

function afterTransition(layer: HTMLElement, property: string, done: () => void) {
  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    window.clearTimeout(timer)
    layer.removeEventListener('transitionend', onEnd)
    done()
  }
  const onEnd = (event: TransitionEvent) => {
    if (event.target === layer && event.propertyName === property) finish()
  }
  const timer = window.setTimeout(finish, transitionFallback)
  layer.addEventListener('transitionend', onEnd)
}

/** Grows the card photo to fill the viewport, then opens the detail and fades the layer away. */
export function zoomIntoExercise(
  stage: HTMLElement,
  id: string,
  image: string | undefined,
  open: () => void,
) {
  if (reducedMotion()) return false
  const from = window.location.pathname + window.location.search
  const layer = createLayer(image, stage.getBoundingClientRect())
  opened = { id, image }
  layer.dataset.state = 'expanded'
  afterTransition(layer, 'height', () => {
    // Skip the navigation if the user already left the list (for example with browser back).
    if (window.location.pathname + window.location.search === from) open()
    window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => {
        layer.dataset.state = 'revealed'
        afterTransition(layer, 'opacity', () => layer.remove())
      }),
    )
  })
  return true
}

/** Called by the detail page: clearing on mount and stamping on unmount keeps StrictMode replays harmless. */
export function trackExerciseDetail(id: string) {
  if (opened?.id === id) opened.leftAt = undefined
  return () => {
    if (opened?.id === id) opened.leftAt = performance.now()
  }
}

/** Shrinks a full-page layer back into the card the user opened, right after returning to the list. */
export function zoomBackToExercise(card: HTMLElement, id: string) {
  const source = opened
  if (
    source?.id !== id ||
    source.leftAt === undefined ||
    performance.now() - source.leftAt > returnWindow
  )
    return
  opened = undefined
  const stage = card.querySelector<HTMLElement>('[data-zoom-stage]')
  if (!stage || reducedMotion()) return
  card.scrollIntoView({ block: 'center', behavior: 'instant' })
  card.dataset.zoomReturn = ''
  const layer = createLayer(source.image, stage.getBoundingClientRect(), 'expanded')
  delete layer.dataset.state
  afterTransition(layer, 'height', () => {
    layer.remove()
    delete card.dataset.zoomReturn
  })
}
