import { useEffect } from 'react'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { BackLink } from '@/shared/ui/BackLink'
import { useJio } from '@/shared/jio/context'
import { JioChat } from './JioChat'
import styles from './Jio.module.css'

export function JioPage() {
  const { id } = useParams()
  const { t } = useTranslation('jio')
  const jio = useJio()
  useEffect(() => {
    if (id) jio.select(id)
  }, [id, jio])
  return (
    <Shell wide>
      {id && (
        <div className={styles.taskPage}>
          <BackLink to="/ai" label={t(($) => $.back)} />
          <div className={styles.taskChatHost}>
            <JioChat key={id} id={id} active />
          </div>
        </div>
      )}
    </Shell>
  )
}
