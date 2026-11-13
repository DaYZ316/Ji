import { useEffect } from 'react'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { BackLink } from '@/shared/ui/BackLink'
import { useJio } from '@/shared/jio/context'
import { JioTask } from './JioTask'

export function JioPage() {
  const { id } = useParams()
  const { t } = useTranslation('jio')
  const jio = useJio()
  useEffect(() => {
    if (id) jio.select(id)
  }, [id, jio])
  return (
    <Shell wide contentLang="zh-CN">
      {/* The /ai workspace is not open yet, so only task details render here. */}
      {id && (
        <>
          <BackLink to="/ai" label={t(($) => $.back)} />
          <JioTask key={id} id={id} />
        </>
      )}
    </Shell>
  )
}
