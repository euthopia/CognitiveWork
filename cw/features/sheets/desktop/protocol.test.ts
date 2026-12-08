import assert from 'node:assert/strict'
import { test } from 'node:test'

import { editorMessage, hostMessage, parseEditorMessage, parseHostMessage } from './protocol.ts'

test('messages between the app and the Sheets editor are tagged and checked both ways', () => {
  const snapshot = { id: 'w', sheetOrder: ['s'], sheets: { s: {} } }

  assert.deepEqual(parseHostMessage(hostMessage({ type: 'load', snapshot, readOnly: true })), {
    type: 'load',
    snapshot,
    readOnly: true,
  })
  assert.deepEqual(parseEditorMessage(editorMessage({ type: 'ready' })), { type: 'ready' })
  assert.deepEqual(parseEditorMessage(editorMessage({ type: 'changed', snapshot })), {
    type: 'changed',
    snapshot,
  })
})

test('anything else posted to the window is ignored', () => {
  for (const data of [
    null,
    'ready',
    { type: 'ready' },
    { source: 'other', type: 'ready' },
    { source: 'cw-sheets', type: 'changed' },
    { source: 'cw-sheets', type: 'changed', snapshot: { sheetOrder: 'x' } },
    { source: 'cw-sheets', type: 'unknown' },
  ]) {
    assert.equal(parseEditorMessage(data), null, JSON.stringify(data))
  }
  assert.equal(parseHostMessage({ source: 'cw-sheets', type: 'load' }), null)
})
