// Reads for Sheets, through TanStack Query as the app's other screens read (apps/desktop
// CLAUDE.md). Keys start with the team scope, so refreshing a team refreshes these too.
import { queryOptions } from '@tanstack/react-query'

import { cwApi } from './api.ts'

export const cwKeys = {
  features: (teamId: string) => ['team', teamId, 'cw', 'features'] as const,
  sheets: (teamId: string) => ['team', teamId, 'cw', 'sheets'] as const,
  sheet: (teamId: string, sheetId: string) => ['team', teamId, 'cw', 'sheet', sheetId] as const,
}

export const cwFeaturesQuery = (teamId: string) =>
  queryOptions({
    queryKey: cwKeys.features(teamId),
    queryFn: () => cwApi().cwFeaturesGet(teamId),
    staleTime: 30_000,
  })

/** The list refreshes while open, so a sheet a Bot just built shows up. */
export const sheetsQuery = (teamId: string) =>
  queryOptions({
    queryKey: cwKeys.sheets(teamId),
    queryFn: async () => (await cwApi().cwSheetsList(teamId)).sheets,
    refetchInterval: 10_000,
  })

/**
 * Read when a sheet opens and after a conflict; the editor holds it from then on, so nothing
 * refetches it while open. Dropped once closed: reopening reads the version saved since.
 */
export const sheetQuery = (teamId: string, sheetId: string) =>
  queryOptions({
    queryKey: cwKeys.sheet(teamId, sheetId),
    queryFn: () => cwApi().cwSheetGet(teamId, sheetId),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
