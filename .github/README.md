<img alt="CognitiveWork" src="../cw/brand/assets/svg/lockup-horizontal.svg" height="64">

# CognitiveWork

**From thought to done.**

CognitiveWork is the AI workspace where a team and its Bots finish real, recurring work together.
Bots run the team's rhythm: the morning brief, triaged inboxes, meeting follow-ups, the weekly
review. They work in the team's own tools, ask before anything consequential, and leave an outcome
the team can see. Everything runs on infrastructure the team controls.

It is built on the [Nuphos](https://github.com/nuphos/nuphos) engine, kept as a thin fork
([ADR 0001](../cw/docs/adr/0001-thin-fork-over-upstream-engine.md)). Upstream's files stay as
upstream wrote them. Everything that makes CognitiveWork different lives in [`cw/`](../cw), and
is applied when the product is built.

## What CognitiveWork adds

- **Bots that run the team's rhythm.** Built-in Skills for the daily brief, inbox triage, meetings
  to actions, the weekly review and learning the team's Playbook. Routine reads and drafts never
  ask. Anything others will see, or that is hard to undo, waits for a one-tap approval.
  [How the agent system works](../cw/agent/README.md).
- **Packs.** Each Pack equips a team for one kind of work. The first, **Workspace Core**, installs
  **Cadence**, the team's rhythm keeper, with its routines switched off until the owner turns them
  on. [Packs](../cw/packs/README.md).
- **Sheets.** Spreadsheets that Bots build and people edit, formulas included, on Univer's
  Apache-2.0 Sheets core. It is off for each workspace until an Administrator turns it on under
  **Settings › General › Workspace features**.
  - A write that read an old version is refused, so a Bot never overwrites a person's edit unseen.
  - The editor runs in a frame with no network access.
  - [Design](../cw/docs/specs/2026-12-08-sheets-design.md).
- **An evaluation harness.** Real scenarios, graded on what the Bot actually did, repeated to
  measure consistency (pass^k, not an average). [Harness](../cw/harness/README.md).
- **Self-managed, free hosting.** Every data service runs in our own stack. Cloudflare provides
  the free edge and Oracle Cloud Always Free VMs the hosts. There are SIT, UAT and Prod
  environments, with approvals and rollback. [Hosting](../cw/docs/hosting.md).
- **The CognitiveWork brand.** The name, icons, domain (`cognitivexr.app`), app IDs and wording
  in all 8 desktop languages are applied at build time
  ([ADR 0004](../cw/docs/adr/0004-rebrand-before-distribution.md)).

From the engine, CognitiveWork inherits:

- multiplayer Bot sessions
- unattended work through Triggers and Reminders
- approvals with a tamper-evident Journal
- about 40 Connectors plus Composio
- desktop (macOS, Windows, Linux), iOS and Android apps
- Slack and Discord

## Try it on your computer

You need Docker with about 2 GB of memory.

```bash
cw/deploy/local.sh up
```

```bash
cw/deploy/local.sh bootstrap you@example.com
```

Then, in the desktop app:

1. On the sign-in screen, choose **Self-hosted? Set API endpoint**.
2. Enter `http://localhost:3100`.
3. Sign in with the email and the code `bootstrap` printed.

[Hosting](../cw/docs/hosting.md) covers connecting a runtime and putting it on servers.

## Develop

| Where                            | What                                                                      |
| -------------------------------- | ------------------------------------------------------------------------- |
| `apps/`, `packages/`, `scripts/` | The upstream engine. Not edited here; merged from upstream weekly         |
| [`cw/features/`](../cw/features) | Our features (Sheets: backend, desktop, editor, e2e), copied in at build  |
| [`cw/patches/`](../cw/patches)   | Small diffs that register our features in upstream code (ADR 0008)        |
| [`cw/brand/`](../cw/brand)       | The brand, and `apply.ts`, which applies brand, features and patches      |
| [`cw/agent/`](../cw/agent)       | Our Skills and system prompt for every Bot                                |
| [`cw/`](../cw/README.md)         | Everything else of ours: packs, harness, deploy, release tooling, docs    |
| `.github/workflows/cw-*.yml`     | Our CI, releases, deploys and upstream sync. Upstream's workflows are off |

The app you test is always the CognitiveWork build. To get it, build a worktree with the brand,
features and patches applied, tests included:

```bash
cw/dev/applied-tree.sh
```

It prints the tree's path. Run the apps' own checks there, for example:

- `bun test` in `apps/backend`
- `pnpm test` in `apps/desktop`
- the end-to-end chain: `bun run e2e scripts/e2e/chains/cw.ts`

Our tooling tests run from the checkout:

```bash
bun test cw/brand cw/harness cw/packs cw/release
```

New work follows [ADR 0008](../cw/docs/adr/0008-features-ship-as-overlays-plus-a-small-patch-series.md):

1. Put a feature's own code in `cw/features/<name>`.
2. Copy it in with an overlay in `cw/brand/brand.json`.
3. Hook it into upstream code with a patch in `cw/patches`, which only registers things.

If an upstream change breaks a patch, the build fails on the sync pull request, which is the place
to refresh it.

The repository's working rules (pull requests, CI runner limits, environment variables) are in
the [engine's README](../README.md#working-guidelines).

## Deliver

1. Open a pull request into `main` with a Conventional Commit title.
2. **CW CI** checks the apps it touches on the CognitiveWork build. **CW E2E** runs the Sheets
   chain in the real app.
3. Squash and merge.
4. **CW Release** opens a release pull request. Merging it verifies the commit, runs the full
   end-to-end suite, tags `cw-vX.Y.Z` and deploys to SIT.
5. **CW Deploy** promotes the release to UAT, then Prod, with approval and rollback.

Every step is in [releasing.md](../cw/docs/releasing.md).

## Docs

| Doc                                        | What                                               |
| ------------------------------------------ | -------------------------------------------------- |
| [Strategy](../cw/docs/product/strategy.md) | Who it's for, target architecture and the roadmap  |
| [Glossary](../cw/CONTEXT.md)               | The words we use for the product, in docs and code |
| [Decisions](../cw/docs/adr)                | Architecture decision records                      |
| [Releasing](../cw/docs/releasing.md)       | Branches, CI, versions, environments, rollback     |
| [Hosting](../cw/docs/hosting.md)           | Local trial, servers, operations, restore          |
| [Agent system](../cw/agent/README.md)      | How Bots work, and why                             |

## License

CognitiveWork's own code (`cw/` and the `cw-*` workflows) is not open source. It is built on
Nuphos, which is Apache-2.0, Copyright Zeabur Inc. That code keeps its license; see
[LICENSE](../LICENSE) and [NOTICE](../NOTICE). "Nuphos" is a trademark of Zeabur Inc.
CognitiveWork is not affiliated with Zeabur. The Sheets editor uses Univer's Apache-2.0 core.
