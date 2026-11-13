import './styles/index.css'
import { createStartupScreen } from '@/shared/ui/startup/startupScreen'

const screen = createStartupScreen()
import('@/app/mountApp').catch(() => screen.fail())
if (import.meta.hot) import.meta.hot.dispose(() => screen.dispose())
