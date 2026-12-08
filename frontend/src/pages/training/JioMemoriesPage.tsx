import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { BackLink } from '@/shared/ui/BackLink'
import { Button } from '@/shared/ui/Button'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { usePullRefresh } from '@/shared/lib/pageRefresh'
import { type Memory, mutation, taskWrite } from './jioApi'
import styles from './Jio.module.css'

export function JioMemoriesPage() {
  const { t } = useTranslation('jio')
  const listReveal = useReveal<HTMLElement>()
  const [memories, setMemories] = useState<Memory[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  const lock = useRef(false)
  const controller = useRef<AbortController>(undefined)
  useErrorNotification('jio-memories', error)
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    void requestJson<Memory[]>('/api/v1/ai/memories', { signal: abort.signal })
      .then((next) => {
        if (!abort.signal.aborted) setMemories(next)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setError(describeError(failure))
      })
    return () => abort.abort()
  }, [])

  usePullRefresh(async () => {
    const abort = controller.current
    if (lock.current || !abort || abort.signal.aborted) return
    try {
      const next = await requestJson<Memory[]>('/api/v1/ai/memories', { signal: abort.signal })
      if (!abort.signal.aborted) {
        setMemories(next)
        setError(undefined)
      }
    } catch (failure: unknown) {
      if (!abort.signal.aborted) setError(describeError(failure))
    }
  })

  async function change(memory: Memory, content?: string) {
    if (lock.current || !controller.current || controller.current.signal.aborted) return
    lock.current = true
    setBusy(true)
    try {
      await taskWrite(
        '/api/v1/ai/memories/' + memory.id,
        content === undefined ? 'DELETE' : 'PUT',
        { ...mutation(memory.version), ...(content === undefined ? {} : { content }) },
        controller.current.signal,
      )
      const next = await requestJson<Memory[]>('/api/v1/ai/memories', {
        signal: controller.current.signal,
      })
      if (!controller.current.signal.aborted) setMemories(next)
    } catch (failure) {
      if (!controller.current.signal.aborted) setError(describeError(failure))
    } finally {
      lock.current = false
      if (!controller.current.signal.aborted) setBusy(false)
    }
  }

  return (
    <Shell wide>
      <PageHeader
        back={<BackLink to="/ai" label={t(($) => $.back)} />}
        title={t(($) => $.memories)}
        description={t(($) => $.memoryDescription)}
        actions={
          <Link to="/profile">
            {t(($) => $.profile)} <ArrowIcon direction="up-right" />
          </Link>
        }
      />
      {memories === undefined ? (
        <LoadingState label={t(($) => $.loading)} />
      ) : !memories.length ? (
        <p ref={listReveal} className={styles.empty}>
          {t(($) => $.memoryEmpty)}
        </p>
      ) : (
        <div ref={listReveal} className={styles.memoryList}>
          {memories.map((memory) => (
            <MemoryEditor
              key={memory.id + ':' + memory.version}
              memory={memory}
              disabled={busy}
              onChange={(content) => {
                void change(memory, content)
              }}
            />
          ))}
        </div>
      )}
    </Shell>
  )
}

function MemoryEditor({
  memory,
  disabled,
  onChange,
}: {
  memory: Memory
  disabled: boolean
  onChange: (content?: string) => void
}) {
  const { t } = useTranslation('jio')
  const [content, setContent] = useState(memory.content)
  return (
    <form
      className={styles.memoryOffer}
      onSubmit={(event) => {
        event.preventDefault()
        onChange(content.trim())
      }}
    >
      <FloatingField label={t(($) => $.memoryContent)}>
        <textarea
          required
          maxLength={1000}
          value={content}
          disabled={disabled}
          onChange={(event) => setContent(event.target.value)}
        />
      </FloatingField>
      <div className={styles.actions}>
        <Button type="submit" disabled={disabled || !content.trim() || content === memory.content}>
          {t(($) => $.update)}
        </Button>
        <Button
          variant="danger-soft"
          disabled={disabled}
          onClick={() => {
            if (window.confirm(t(($) => $.deleteMemoryConfirm))) onChange()
          }}
        >
          {t(($) => $.delete)}
        </Button>
        {memory.sourceTaskId && (
          <Link to={'/ai/tasks/' + memory.sourceTaskId}>
            {t(($) => $.sourceTask)} <ArrowIcon direction="up-right" />
          </Link>
        )}
      </div>
    </form>
  )
}
