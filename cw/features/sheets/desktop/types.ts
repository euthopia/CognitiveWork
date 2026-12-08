import type { WorkbookSnapshot } from './protocol.ts'

export type CwFeatures = { sheets: boolean }

export type SheetSummary = {
  id: string
  title: string
  /** The conversation ID of the Bot that made it, if a Bot did. */
  botId: string | null
  version: number
  createdAt: string
  updatedAt: string
}

export type SheetDetail = SheetSummary & { snapshot: WorkbookSnapshot }
