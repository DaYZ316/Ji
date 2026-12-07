import { StrictMode } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { initializeAppearance } from '@/shared/lib/preferences'
import { initializeI18n } from '@/shared/i18n/i18n'
import { resources } from '@/app/i18n'
import { TooltipProvider } from '@/shared/ui/tooltip/Tooltip'
import { ToastProvider } from '@/shared/ui/toast/ToastProvider'
import { GlossaryProvider } from '@/shared/ui/glossary/GlossaryProvider'
import { installTouchHoverAction } from '@/shared/ui/touchHoverAction'

initializeAppearance()
const disposeTouchHover = installTouchHoverAction()
if (import.meta.hot) import.meta.hot.dispose(disposeTouchHover)
await initializeI18n(resources)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider>
      <ToastProvider>
        <GlossaryProvider>
          <App />
        </GlossaryProvider>
      </ToastProvider>
    </TooltipProvider>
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
