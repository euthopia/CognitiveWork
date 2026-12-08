// Builds a CognitiveWork Pack (ADR 0002) as a Bot-bundle ZIP that upstream's import routes take:
//
//   bun cw/packs/pack.ts <pack> [out.zip]        validate and write the bundle
//
// A pack is cw/packs/<pack>/manifest.json (a `nuphos-template` bundle: one Bot, its standing
// instructions, routines and requirements) plus any files it names, such as an avatar. It is
// validated against upstream's own schema, so a format change upstream fails here first.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { botBundleSchema } from '../../apps/backend/src/lib/agent/bot-import/manifest.ts'
import { zip } from './zip.ts'

const here = import.meta.dirname

export function buildPack(pack: string): Uint8Array {
  const dir = join(here, pack)
  const text = readFileSync(join(dir, 'manifest.json'), 'utf8')
  const manifest = botBundleSchema.parse(JSON.parse(text))
  const files = [{ name: 'manifest.json', data: new TextEncoder().encode(text) }]
  for (const bot of manifest.bots) {
    if (bot.avatar) files.push({ name: bot.avatar, data: readFileSync(join(dir, bot.avatar)) })
  }
  return zip(files)
}

if (import.meta.main) {
  const [pack, out] = process.argv.slice(2)
  if (!pack) {
    console.error('Usage: bun cw/packs/pack.ts <pack> [out.zip]')
    process.exit(2)
  }
  const bytes = buildPack(pack)
  writeFileSync(out ?? `${pack}.zip`, bytes)
  console.log(`Wrote ${out ?? `${pack}.zip`} (${bytes.length} bytes)`)
}
