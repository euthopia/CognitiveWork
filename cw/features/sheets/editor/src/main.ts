// The Sheets editor: Univer's Apache-2.0 Sheets core in an iframe of the desktop app. It holds no
// data of its own. The app sends it a workbook to load; it sends back the workbook after edits,
// at most once a second, and the app saves it (cw/features/sheets/desktop).
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core'
import { CommandType, createUniver, mergeLocales } from '@univerjs/presets'

import '@univerjs/preset-sheets-core/lib/index.css'

import { editorMessage, parseHostMessage } from '../../desktop/protocol.ts'
import { univerLocale } from './locale.ts'

import type { EditorMessage, WorkbookSnapshot } from '../../desktop/protocol.ts'

const SAVE_EVERY_MS = 1_000
const UNDO_REDO = new Set(['univer.command.undo', 'univer.command.redo'])
const isEdit = (id: string) => id.startsWith('sheet.command.') || UNDO_REDO.has(id)

function post(message: EditorMessage) {
  window.parent.postMessage(editorMessage(message), window.location.origin)
}

async function start() {
  const locale = univerLocale(new URLSearchParams(window.location.search).get('lang'))
  const messages = (await locale.load()).default
  const { univerAPI } = createUniver({
    locale: locale.type,
    locales: { [locale.type]: mergeLocales(messages) },
    presets: [UniverSheetsCorePreset({ container: 'app' })],
  })

  // For the end-to-end tests and for debugging: the workbook as Univer computes it. The frame is
  // the app's own page and holds nothing the app does not already have.
  ;(window as { cwSheets?: typeof univerAPI }).cwSheets = univerAPI

  let timer: ReturnType<typeof setTimeout> | undefined
  let loaded = false

  univerAPI.addEvent(univerAPI.Event.CommandExecuted, (event) => {
    // A person's edit is a sheet command (typing, paste, a new tab), or undo and redo. The cell
    // editor's own doc.* commands, the formula engine's recalculation and selection are not.
    // The snapshot a second later carries the recalculated values too.
    if (!loaded || event.type !== CommandType.COMMAND || !isEdit(event.id)) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      const workbook = univerAPI.getActiveWorkbook()
      if (workbook)
        post({ type: 'changed', snapshot: workbook.save() as unknown as WorkbookSnapshot })
    }, SAVE_EVERY_MS)
  })

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return
    const message = parseHostMessage(event.data)
    if (message?.type !== 'load') return
    clearTimeout(timer)
    loaded = false
    // The unit itself, not only its facade: the next load may carry the same workbook id.
    const current = univerAPI.getActiveWorkbook()
    if (current) univerAPI.disposeUnit(current.getId())
    const workbook = univerAPI.createWorkbook(message.snapshot as never)
    workbook.setEditable(!message.readOnly)
    // Edits from here on are the person's; the load itself is not one.
    setTimeout(() => {
      loaded = true
    }, 0)
  })

  post({ type: 'ready' })
}

void start()
