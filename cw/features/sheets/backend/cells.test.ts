import { describe, expect, test } from 'bun:test'

import { cellsToSnapshot, LIMITS, parseCells, snapshotToCells } from './cells'

describe('cells and Univer snapshots', () => {
  test("a Bot's rows become a workbook, formulas included, and read back the same", () => {
    const cells = {
      sheets: [
        {
          name: 'Pipeline',
          rows: [
            ['Deal', 'Value', 'Won'],
            ['Acme', 1200, true],
            ['Globex', 800, false],
            ['Total', '=SUM(B2:B3)', null],
          ],
        },
      ],
    }
    const snapshot = cellsToSnapshot('Q4 pipeline', cells)

    expect(snapshot.name).toBe('Q4 pipeline')
    expect(snapshot.sheetOrder).toHaveLength(1)
    const sheet = snapshot.sheets[snapshot.sheetOrder[0]!]!

    expect(sheet.name).toBe('Pipeline')
    expect(sheet.cellData[3]![1]).toEqual({ f: '=SUM(B2:B3)' })
    expect(sheet.cellData[1]![1]).toEqual({ v: 1200, t: 2 })
    expect(sheet.cellData[0]![0]).toEqual({ v: 'Deal', t: 1 })
    expect(sheet.cellData[3]![2]).toBeUndefined()
    // Room to keep working beyond the data.
    expect(sheet.rowCount).toBeGreaterThanOrEqual(100)
    expect(sheet.columnCount).toBeGreaterThanOrEqual(20)

    // Read back the same, except that a row ends at its last value.
    const expected = structuredClone(cells)

    expected.sheets[0]!.rows[3] = ['Total', '=SUM(B2:B3)']
    expect(snapshotToCells(snapshot)).toEqual(expected)
  })

  test('reading a sheet a person edited gives the values they typed, and formulas as =…', () => {
    const snapshot = cellsToSnapshot('Edited', { sheets: [{ name: 'S', rows: [[1]] }] })
    const sheet = snapshot.sheets[snapshot.sheetOrder[0]!]!

    // Univer stores a calculated formula with both f and its last value v.
    sheet.cellData[2] = { 0: { f: 'A1*2', v: 2 } }

    expect(snapshotToCells(snapshot).sheets[0]!.rows).toEqual([[1], [null], ['=A1*2']])
  })

  test('cells over the limits, or of the wrong kind, are refused', () => {
    const tooWide = [Array.from({ length: LIMITS.columns + 1 }, () => 1)]

    expect(parseCells({ sheets: [{ name: 'S', rows: tooWide }] }).success).toBe(false)
    expect(parseCells({ sheets: [{ name: 'S', rows: [[{ nested: true }]] }] }).success).toBe(false)
    expect(parseCells({ sheets: [] }).success).toBe(false)
    expect(parseCells({ sheets: [{ name: 'S', rows: [['ok', 2, false, null]] }] }).success).toBe(
      true,
    )
  })

  test('sheet names are unique, as a workbook needs', () => {
    const result = parseCells({
      sheets: [
        { name: 'Same', rows: [] },
        { name: 'Same', rows: [] },
      ],
    })

    expect(result.success).toBe(false)
  })
})
