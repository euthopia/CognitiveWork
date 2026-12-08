// Where Sheets keep their data: the workspace switch and the sheets themselves. Our own
// collections (prefixed cw_), so nothing of upstream's schema changes.
import { db } from '@/lib/db'

import type { ObjectId } from 'mongodb'

export type TeamFeatures = {
  teamId: string
  sheets: boolean
  updatedAt: Date
  updatedBy: string
}

export type Sheet = {
  _id: ObjectId
  teamId: string
  title: string
  /** The conversation ID of the Bot that made it, if a Bot did. */
  botId: string | null
  /** Univer's workbook snapshot (IWorkbookData), opaque to the backend. */
  snapshotJson: string
  /** Starts at 1; every write must name the version it read. */
  version: number
  createdBy: string
  createdAt: Date
  updatedAt: Date
  deletedAt?: Date
}

export const teamFeatures = () => db().collection<TeamFeatures>('cw_team_features')
export const sheets = () => db().collection<Sheet>('cw_sheets')

let indexes: Promise<unknown> | undefined

/** Created on first use, since upstream's start-up only knows its own collections. */
export function ensureSheetIndexes() {
  indexes ??= Promise.all([
    teamFeatures().createIndex({ teamId: 1 }, { unique: true }),
    sheets().createIndex({ teamId: 1, updatedAt: -1 }),
    // A deleted sheet is kept an hour, then MongoDB removes it.
    sheets().createIndex({ deletedAt: 1 }, { expireAfterSeconds: 3600 }),
  ]).catch((error: unknown) => {
    indexes = undefined
    throw error
  })

  return indexes
}

export async function sheetsEnabled(teamId: string): Promise<boolean> {
  const features = await teamFeatures().findOne({ teamId }, { projection: { sheets: 1 } })

  return features?.sheets === true
}
