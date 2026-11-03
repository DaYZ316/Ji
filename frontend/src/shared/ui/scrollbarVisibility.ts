// One visibility lifecycle for the document and every nested scroll area.
export function scrollbarVisibility(thumb: HTMLElement, held: () => boolean) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let hideTimer = 0
  let fadeTimer = 0
  const clear = () => {
    window.clearTimeout(hideTimer)
    window.clearTimeout(fadeTimer)
  }
  const reset = () => {
    clear()
    thumb.dataset.visible = 'false'
    thumb.dataset.active = 'false'
  }
  const show = () => {
    if (thumb.dataset.scrollable !== 'true') return
    clear()
    thumb.dataset.visible = 'true'
    thumb.dataset.active = 'true'
  }
  const hideLater = () => {
    clear()
    if (held()) return
    hideTimer = window.setTimeout(() => {
      thumb.dataset.visible = 'false'
      if (reduced.matches) thumb.dataset.active = 'false'
      else
        fadeTimer = window.setTimeout(() => {
          thumb.dataset.active = 'false'
        }, 1200)
    }, 3000)
  }
  const onReducedChange = () => {
    if (reduced.matches && thumb.dataset.visible !== 'true') {
      window.clearTimeout(fadeTimer)
      thumb.dataset.active = 'false'
    }
  }
  reduced.addEventListener('change', onReducedChange)
  return {
    show,
    hideLater,
    reset,
    dispose: () => {
      reset()
      reduced.removeEventListener('change', onReducedChange)
    },
  }
}
