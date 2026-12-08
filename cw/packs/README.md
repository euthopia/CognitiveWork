# Packs

A Pack equips a team for one kind of work (ADR 0002). Each is a `nuphos-template` Bot bundle:
one Bot, its standing instructions, its routines (schedules) and the Connectors it needs. It
installs through the backend's public Bot-import routes, so no upstream code changes.

| Pack             | Bot                                   | Routines (installed switched off)                                                                  | Needs                               |
| ---------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `workspace-core` | **Cadence**, the team's rhythm keeper | Daily brief (weekdays 08:30), morning inbox triage (weekdays 08:00), weekly review (Fridays 16:00) | Google (required), Slack (optional) |

Cadence asks the owner for their working hours and time zone on its first conversation, then
turns on the routines they want. It works through the CognitiveWork Skills (`work-loop`,
`daily-brief`, `inbox-triage`, `meeting-to-action`, `weekly-review`, `playbook-learning`) that
every agent has built in.

## Build and install

```bash
bun cw/packs/pack.ts workspace-core workspace-core.zip
```

```bash
CW_TOKEN=<session token> bun cw/packs/install.ts workspace-core https://sit-api.cognitivexr.app <team id>
```

The team needs an active agent runtime, because an imported Bot runs on one. Installing the same
pack again is a no-op: the server reuses the same import batch.

`pack.test.ts` reads each built pack with upstream's own parser
(`apps/backend/src/lib/agent/bot-import/archive.ts`), so a bundle format change upstream fails
in CI before a broken pack ships. The install was verified end to end on the local self-managed
stack (`cw/deploy/local.sh`): Cadence created with its private chat, the template recorded with
its requirements, and the three routines created switched off.
