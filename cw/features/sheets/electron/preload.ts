// The renderer's window.api for CognitiveWork's features, spread into upstream's preload API by
// cw/patches/sheets-desktop.patch. The types live in src/cw/sheets/types.ts.
import { ipcRenderer } from 'electron'

import type { CwFeatures, SheetDetail, SheetSummary } from '../../src/cw/sheets/types'

export const cwApi = {
  cwFeaturesGet: (teamId: string): Promise<CwFeatures> =>
    ipcRenderer.invoke('cw:features:get', teamId),
  cwFeaturesSet: (teamId: string, features: CwFeatures): Promise<CwFeatures> =>
    ipcRenderer.invoke('cw:features:set', teamId, features),
  cwSheetsList: (teamId: string): Promise<{ sheets: SheetSummary[] }> =>
    ipcRenderer.invoke('cw:sheets:list', teamId),
  cwSheetCreate: (teamId: string, title: string): Promise<SheetSummary> =>
    ipcRenderer.invoke('cw:sheets:create', teamId, title),
  cwSheetGet: (teamId: string, sheetId: string): Promise<SheetDetail> =>
    ipcRenderer.invoke('cw:sheets:get', teamId, sheetId),
  cwSheetSave: (
    teamId: string,
    sheetId: string,
    input: { version: number; snapshot?: unknown; title?: string },
  ): Promise<SheetSummary> => ipcRenderer.invoke('cw:sheets:save', teamId, sheetId, input),
  cwSheetDelete: (teamId: string, sheetId: string): Promise<void> =>
    ipcRenderer.invoke('cw:sheets:delete', teamId, sheetId),
}
