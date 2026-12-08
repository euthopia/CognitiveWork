// One sheet, in the Univer editor (an iframe of our own page, app://./cw-sheets/). The app loads
// the workbook into it, then saves what it sends back, one save at a time with the version it
// holds. If someone or a Bot saved meanwhile, it loads their version and says so.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { parseAtlasError } from '../../api/errors'
import { toast } from '../../components/ui/toast'
import { locale, t } from '../../i18n'

import { cwApi } from './api.ts'
import { hostMessage, parseEditorMessage } from './protocol.ts'
import { cwKeys, sheetQuery } from './queries.ts'
import { SaveQueue } from './saveQueue.ts'

const EDITOR_URL = () => {
  const url = new URL('/cw-sheets/index.html', window.location.origin)

  url.search = new URLSearchParams({ lang: locale }).toString()

  return url.toString()
}

export function SheetEditor({
  teamId,
  sheetId,
  readOnly,
}: {
  teamId: string
  sheetId: string
  readOnly: boolean
}) {
  const queryClient = useQueryClient()
  const { data: sheet } = useQuery(sheetQuery(teamId, sheetId))
  const frame = useRef<HTMLIFrameElement>(null)
  const ready = useRef(false)
  const queue = useRef<SaveQueue | null>(null)
  const load = useRef<() => void>(() => {})

  // A new queue and a load for each version read from the server: on open, and after a conflict.
  // A refetch that brings nothing newer than this editor saved itself changes nothing in it.
  useEffect(() => {
    if (!sheet) return
    const current = queue.current

    if (current && !current.stopped && sheet.version <= current.version) return
    queue.current = new SaveQueue(
      sheet.version,
      async (version, snapshot) =>
        (await cwApi().cwSheetSave(teamId, sheetId, { version, snapshot })).version,
      {
        isConflict: (error) => parseAtlasError(error).code === 'sheet_conflict',
        onConflict: () => {
          toast.error(
            t('This sheet changed while you were editing'),
            t('Showing the latest version. Check that your last change is still there.'),
          )
          void queryClient.invalidateQueries({ queryKey: cwKeys.sheet(teamId, sheetId) })
        },
        onError: (error) => {
          toast.apiError(t('Could not save the sheet'), error)
          // Sheets was turned off meanwhile: the page reads the switch again and says so.
          if (parseAtlasError(error).code === 'sheets_disabled')
            void queryClient.invalidateQueries({ queryKey: cwKeys.features(teamId) })
        },
        onSaved: () =>
          void queryClient.invalidateQueries({ queryKey: cwKeys.sheets(teamId), exact: true }),
      },
    )
    load.current = () =>
      frame.current?.contentWindow?.postMessage(
        hostMessage({ type: 'load', snapshot: sheet.snapshot, readOnly }),
        window.location.origin,
      )
    // The editor may be up already (a newer version after a conflict): load into it now.
    if (ready.current) load.current()
  }, [sheet, readOnly, teamId, sheetId, queryClient])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const editor: MessageEventSource | null = frame.current?.contentWindow ?? null

      if (!editor || event.source !== editor) return
      if (event.origin !== window.location.origin) return
      const message = parseEditorMessage(event.data)

      if (message?.type === 'ready') {
        ready.current = true
        load.current()
      } else if (message?.type === 'changed' && !readOnly) {
        queue.current?.push(message.snapshot)
      }
    }

    window.addEventListener('message', onMessage)

    return () => window.removeEventListener('message', onMessage)
  }, [readOnly])

  return (
    <iframe
      ref={frame}
      src={EDITOR_URL()}
      title={sheet?.title ?? t('Sheets')}
      className="h-full w-full flex-1 border-0 bg-surface"
      data-testid="cw-sheet-editor"
    />
  )
}
