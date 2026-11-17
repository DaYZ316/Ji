const signals = new WeakMap<HTMLElement, Animation>()

export function signalFieldError(field: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const styles = getComputedStyle(field)
  const start = styles.transform
  const duration = styles.getPropertyValue('--motion-resize').trim()
  signals.get(field)?.cancel()
  const animation = field.animate(
    [
      { transform: start, offset: 0 },
      { transform: 'translateX(-3px)', offset: 0.3 },
      { transform: 'translateX(2px)', offset: 0.65 },
      { transform: 'translateX(0)', offset: 1 },
    ],
    {
      duration: parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000),
      easing: styles.getPropertyValue('--ease-out').trim(),
    },
  )
  signals.set(field, animation)
  animation.onfinish = () => signals.delete(field)
}
