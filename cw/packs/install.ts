// Installs a CognitiveWork Pack into a team through the backend's public Bot-import routes
// (ADR 0002): preview, then apply on the target the server chose. Schedules arrive switched
// off; the Bot asks for the owner's hours and time zone, then turns them on.
//
//   CW_TOKEN=<session token> bun cw/packs/install.ts <pack> <api url> <team id>
//
// The team needs an active agent runtime (Settings → Computers, or pair one), since an
// imported Bot runs on it.
import { buildPack } from './pack.ts'

type Target = { runtimeId?: string; agentRuntime?: string }
type Batch = {
  id: string
  target: Target | null
  items: { key: string; state: string; warnings: string[] }[]
}

async function call(url: string, init: RequestInit): Promise<Batch> {
  const response = await fetch(url, init)
  const body = (await response.json()) as Batch & { error?: { code: string; message: string } }
  if (!response.ok || body.error) {
    throw new Error(
      `${body.error?.code ?? response.status}: ${body.error?.message ?? 'request failed'}`,
    )
  }
  return body
}

export async function installPack(pack: string, api: string, teamId: string, token: string) {
  const auth = { Authorization: `Bearer ${token}` }
  const preview = await call(
    `${api}/agent/bot-imports/preview?teamId=${encodeURIComponent(teamId)}`,
    {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/zip' },
      body: buildPack(pack),
    },
  )
  // The same pack bytes reuse the same batch: once applied, installing again is a no-op.
  if (!preview.items.some((i) => i.state === 'pending')) return preview
  const query = new URLSearchParams({ teamId })
  if (preview.target?.runtimeId) query.set('runtimeId', preview.target.runtimeId)
  if (preview.target?.agentRuntime) query.set('agentRuntime', preview.target.agentRuntime)
  return call(`${api}/agent/bot-imports/${preview.id}/apply?${query}`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({
      botKeys: preview.items.filter((i) => i.state === 'pending').map((i) => i.key),
      chatKeys: [],
      enableSchedules: false,
    }),
  })
}

if (import.meta.main) {
  const [pack, api, teamId] = process.argv.slice(2)
  const token = process.env.CW_TOKEN
  if (!pack || !api || !teamId || !token) {
    console.error(
      'Usage: CW_TOKEN=<session token> bun cw/packs/install.ts <pack> <api url> <team id>',
    )
    process.exit(2)
  }
  const result = await installPack(pack, api.replace(/\/$/, ''), teamId, token)
  for (const item of result.items) {
    console.log(
      `${item.key}: ${item.state}${item.warnings.length ? ` (${item.warnings.join('; ')})` : ''}`,
    )
  }
}
