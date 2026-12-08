import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { Hono } from 'hono'
import { ObjectId } from 'mongodb'

import { agentConversations } from '@/lib/agent/db/shared'
import { mintPreviewMcpToken } from '@/lib/claude-code-preview/mcp-token'
import { closeDb, connectDb } from '@/lib/db'
import { errorHandler } from '@/lib/errors'
import { teams } from '@/lib/identity/shared'
import { requireTeamMember } from '@/middleware/auth'
import {
  dispatchConversationTeamApi,
  requireUserOrConversationAuth,
} from '@/routes/teams/conversation-auth'

import { cwRoutes } from './routes'
import { sheets, teamFeatures } from './store'

import type { TeamAuthVariables } from '@/middleware/auth'
import type { ConversationTeamAuthVariables } from '@/routes/teams/conversation-auth'

type Variables = TeamAuthVariables & ConversationTeamAuthVariables

const TEAM = new ObjectId()
const OTHER_TEAM = new ObjectId()
const ADMIN = new ObjectId()
const EDITOR = new ObjectId()
const VIEWER = new ObjectId()
const BOT = `sheet-test-${TEAM.toHexString()}`
const base = `/teams/${TEAM.toHexString()}/cw`
const path = `${base}/sheets`
const other = (url: string) => url.replace(TEAM.toHexString(), OTHER_TEAM.toHexString())

// Mounted the way upstream mounts team routes, with the conversation-token gate in front, so
// these tests also prove the patch that lets Bots reach /cw/sheets.
const app = new Hono<{ Variables: ConversationTeamAuthVariables }>()
const scoped = new Hono<{ Variables: Variables }>()

app.use('*', async (c, next) => {
  if (c.req.header('Authorization')) return requireUserOrConversationAuth(c, next)
  c.set('userId', c.req.header('x-test-user') ?? EDITOR.toHexString())
  await next()
})
scoped.use('*', requireTeamMember())
scoped.use('*', dispatchConversationTeamApi)
scoped.route('/cw', cwRoutes)
app.route('/teams/:teamId', scoped)
app.onError(errorHandler)

function request(method: string, url: string, body?: object, actor = EDITOR) {
  return app.request(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-test-user': actor.toHexString() },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

const PIPELINE = {
  sheets: [
    {
      name: 'Pipeline',
      rows: [
        ['Deal', 'Value'],
        ['Acme', 1200],
        ['Total', '=SUM(B2:B2)'],
      ],
    },
  ],
}

async function create(body: object = { title: 'Q4 pipeline', cells: PIPELINE }) {
  const response = await request('POST', path, body)

  expect(response.status).toBe(201)

  return (await response.json()) as { id: string; version: number }
}

describe.skipIf(!process.env.TEST_MONGODB_URI)('CognitiveWork Sheets on MongoDB', () => {
  beforeAll(async () => {
    await connectDb()
    const now = new Date()

    await teams().insertMany(
      [TEAM, OTHER_TEAM].map((id) => ({
        _id: id,
        name: 'Sheets test team',
        avatarUrl: '',
        ownerID: ADMIN,
        contactEmails: [],
        members: [
          { userId: ADMIN, role: 'ADMINISTRATOR', joinedAt: now },
          { userId: EDITOR, role: 'EDITOR', joinedAt: now },
          { userId: VIEWER, role: 'VIEWER', joinedAt: now },
        ],
        createdAt: now,
        updatedAt: now,
      })),
    )
    await agentConversations().insertOne({
      teamId: TEAM.toHexString(),
      sessionId: BOT,
      userId: EDITOR.toHexString(),
      title: 'Cadence',
      avatar: '07-ada',
      firstMessage: '',
      messageCount: 0,
      createdAt: now,
      lastActiveAt: now,
    })
  })

  afterAll(async () => {
    const ids = [TEAM.toHexString(), OTHER_TEAM.toHexString()]

    await sheets().deleteMany({ teamId: { $in: ids } })
    await teamFeatures().deleteMany({ teamId: { $in: ids } })
    await agentConversations().deleteMany({ sessionId: BOT })
    await teams().deleteMany({ _id: { $in: [TEAM, OTHER_TEAM] } })
    await closeDb()
  })

  test('Sheets is off until an Administrator turns it on, for that workspace only', async () => {
    expect(await (await request('GET', `${base}/features`, undefined, VIEWER)).json()).toEqual({
      sheets: false,
    })
    const off = await request('GET', path)

    expect(off.status).toBe(403)
    expect(await off.json()).toMatchObject({ error: { code: 'sheets_disabled' } })

    expect((await request('PUT', `${base}/features`, { sheets: true }, EDITOR)).status).toBe(403)
    expect((await request('PUT', `${base}/features`, { sheets: true }, ADMIN)).status).toBe(200)
    expect((await request('GET', path)).status).toBe(200)
    // The other workspace is untouched.
    expect((await request('GET', other(path))).status).toBe(403)
  })

  test('a sheet made from cells reads back as cells and as a workbook for the editor', async () => {
    const sheet = await create()

    expect(sheet.version).toBe(1)

    const cells = await (
      await request('GET', `${path}/${sheet.id}/cells`, undefined, VIEWER)
    ).json()

    expect(cells).toMatchObject({ title: 'Q4 pipeline', version: 1, sheets: PIPELINE.sheets })

    const full = (await (
      await request('GET', `${path}/${sheet.id}`, undefined, VIEWER)
    ).json()) as {
      snapshot: { name: string; sheetOrder: string[] }
    }

    expect(full.snapshot.name).toBe('Q4 pipeline')
    expect(full.snapshot.sheetOrder).toHaveLength(1)

    const list = (await (await request('GET', path, undefined, VIEWER)).json()) as {
      sheets: { id: string }[]
    }

    expect(list.sheets.map((s) => s.id)).toContain(sheet.id)
  })

  test('viewers read but cannot write, and other teams cannot see the sheet', async () => {
    const sheet = await create()
    const url = `${path}/${sheet.id}`

    expect((await request('POST', path, { title: 'No' }, VIEWER)).status).toBe(403)
    expect((await request('PUT', url, { version: 1, title: 'No' }, VIEWER)).status).toBe(403)
    expect((await request('DELETE', url, undefined, VIEWER)).status).toBe(403)
    // In the other team, Sheets is off first; once on, the sheet still is not there.
    await request('PUT', other(`${base}/features`), { sheets: true }, ADMIN)
    expect((await request('GET', other(url))).status).toBe(404)
  })

  test('a write must name the version it read: a stale one is refused, not merged over', async () => {
    const sheet = await create()
    const url = `${path}/${sheet.id}`
    // A person saves from the editor...
    const saved = await request('PUT', url, {
      version: 1,
      snapshot: {
        id: 'w',
        name: 'Q4 pipeline',
        appVersion: '0.1.0',
        locale: 'enUS',
        styles: {},
        sheetOrder: ['s1'],
        sheets: {
          s1: {
            id: 's1',
            name: 'Pipeline',
            rowCount: 100,
            columnCount: 20,
            cellData: { 0: { 0: { v: 'Edited', t: 1 } } },
          },
        },
      },
    })

    expect(saved.status).toBe(200)
    expect(await saved.json()).toMatchObject({ version: 2 })

    // ...then a Bot that read version 1 tries to write.
    const stale = await request('PUT', url, { version: 1, cells: PIPELINE })

    expect(stale.status).toBe(409)
    expect(await stale.json()).toMatchObject({ error: { code: 'sheet_conflict' } })

    // The person's edit is intact, and the Bot can retry with the version it re-reads.
    const latest = (await (await request('GET', `${url}/cells`)).json()) as {
      version: number
      sheets: { rows: unknown[][] }[]
    }

    expect(latest.version).toBe(2)
    expect(latest.sheets[0]!.rows).toEqual([['Edited']])
    expect((await request('PUT', url, { version: 2, cells: PIPELINE })).status).toBe(200)
  })

  test('limits, bad snapshots and empty updates are refused', async () => {
    const sheet = await create()
    const url = `${path}/${sheet.id}`
    const tooMany = { sheets: Array.from({ length: 21 }, (_, i) => ({ name: `S${i}`, rows: [] })) }

    expect((await request('POST', path, { title: 'Big', cells: tooMany })).status).toBe(400)
    expect((await request('PUT', url, { version: 1, snapshot: { nope: true } })).status).toBe(400)
    expect((await request('PUT', url, { version: 1 })).status).toBe(400)
    expect((await request('PUT', url, { version: 1, cells: PIPELINE, snapshot: {} })).status).toBe(
      400,
    )
  })

  test("only one of your own Bots can be named as a sheet's maker", async () => {
    expect((await request('POST', path, { title: 'By Cadence', botId: BOT })).status).toBe(201)
    expect((await request('POST', path, { title: 'Not mine', botId: BOT }, ADMIN)).status).toBe(404)
  })

  test('deleting removes the sheet from the list and from reads', async () => {
    const sheet = await create()
    const url = `${path}/${sheet.id}`

    expect((await request('DELETE', url)).status).toBe(204)
    expect((await request('GET', url)).status).toBe(404)
    const list = (await (await request('GET', path)).json()) as { sheets: { id: string }[] }

    expect(list.sheets.map((s) => s.id)).not.toContain(sheet.id)
  })

  test('a Bot builds a sheet with the bundled Skill script and its conversation token', async () => {
    const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: app.fetch })

    try {
      const token = await mintPreviewMcpToken({
        userId: EDITOR.toHexString(),
        sessionId: BOT,
        teamId: TEAM.toHexString(),
        apiOrigin: server.url.origin,
      })
      const script = new URL(
        '../../lib/agent/builtin-skills/skills/cognitivework-sheets/scripts/sheets-api.sh',
        import.meta.url,
      )
      const run = async (...args: string[]) => {
        const child = Bun.spawn(['bash', fileURLToPath(script), TEAM.toHexString(), ...args], {
          env: { ...process.env, NUPHOS_TOKEN: token },
          stdout: 'pipe',
          stderr: 'pipe',
        })
        const [code, output, error] = await Promise.all([
          child.exited,
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
        ])

        expect(error).toBe('')
        expect(code).toBe(0)

        return JSON.parse(output) as Record<string, unknown>
      }

      const made = await run(
        'POST',
        '',
        JSON.stringify({ title: 'From Cadence', botId: BOT, cells: PIPELINE }),
      )

      expect(made).toMatchObject({ title: 'From Cadence', botId: BOT, version: 1 })
      const read = await run('GET', `/${String(made.id)}/cells`)

      expect(read).toMatchObject({ sheets: PIPELINE.sheets })

      // Bots reach Sheets but not the switch: turning features on is for people.
      const features = await app.request(`${base}/features`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ sheets: false }),
      })

      expect(features.status).toBe(403)
    } finally {
      await server.stop(true)
    }
  })
})
