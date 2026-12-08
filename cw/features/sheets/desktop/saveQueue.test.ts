import assert from 'node:assert/strict'
import { test } from 'node:test'

import { SaveQueue } from './saveQueue.ts'

const snap = (n: number) => ({ sheetOrder: ['s'], sheets: { s: { n } } })

test('edits save in order with the version each save returns, the newest only once', async () => {
  const saved: [number, number][] = []
  let release: () => void = () => {}
  const queue = new SaveQueue(1, async (version, snapshot) => {
    saved.push([version, (snapshot.sheets.s as { n: number }).n])
    if (saved.length === 1) {
      await new Promise<void>((r) => {
        release = r
      })
    }

    return version + 1
  })

  queue.push(snap(1))
  // Typed while the first save is in flight: only the newest of these is sent next.
  queue.push(snap(2))
  queue.push(snap(3))
  release()
  await queue.idle()

  assert.deepEqual(saved, [
    [1, 1],
    [2, 3],
  ])
  assert.equal(queue.version, 3)
})

test('a conflict stops saving and reports it once, so the latest can be loaded', async () => {
  const conflicts: unknown[] = []
  const queue = new SaveQueue(
    4,
    async () => {
      throw Object.assign(new Error('conflict'), { conflict: true })
    },
    {
      isConflict: (e) => (e as { conflict?: boolean }).conflict === true,
      onConflict: (e) => conflicts.push(e),
    },
  )

  queue.push(snap(1))
  await queue.idle()
  queue.push(snap(2))
  await queue.idle()

  assert.equal(conflicts.length, 1)
  assert.equal(queue.stopped, true)
})

test('another error is reported and the next edit tries again', async () => {
  const errors: unknown[] = []
  let fail = true
  const queue = new SaveQueue(
    1,
    async (version) => {
      if (fail) throw new Error('offline')

      return version + 1
    },
    { onError: (e) => errors.push(e) },
  )

  queue.push(snap(1))
  await queue.idle()
  fail = false
  queue.push(snap(2))
  await queue.idle()

  assert.equal(errors.length, 1)
  assert.equal(queue.version, 2)
})
