// IPC handlers for CognitiveWork's features, spread into upstream's team channels by
// cw/patches/sheets-desktop.patch.
import * as cw from './atlas'

export const cwChannels = {
  'cw:features:get': (_e: unknown, teamId: string) => cw.cwFeaturesGet(teamId),
  'cw:features:set': (_e: unknown, teamId: string, features: { sheets: boolean }) =>
    cw.cwFeaturesSet(teamId, features),
  'cw:sheets:list': (_e: unknown, teamId: string) => cw.cwSheetsList(teamId),
  'cw:sheets:create': (_e: unknown, teamId: string, title: string) =>
    cw.cwSheetCreate(teamId, title),
  'cw:sheets:get': (_e: unknown, teamId: string, sheetId: string) => cw.cwSheetGet(teamId, sheetId),
  'cw:sheets:save': (
    _e: unknown,
    teamId: string,
    sheetId: string,
    input: { version: number; snapshot?: unknown; title?: string },
  ) => cw.cwSheetSave(teamId, sheetId, input),
  'cw:sheets:delete': (_e: unknown, teamId: string, sheetId: string) =>
    cw.cwSheetDelete(teamId, sheetId),
}
