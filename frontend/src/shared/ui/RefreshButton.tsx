import { useEffect, useRef, type ComponentProps } from 'react'
import { Button } from './Button'
import styles from './RefreshButton.module.css'

/*
 * 刷新入口：40px 透明操作区与 28px 双弧箭头；header 形态复用页头图标按钮的
 * 44px raised 圆底与橙色扩散填色。悬停、聚焦与按下只调整图标姿态；
 * 加载沿用同一个原生动画时间轴，平滑加速与减速并保留停止时的角度，
 * 页面隐藏暂停，减少动态保持静态。
 */
export function RefreshButton({
  busy,
  disabled,
  variant = 'plain',
  ...props
}: Omit<
  ComponentProps<typeof Button>,
  'children' | 'className' | 'variant' | 'size' | 'width' | 'shape'
> & {
  busy: boolean
  variant?: 'plain' | 'header'
}) {
  const rotor = useRef<SVGGElement>(null)
  const rotation = useRef<Animation>(null)

  useEffect(() => {
    const node = rotor.current
    if (!node) return
    const animation = node.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 1200, iterations: Infinity, easing: 'linear' },
    )
    animation.playbackRate = 0
    animation.pause()
    rotation.current = animation
    return () => {
      animation.cancel()
      rotation.current = null
    }
  }, [])

  useEffect(() => {
    const current = rotation.current
    if (!current) return
    const animation = current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let previous: number | undefined
    let speed = animation.playbackRate
    const target = busy ? 1 : 0
    function tick(now: number) {
      const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.04)
      previous = now
      speed += (target - speed) * (1 - Math.exp(-dt / 0.12))
      if (Math.abs(target - speed) < 0.005) speed = target
      animation.updatePlaybackRate(speed)
      if (speed !== target) frame = requestAnimationFrame(tick)
      else if (!busy) animation.pause()
    }
    function sync() {
      cancelAnimationFrame(frame)
      previous = undefined
      if (document.hidden || reduced.matches) {
        animation.pause()
        if (reduced.matches) {
          animation.currentTime = 0
          animation.playbackRate = speed = 0
        }
        return
      }
      animation.play()
      frame = requestAnimationFrame(tick)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      animation.pause()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
    }
  }, [busy])

  return (
    <Button
      {...props}
      shape={variant === 'header' ? 'circle' : 'pill'}
      width={variant === 'plain' ? 'compact' : 'default'}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={variant === 'header' ? styles.header : styles.refresh}
    >
      <svg className={styles.pose} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <g ref={rotor} className={styles.rotor}>
          <path
            d="M7.2 11.5a10 10 0 0 1 18.2.5M24.8 20.5a10 10 0 0 1-18.2-.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            className={styles.accent}
            d="m21 11.5 5.7 2.5.5-6.4"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="m11 20.5-5.7-2.5-.5 6.4"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </Button>
  )
}
