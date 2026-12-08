// Sheets from end to end (cw/docs/specs/2026-12-08-sheets-design.md): off until an Administrator
// turns it on in Settings; a Bot builds a sheet through the API with a formula; a person opens it
// in the Univer editor, sees the formula calculated, edits a cell and the edit is saved; a write
// that read an old version is refused, and the editor loads the newer one instead of overwriting
// it; turning Sheets off hides it again.
import { client, must } from '../binding-access-scenarios.ts'
import { until } from '../processes.ts'

import type { Client } from '../binding-access-scenarios.ts'
import type { Desktop } from '../desktop.ts'
import type { Stack } from '../stack.ts'
import type { Scenario } from '../ui.ts'
import type { Frame, Page } from 'playwright-core'

const TITLE = 'Q4 pipeline'
const PIPELINE = {
  sheets: [
    {
      name: 'Pipeline',
      rows: [
        ['Deal', 'Value'],
        ['Acme', 1200],
        ['Globex', 800],
        ['Total', '=SUM(B2:B3)'],
      ],
    },
  ],
}
const OFF =
  'Sheets is off for this workspace. An Administrator can turn it on in Settings, under General.'

type Cells = { version: number; sheets: { rows: unknown[][] }[] }

let sheetId = ''

async function openSheets(desktop: Desktop, stack: Stack, id = '') {
  await desktop.openDeepLink(
    `nuphos://open?path=/teams/${stack.teamId}/sheets${id ? `/${id}` : ''}`,
  )
}

async function cells(api: Client, stack: Stack): Promise<Cells> {
  const read = await api('GET', `/teams/${stack.teamId}/cw/sheets/${sheetId}/cells`)

  must(read.status === 200, `the sheet to read back, got ${String(read.status)}`)

  return read.body as Cells
}

/** The editor's frame, once Univer has a workbook loaded in it. */
async function editor(page: Page): Promise<Frame> {
  await page.getByTestId('cw-sheet-editor').waitFor()
  let frame: Frame | undefined

  await until('the Sheets editor to load the workbook', async () => {
    frame = page.frames().find((f) => f.url().includes('/cw-sheets/index.html'))

    return frame?.evaluate(() => {
      const api = (window as { cwSheets?: { getActiveWorkbook: () => unknown } }).cwSheets

      return Boolean(api?.getActiveWorkbook())
    })
  })

  return frame!
}

/** A cell as Univer computes it, A1 notation, on the active sheet. */
async function cell(frame: Frame, a1: string): Promise<unknown> {
  return frame.evaluate((at) => {
    type Api = {
      getActiveWorkbook: () => {
        getActiveSheet: () => { getRange: (a: string) => { getValue: () => unknown } }
      } | null
    }
    const api = (window as { cwSheets?: Api }).cwSheets

    return api?.getActiveWorkbook()?.getActiveSheet().getRange(at).getValue()
  }, a1)
}

/** Selects a cell the way a click would, then types into it as a person does. */
async function type(page: Page, frame: Frame, a1: string, text: string) {
  await frame.evaluate((at) => {
    type Api = {
      getActiveWorkbook: () => {
        getActiveSheet: () => { getRange: (a: string) => { activate: () => unknown } }
      } | null
    }
    ;(window as { cwSheets?: Api }).cwSheets
      ?.getActiveWorkbook()
      ?.getActiveSheet()
      .getRange(at)
      .activate()
  }, a1)
  await frame
    .locator('#app canvas')
    .first()
    .focus()
    .catch(() => undefined)
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
}

async function sheetsSwitch(page: Page) {
  await page
    .getByRole('button', { name: /^Search/ })
    .first()
    .click()
  await page.getByRole('combobox', { name: 'Search Bots and tasks' }).fill('Team settings')
  await page.getByRole('option', { name: 'Team settings' }).first().click()
  const heading = page.getByRole('heading', { name: 'Workspace features' })

  await heading.scrollIntoViewIfNeeded()

  return page.getByRole('switch', { name: 'Sheets' })
}

export const sheetsScenarios: Scenario[] = [
  {
    name: 'Sheets is off until an Administrator turns it on in Settings',
    expected: /sheets_disabled/,
    run: async (page, stack, desktop) => {
      await openSheets(desktop!, stack)
      await page.getByText(OFF, { exact: true }).filter({ visible: true }).first().waitFor()

      const toggle = await sheetsSwitch(page)

      must((await toggle.getAttribute('aria-checked')) === 'false', 'Sheets to start off')
      await toggle.click()
      await until(
        'the switch to show Sheets on',
        async () => (await toggle.getAttribute('aria-checked')) === 'true',
      )
      const features = await client(stack.apiUrl, stack.token)(
        'GET',
        `/teams/${stack.teamId}/cw/features`,
      )

      must((features.body as { sheets: boolean }).sheets, 'the workspace to have Sheets on')
      await page.getByRole('button', { name: 'Back to app' }).click()
    },
  },
  {
    name: 'a sheet a Bot builds shows in the list and opens with its formula calculated',
    run: async (page, stack, desktop) => {
      const api = client(stack.apiUrl, stack.token)
      const made = await api('POST', `/teams/${stack.teamId}/cw/sheets`, {
        title: TITLE,
        cells: PIPELINE,
      })

      must(made.status === 201, `the sheet to be created, got ${String(made.status)}`)
      sheetId = (made.body as { id: string }).id

      await openSheets(desktop!, stack)
      const row = page
        .getByRole('list', { name: 'Sheets' })
        .getByRole('button', { name: new RegExp(TITLE) })

      await row.waitFor()
      await row.click()
      const frame = await editor(page)

      await until(
        'the Total formula to be calculated',
        async () => (await cell(frame, 'B4')) === 2000,
      )
      must((await cell(frame, 'A2')) === 'Acme', "the Bot's rows to be in the editor")
    },
  },
  {
    name: 'an edit in the editor is saved, and the formula follows it',
    run: async (page, stack) => {
      const api = client(stack.apiUrl, stack.token)
      const frame = await editor(page)

      await type(page, frame, 'B2', '2000')
      await until('the Total to follow the edit', async () => (await cell(frame, 'B4')) === 2800)
      await until('the edit to be saved', async () => {
        const saved = await cells(api, stack)

        return saved.version === 2 && saved.sheets[0]!.rows[1]![1] === 2000
      })
      const saved = await cells(api, stack)

      must(saved.sheets[0]!.rows[3]![1] === '=SUM(B2:B3)', 'the formula to be saved as a formula')
    },
  },
  {
    name: 'a stale write is refused, and the editor loads the newer sheet rather than overwrite it',
    expected: /sheet_conflict|"status":409/,
    run: async (page, stack) => {
      const api = client(stack.apiUrl, stack.token)
      const url = `/teams/${stack.teamId}/cw/sheets/${sheetId}`
      const stale = await api('PUT', url, { version: 1, cells: PIPELINE })

      must(
        stale.status === 409,
        `a write with version 1 to be refused, got ${String(stale.status)}`,
      )

      // A Bot that read the latest version renames a column while the person has the sheet open.
      const { version, sheets } = await cells(api, stack)
      const rows = sheets[0]!.rows.map((r) => [...r])

      rows[0]![0] = 'Deal name'
      const bot = await api('PUT', url, {
        version,
        cells: { sheets: [{ name: 'Pipeline', rows }] },
      })

      must(bot.status === 200, `the Bot's write to land, got ${String(bot.status)}`)

      // The person's next edit was made on the older version: it is refused and the newer loads.
      const frame = await editor(page)

      await type(page, frame, 'C1', 'Owner')
      await page
        .getByRole('region', { name: 'Notifications' })
        .getByText('This sheet changed while you were editing')
        .waitFor()
      await until(
        "the editor to load the Bot's version",
        async () => (await cell(await editor(page), 'A1')) === 'Deal name',
      )
      const latest = await cells(api, stack)

      must(latest.sheets[0]!.rows[0]![0] === 'Deal name', "the Bot's edit to be kept")
      must(latest.sheets[0]!.rows[0]![2] === undefined, 'the stale edit not to be saved over it')
    },
  },
  {
    name: 'turning Sheets off hides it again and keeps the sheets',
    expected: /sheets_disabled/,
    run: async (page, stack, desktop) => {
      const api = client(stack.apiUrl, stack.token)

      must(
        (await api('PUT', `/teams/${stack.teamId}/cw/features`, { sheets: false })).status === 200,
        'Sheets to turn off',
      )
      await openSheets(desktop!, stack)
      await page.getByText(OFF, { exact: true }).filter({ visible: true }).first().waitFor()
      must(
        (await api('PUT', `/teams/${stack.teamId}/cw/features`, { sheets: true })).status === 200,
        'Sheets to turn on',
      )
      must(
        (await cells(api, stack)).sheets[0]!.rows[0]![0] === 'Deal name',
        'the sheet to be kept while off',
      )
    },
  },
]
