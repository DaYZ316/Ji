import { createContext } from 'react'
import type { GlossaryTermId } from './terms'

export type GlossaryContextValue = {
  activeTerm: GlossaryTermId | null
  activeAnchor: HTMLElement | null
  panelId: string
  toggle: (term: GlossaryTermId, anchor: HTMLElement) => void
  close: () => void
}

export const GlossaryContext = createContext<GlossaryContextValue | null>(null)
