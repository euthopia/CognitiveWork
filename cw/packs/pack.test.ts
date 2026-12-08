import { describe, expect, test } from 'bun:test'

import { readBotBundle } from '../../apps/backend/src/lib/agent/bot-import/archive.ts'
import { buildPack } from './pack.ts'

describe('Workspace Core pack', () => {
  test("upstream's own Bot-bundle parser accepts it, with the routines and requirements we declare", async () => {
    const archive = await readBotBundle(buildPack('workspace-core'))
    const [bot] = archive.manifest.bots

    expect(archive.manifest.source).toEqual({
      application: 'nuphos-template',
      templateId: 'workspace-core',
      version: '1.0.0',
    })
    expect(bot?.name).toBe('Cadence')
    expect(bot?.schedules.map((s) => s.key)).toEqual([
      'daily-brief',
      'inbox-triage',
      'weekly-review',
    ])
    expect(archive.manifest.requirements?.map((r) => [r.provider, r.required])).toEqual([
      ['google', true],
      ['slack', false],
    ])
  })
})
