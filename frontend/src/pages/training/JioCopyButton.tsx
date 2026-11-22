import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useToast } from '@/shared/ui/toast/toastContext'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import styles from './JioReply.module.css'

export function JioCopyButton({ text, code = false }: { text: string; code?: boolean }) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const mounted = useRef(false)
  const copying = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
    }
  }, [])
  const label = copied ? t(($) => $.copied) : code ? t(($) => $.copyCode) : t(($) => $.copyMessage)

  async function copy() {
    if (copying.current) return
    copying.current = true
    try {
      await navigator.clipboard.writeText(text)
      if (!mounted.current) return
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1600)
    } catch {
      if (mounted.current)
        toast.show({ id: 'jio-copy', tone: 'error', title: t(($) => $.copyFailed) })
    } finally {
      copying.current = false
    }
  }

  return (
    <Tooltip content={label}>
      <Button
        className={styles.copy}
        variant="ghost"
        width="compact"
        motion="fade"
        aria-label={label}
        disabled={!text}
        data-copied={copied || undefined}
        onClick={() => {
          void copy()
        }}
      >
        <span className={styles.copyIcon}>
          <JioActionIcon name="copy" />
        </span>
        <span className={styles.checkIcon}>
          <JioActionIcon name="check" />
        </span>
        <span className={styles.srOnly} role="status">
          {copied ? t(($) => $.copied) : ''}
        </span>
      </Button>
    </Tooltip>
  )
}
