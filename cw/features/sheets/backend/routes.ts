// CognitiveWork's team routes, mounted at /teams/:teamId/cw (cw/patches/sheets-backend-routes):
//
//   GET  /features                 any member: which features this workspace has on
//   PUT  /features                 Administrators: turn a feature on or off
//   /sheets/…                      team sheets, for people (the editor) and Bots (cells)
//
// Every /sheets route answers 403 sheets_disabled while the workspace has Sheets off. Viewers
// read; Editors and Administrators write. Each write names the version it read, so a Bot never
// overwrites a person's edit unseen (409 sheet_conflict).
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { ObjectId } from 'mongodb'
import { z } from 'zod'

import { isBot } from '@/lib/agent/db/access'
import { agentConversations } from '@/lib/agent/db/shared'
import { AppError } from '@/lib/errors'
import { parseObjectId } from '@/lib/objectid'
import { zv } from '@/lib/validate'
import { requireTeamRole } from '@/middleware/auth'

import { cellsSchema, cellsToSnapshot, LIMITS, snapshotSchema, snapshotToCells } from './cells'
import { ensureSheetIndexes, sheets, sheetsEnabled, teamFeatures } from './store'

import type { Snapshot } from './cells'
import type { Sheet } from './store'
import type { TeamAuthVariables } from '@/middleware/auth'
import type { Context, MiddlewareHandler } from 'hono'

type Env = { Variables: TeamAuthVariables }
type SheetContext = Context<Env>

const edit = requireTeamRole('ADMINISTRATOR', 'EDITOR')
const admin = requireTeamRole('ADMINISTRATOR')

const title = z.string().trim().min(1).max(200)
const botId = z.string().min(1).max(128).nullable().optional()
const version = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER - 1)

const featuresSchema = z.object({ sheets: z.boolean() }).strict()
const createSchema = z.object({ title, botId, cells: cellsSchema.optional() }).strict()
const updateSchema = z
  .object({
    version,
    title: title.optional(),
    cells: cellsSchema.optional(),
    snapshot: snapshotSchema.optional(),
  })
  .strict()
  .refine((input) => !(input.cells && input.snapshot), 'Send cells or a snapshot, not both')
  .refine(
    (input) => input.title !== undefined || input.cells || input.snapshot,
    'Nothing to change',
  )

export const cwRoutes = new Hono<Env>()

// A whole workbook can be large; the cells and snapshot schemas enforce the exact limit.
cwRoutes.use('*', bodyLimit({ maxSize: LIMITS.bytes + 64 * 1024 }))
cwRoutes.use('*', async (_c, next) => {
  await ensureSheetIndexes()
  await next()
})

cwRoutes.get('/features', async (c) => {
  return c.json({ sheets: await sheetsEnabled(c.get('teamId')) })
})

cwRoutes.put('/features', admin, zv('json', featuresSchema), async (c) => {
  const input = c.req.valid('json')
  const teamId = c.get('teamId')

  await teamFeatures().updateOne(
    { teamId },
    { $set: { sheets: input.sheets, updatedAt: new Date(), updatedBy: c.get('userId') } },
    { upsert: true },
  )

  return c.json({ sheets: input.sheets })
})

const requireSheets: MiddlewareHandler<Env> = async (c, next) => {
  if (!(await sheetsEnabled(c.get('teamId')))) {
    throw new AppError(
      403,
      'sheets_disabled',
      'Sheets is off for this workspace. An Administrator can turn it on in Settings.',
    )
  }
  await next()
}

cwRoutes.use('/sheets', requireSheets)
cwRoutes.use('/sheets/*', requireSheets)

function filter(c: SheetContext) {
  return {
    _id: parseObjectId(c.req.param('sheetId') ?? '', 'sheetId'),
    teamId: c.get('teamId'),
    deletedAt: { $exists: false },
  }
}

const notFound = () => new AppError(404, 'sheet_not_found', 'Sheet not found')

function summary(
  sheet: Pick<Sheet, '_id' | 'title' | 'botId' | 'version' | 'createdAt' | 'updatedAt'>,
) {
  return {
    id: sheet._id.toHexString(),
    title: sheet.title,
    botId: sheet.botId,
    version: sheet.version,
    createdAt: sheet.createdAt,
    updatedAt: sheet.updatedAt,
  }
}

async function load(c: SheetContext) {
  const sheet = await sheets().findOne(filter(c))

  if (!sheet) throw notFound()

  return sheet
}

/** A Bot named on a sheet must be one of the caller's Bots in this team. */
async function checkBot(c: SheetContext, id: string | null | undefined) {
  if (!id) return
  const bot = await agentConversations().findOne(
    { teamId: c.get('teamId'), userId: c.get('userId'), sessionId: id },
    { projection: { kind: 1, avatar: 1 } },
  )

  if (!bot || !isBot(bot)) throw new AppError(404, 'bot_not_found', 'Bot not found')
}

const EMPTY = { sheets: [{ name: 'Sheet1', rows: [] }] }

cwRoutes.get('/sheets', async (c) => {
  const rows = await sheets()
    .find({ teamId: c.get('teamId'), deletedAt: { $exists: false } })
    .project<Pick<Sheet, '_id' | 'title' | 'botId' | 'version' | 'createdAt' | 'updatedAt'>>({
      title: 1,
      botId: 1,
      version: 1,
      createdAt: 1,
      updatedAt: 1,
    })
    .sort({ updatedAt: -1 })
    .toArray()

  return c.json({ sheets: rows.map(summary) })
})

cwRoutes.post('/sheets', edit, zv('json', createSchema), async (c) => {
  const input = c.req.valid('json')

  await checkBot(c, input.botId)
  const now = new Date()
  const sheet: Sheet = {
    _id: new ObjectId(),
    teamId: c.get('teamId'),
    title: input.title,
    botId: input.botId ?? null,
    snapshotJson: JSON.stringify(cellsToSnapshot(input.title, input.cells ?? EMPTY)),
    version: 1,
    createdBy: c.get('userId'),
    createdAt: now,
    updatedAt: now,
  }

  await sheets().insertOne(sheet)

  return c.json(summary(sheet), 201)
})

cwRoutes.get('/sheets/:sheetId', async (c) => {
  const sheet = await load(c)

  return c.json({ ...summary(sheet), snapshot: JSON.parse(sheet.snapshotJson) as Snapshot })
})

cwRoutes.get('/sheets/:sheetId/cells', async (c) => {
  const sheet = await load(c)

  return c.json({
    ...summary(sheet),
    ...snapshotToCells(JSON.parse(sheet.snapshotJson) as Snapshot),
  })
})

cwRoutes.put('/sheets/:sheetId', edit, zv('json', updateSchema), async (c) => {
  const input = c.req.valid('json')
  const current = filter(c)
  const set: Partial<Sheet> = {}

  if (input.title !== undefined) set.title = input.title
  if (input.cells) {
    const existing = await load(c)

    set.snapshotJson = JSON.stringify(cellsToSnapshot(input.title ?? existing.title, input.cells))
  }
  if (input.snapshot) set.snapshotJson = JSON.stringify(input.snapshot)

  const updated = await sheets().findOneAndUpdate(
    { ...current, version: input.version },
    { $set: set, $inc: { version: 1 }, $currentDate: { updatedAt: true } },
    { returnDocument: 'after' },
  )

  if (updated) return c.json(summary(updated))

  const latest = await sheets().findOne(current, { projection: { version: 1 } })

  if (!latest) throw notFound()
  throw new AppError(
    409,
    'sheet_conflict',
    'This sheet changed since you read it. Read it again, keep the other edits, and retry.',
    { version: latest.version },
  )
})

cwRoutes.delete('/sheets/:sheetId', edit, async (c) => {
  const result = await sheets().updateOne(filter(c), {
    $set: { title: '', snapshotJson: '{}', botId: null },
    $currentDate: { deletedAt: true, updatedAt: true },
  })

  if (!result.matchedCount) throw notFound()

  return c.body(null, 204)
})
