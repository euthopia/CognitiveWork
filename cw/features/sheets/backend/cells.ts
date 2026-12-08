// The cells format Bots read and write, and its conversion to and from Univer's workbook
// snapshot (IWorkbookData), which is what the desktop editor loads and saves. Only the fields
// both sides need are typed here; the editor's snapshot can carry more (styles, widths), which
// a read keeps and a cells write replaces.
import { randomUUID } from 'node:crypto'

import { z } from 'zod'

export const LIMITS = { sheets: 20, rows: 5_000, columns: 200, bytes: 4 * 1024 * 1024 }

/** Univer's CellValueType. */
const CELL_TYPE = { string: 1, number: 2, boolean: 3 } as const

export type CellValue = string | number | boolean | null
export type Cells = { sheets: { name: string; rows: CellValue[][] }[] }

export type SnapshotCell = { v?: CellValue; f?: string; t?: number }
export type SnapshotSheet = {
  id: string
  name: string
  rowCount: number
  columnCount: number
  cellData: Record<number, Record<number, SnapshotCell>>
  [other: string]: unknown
}
export type Snapshot = {
  id: string
  name: string
  appVersion: string
  locale: string
  styles: Record<string, unknown>
  sheetOrder: string[]
  sheets: Record<string, SnapshotSheet>
  [other: string]: unknown
}

const cellValue = z.union([z.string().max(32_768), z.number().finite(), z.boolean(), z.null()])

export const cellsSchema = z
  .object({
    sheets: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(100),
            rows: z.array(z.array(cellValue).max(LIMITS.columns)).max(LIMITS.rows),
          })
          .strict(),
      )
      .min(1)
      .max(LIMITS.sheets),
  })
  .strict()
  .refine(
    (cells) => new Set(cells.sheets.map((s) => s.name.toLowerCase())).size === cells.sheets.length,
    'Sheet names must be unique',
  )

export const parseCells = (input: unknown) => cellsSchema.safeParse(input)

function toCell(value: CellValue): SnapshotCell | undefined {
  if (value === null || value === '') return undefined
  if (typeof value === 'string' && value.startsWith('=')) return { f: value }
  if (typeof value === 'number') return { v: value, t: CELL_TYPE.number }
  if (typeof value === 'boolean') return { v: value, t: CELL_TYPE.boolean }

  return { v: value, t: CELL_TYPE.string }
}

export function cellsToSnapshot(title: string, cells: Cells): Snapshot {
  const sheets: Record<string, SnapshotSheet> = {}
  const sheetOrder: string[] = []

  for (const { name, rows } of cells.sheets) {
    const id = randomUUID()
    const cellData: SnapshotSheet['cellData'] = {}
    let width = 0

    rows.forEach((row, r) => {
      width = Math.max(width, row.length)
      row.forEach((value, c) => {
        const cell = toCell(value)

        if (!cell) return
        const at = cellData[r] ?? {}

        at[c] = cell
        cellData[r] = at
      })
    })
    sheets[id] = {
      id,
      name,
      rowCount: Math.max(100, rows.length + 50),
      columnCount: Math.max(20, width + 5),
      cellData,
    }
    sheetOrder.push(id)
  }

  return {
    id: randomUUID(),
    name: title,
    appVersion: '0.1.0',
    locale: 'enUS',
    styles: {},
    sheetOrder,
    sheets,
  }
}

// eslint-disable-next-line sonarjs/function-return-type -- a cell holds text, a number or a boolean
function fromCell(cell: SnapshotCell | undefined): CellValue {
  if (!cell) return null
  if (typeof cell.f === 'string' && cell.f !== '') {
    return cell.f.startsWith('=') ? cell.f : `=${cell.f}`
  }
  if (cell.v === undefined || cell.v === null) return null
  if (cell.t === CELL_TYPE.boolean) return cell.v === true || cell.v === 1 || cell.v === 'TRUE'

  return cell.v
}

/** Dense rows up to the last used row and column of each sheet, in the workbook's order. */
export function snapshotToCells(snapshot: Snapshot): Cells {
  return {
    sheets: snapshot.sheetOrder.flatMap((id) => {
      const sheet = snapshot.sheets[id]

      if (!sheet) return []
      const rowKeys = Object.keys(sheet.cellData).map(Number)
      const height = rowKeys.length ? Math.max(...rowKeys) + 1 : 0
      const rows: CellValue[][] = []

      for (let r = 0; r < height; r++) {
        const row = sheet.cellData[r] ?? {}
        const used = Object.keys(row)
          .map(Number)
          .filter((c) => fromCell(row[c]) !== null)
        const width = used.length ? Math.max(...used) + 1 : 0

        rows.push(Array.from({ length: width }, (_, c) => fromCell(row[c])))
      }

      // A row with nothing in it reads as [null], so row numbers keep their place.
      return [{ name: sheet.name, rows: rows.map((row) => (row.length ? row : [null])) }]
    }),
  }
}

/** A snapshot from the editor: the shape we rely on, and within the size limit. */
export const snapshotSchema = z
  .custom<Snapshot>((value) => {
    if (!value || typeof value !== 'object') return false
    const s = value as Partial<Snapshot>

    return (
      Array.isArray(s.sheetOrder) &&
      s.sheetOrder.length > 0 &&
      s.sheetOrder.length <= LIMITS.sheets &&
      !!s.sheets &&
      typeof s.sheets === 'object' &&
      s.sheetOrder.every((id) => typeof id === 'string' && !!s.sheets?.[id])
    )
  }, 'Expected a workbook snapshot')
  .refine(
    (s) => Buffer.byteLength(JSON.stringify(s)) <= LIMITS.bytes,
    'The workbook must fit within 4 MB',
  )
