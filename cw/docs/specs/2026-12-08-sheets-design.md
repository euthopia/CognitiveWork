# Sheets: Bots build spreadsheets, people check and edit them

## Why

The owner's goal: **Bots build sheets.** A Bot that runs the team's rhythm (ADR 0007) produces
tables people actually use, such as a weekly pipeline, a meeting's action list or a cost
breakdown. Today those end up as chat text or a Board. A real spreadsheet, with formulas people
can open, check and adjust, is the natural format for that work.

Each workspace (team) decides whether to turn Sheets on.

## Goals

- A Bot creates, reads and updates a team sheet through a Skill, in a simple cells format.
  Strings starting with `=` are formulas.
- People open the team's sheets in the desktop app, see the formulas calculated, and edit them.
  Edits save to the backend.
- An Administrator turns Sheets on or off for the workspace. Off by default.
- Tested end to end in the real app on the CognitiveWork build. The core workspace e2e chains
  run in CI on that build too.

## Non-goals (for now)

- **Live co-editing, Excel/Word import and export, printing, charts, comments:** these are
  Univer's paid server features. Concurrent saves are caught by a version check instead (see
  below).
- **Univer Docs and Slides.** Docs is a later step on the same plumbing.
- **iOS, Android and the web client.**

## Anti-goals

- A Bot silently overwriting a person's edits. Every write carries the version it read.
- A feature that only works on a CognitiveWork-hosted server. It runs on the self-managed stack.
- Watermarked or licence-restricted parts. Only Univer's Apache-2.0 core is used.

## Approaches considered

1. **Native feature, overlays plus a small patch series (chosen).** The backend routes and the
   desktop page are our own files. A few registration lines in upstream files are kept as
   checked patches (ADR 0008). Bots and people see the same sheets in the same app.
2. **A separate web app in the desktop's browser tab.** Touches no upstream file, but needs its
   own sign-in and has no sidebar entry, so it would feel bolted on.
3. **Sheets as Boards.** Boards are self-contained HTML of up to 4 MB, and Univer alone is about
   that size. It would also lose the cells API that lets Bots read people's edits.

## Design

### Backend (overlay: `apps/backend/src/cw/`)

- **`cw_team_features`:** one document per team, `{ teamId, sheets, updatedAt, updatedBy }`.
  - `GET /teams/:teamId/cw/features` is for any member.
  - `PUT` is for an Administrator only.
- **`cw_sheets`:** `{ teamId, title, botId, snapshotJson, version, createdBy, createdAt,
updatedAt, deletedAt? }`. `snapshotJson` is Univer's workbook snapshot (`IWorkbookData`)
  stored as opaque JSON, like Board items.
- **Routes under `/teams/:teamId/cw/sheets`.** Every route answers `403 sheets_disabled` while
  the switch is off. Viewers read; Editors and Administrators write.

  | Route            | What it does                                                                          |
  | ---------------- | ------------------------------------------------------------------------------------- |
  | `GET /`          | Summaries of the team's sheets                                                        |
  | `POST /`         | Create from `{ title, botId?, cells? }`                                               |
  | `GET /:id`       | `{ id, title, botId, version, snapshot }`, for the editor                             |
  | `GET /:id/cells` | `{ version, sheets: [{ name, rows }] }`, for Bots                                     |
  | `PUT /:id`       | `{ version, title?, cells? \| snapshot? }`. A stale version gets `409 sheet_conflict` |
  | `DELETE /:id`    | Deletes the sheet                                                                     |

- **Cells ↔ snapshot conversion** is a pure module with unit tests.
  - Limits: 20 sheets, 5,000 rows, 200 columns, 4 MB in all.
  - A cell is `string | number | boolean | null`. A string starting with `=` becomes a
    formula.
- **Patch:** `teams.ts` mounts the routes.

### Bots (overlay Skill: `cw/agent/skills/cognitivework-sheets`)

- `SKILL.md` and `scripts/sheets-api.sh`, which calls the backend through upstream's
  `_runtime/scripts/nuphos-api.sh` with the conversation's token, as the Boards Skill does.
- The Skill tells the Bot to read before writing, and to send the version it read. On a `409`
  it re-reads, merges and retries.
- The prompt and Skill follow ADR 0007: say what changed, and don't claim time saved.

### Desktop

- **The editor** (`cw/features/sheets/editor`): a small Vite app with its own `package.json`,
  using `@univerjs/presets` and `@univerjs/preset-sheets-core`. It is built into
  `apps/desktop/public/cw-sheets/` and runs in an iframe at `app://./cw-sheets/index.html`.
  - The iframe keeps Univer's React, CSS and roughly 4 MB out of the app bundle and out of
    upstream's lockfile.
  - It talks to the host only through `postMessage`, with a typed and unit-tested protocol:
    - **host → editor:** `load { snapshot, readOnly }`
    - **editor → host:** `ready`, then `changed { snapshot }`, sent at most once a second while
      editing
- **The host** (overlay: `apps/desktop/src/cw/sheets/`):
  - **Sheets page:** the list, with title, the Bot that made it and when it changed. Opening a
    sheet shows the editor.
  - **Saving:** the host saves `changed` snapshots with the version it holds. On `409` it shows
    a toast and reloads the latest version.
  - **Repo rules:** reads use TanStack Query, errors go to the toast, and components come from
    Base UI and the repo's own UI kit.
  - **The switch:** a `Switch` row in workspace settings for Administrators. While Sheets is off,
    the page explains that and, for an Administrator, offers the same switch.
- **IPC** (overlay): `electron/main/channels-cw.ts` and `electron/preload-parts/api-cw.ts`.
- **Patches:** preload (spread `cwApi`), main channels (spread `cwChannels`), the page route,
  the sidebar entry and the settings row.

### Testing

- **Unit:** the conversion, the routes (switch, roles, conflict, limits), the editor protocol and
  the host's save logic.
- **E2E:** a `cw` chain on the CognitiveWork build. It covers:
  - sign in
  - Sheets off shows the explanation
  - an Administrator turns Sheets on
  - a sheet created through the API, as the Bot's Skill does, appears in the list
  - opening it shows the calculated formula
  - an edit in the editor saves to the backend
  - a stale write gets `409`, and an editor holding the old version loads the newer one, with a
    notice, instead of saving over it
  - turning Sheets off hides it from an open page and keeps the sheets
- **CI:** a `cw-e2e` workflow runs on the applied tree, on Linux runners. A pull request that
  changes our features, patches or the brand runs the `cw` chain. A dispatch and every release
  also run upstream's chains `1`, `1b`, `2`, `2b` and `bots`. They take 11 to 15 minutes each,
  which is too many minutes for every pull request on GitHub Free.
- **Editor saves:** the editor reports a person's sheet commands, plus undo and redo, a second
  after the last one. Univer's own work on load (the cell editor's `doc.*` commands, formula
  recalculation) is not an edit, so opening a sheet saves nothing.

## Left to the builder

The exact upstream files and lines the patches register in, the Univer package versions, and
the list styling, within the repo's rules.
