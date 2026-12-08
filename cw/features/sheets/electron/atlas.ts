// The main process's calls to CognitiveWork's team routes (/teams/:teamId/cw/…), through the
// signed-in account, as upstream's atlas client calls its own routes.
import { call } from '../atlas/client'

const base = (teamId: string) => `/teams/${encodeURIComponent(teamId)}/cw`
const sheet = (teamId: string, sheetId: string) =>
  `${base(teamId)}/sheets/${encodeURIComponent(sheetId)}`

export const cwFeaturesGet = (teamId: string) => call('GET', `${base(teamId)}/features`)
export const cwFeaturesSet = (teamId: string, features: { sheets: boolean }) =>
  call('PUT', `${base(teamId)}/features`, features, { retry: false })

export const cwSheetsList = (teamId: string) => call('GET', `${base(teamId)}/sheets`)
export const cwSheetCreate = (teamId: string, title: string) =>
  call('POST', `${base(teamId)}/sheets`, { title }, { retry: false })
export const cwSheetGet = (teamId: string, sheetId: string) => call('GET', sheet(teamId, sheetId))
export const cwSheetSave = (
  teamId: string,
  sheetId: string,
  input: { version: number; snapshot?: unknown; title?: string },
) => call('PUT', sheet(teamId, sheetId), input, { retry: false })
export const cwSheetDelete = (teamId: string, sheetId: string) =>
  call('DELETE', sheet(teamId, sheetId), undefined, { retry: false })
