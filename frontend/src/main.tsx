import { StrictMode } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import { App } from '@/app/App'
import { initializeAppearance } from '@/shared/lib/preferences'
import { initializeI18n } from '@/shared/i18n/i18n'
import { resources } from '@/app/i18n'

initializeAppearance()
await initializeI18n(resources)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Analytics
      mode={import.meta.env.PROD ? 'production' : 'development'}
      beforeSend={(event) => {
        const url = new URL(event.url)
        url.search = ''
        url.hash = ''
        return { ...event, url: url.toString() }
      }}
    />
  </StrictMode>,
)
