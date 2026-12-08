// The messages between the app (the host page) and the Sheets editor in its iframe. Both sides
// tag what they post and check what they receive, so nothing else posted to the window is read.

/** Univer's workbook snapshot, opaque here beyond the shape both sides rely on. */
export type WorkbookSnapshot = { sheetOrder: string[]; sheets: Record<string, unknown> } & Record<
  string,
  unknown
>

export type HostMessage = { type: 'load'; snapshot: WorkbookSnapshot; readOnly: boolean }
export type EditorMessage =
  | { type: 'ready' }
  /** Sent at most about once a second while someone edits. */
  | { type: 'changed'; snapshot: WorkbookSnapshot }

const SOURCE = 'cw-sheets'

export const hostMessage = (message: HostMessage) => ({ source: SOURCE, ...message })
export const editorMessage = (message: EditorMessage) => ({ source: SOURCE, ...message })

function isSnapshot(value: unknown): value is WorkbookSnapshot {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<WorkbookSnapshot>

  return Array.isArray(v.sheetOrder) && !!v.sheets && typeof v.sheets === 'object'
}

function tagged(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null
  const message = data as Record<string, unknown>

  return message.source === SOURCE ? message : null
}

export function parseHostMessage(data: unknown): HostMessage | null {
  const m = tagged(data)

  if (m?.type === 'load' && isSnapshot(m.snapshot)) {
    return { type: 'load', snapshot: m.snapshot, readOnly: m.readOnly === true }
  }

  return null
}

export function parseEditorMessage(data: unknown): EditorMessage | null {
  const m = tagged(data)

  if (m?.type === 'ready') return { type: 'ready' }
  if (m?.type === 'changed' && isSnapshot(m.snapshot))
    return { type: 'changed', snapshot: m.snapshot }

  return null
}
