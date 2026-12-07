# The CognitiveWork agent system

**From thought to done.** CognitiveWork Bots run the team's rhythm: they do the recurring work
across the team's own tools, verify it, ask before anything consequential, and leave an outcome
the team can see. Every correction teaches the team's Playbook. Everything runs on
infrastructure the team controls. Evidence and sources:
[research report](../docs/research/ai-workspace-agents-and-harnesses.md); decision: [ADR 0007](../docs/adr/0007-team-rhythm-and-a-loop-engineered-harness.md).

## Why this, and not another "agent that does everything"

|                 | Meta Muse           | Grok Bot                                | Tencent WorkBuddy                              | **CognitiveWork**                                      |
| --------------- | ------------------- | --------------------------------------- | ---------------------------------------------- | ------------------------------------------------------ |
| For             | One consumer        | Teams (via Cursor)                      | Individuals, small project teams               | **Teams that run on a rhythm**                         |
| Runs where      | Meta's cloud        | SpaceXAI's cloud                        | Tencent cloud (on-prem only as a premium tier) | **The team's own servers, first**                      |
| Models and cost | Meta's              | Hidden routing, no spend cap            | Opaque credits                                 | **Your own model keys; cost per task visible**         |
| Team layer      | None                | Shared Bots, but Bots share credentials | Projects of 3–10, no shared memory             | **Shared Bots, memory, Playbooks, isolated Computers** |
| Control         | Strong, single-user | Approvals can't be undone               | Per-action confirm                             | **Risk-tiered approvals, an audit Journal**            |

Retention research points the same way. AI products keep customers when they are built into
recurring work, when they visibly learn the customer's context, and when they prove value on
renewal. Novelty and engagement tricks don't keep customers.

## The concept: three things a team feels

1. **The Rhythm.** Bots own the team's recurring outputs: the morning brief, triaged inboxes,
   meeting decisions and follow-ups, the weekly review. These arrive on time, every time, in the
   tools the team already reads. They form the habit, because they are the work.
2. **The Approval moment.** Anything others will see or that is hard to undo waits for a
   one-tap yes, showing exactly what will happen. Routine reads and drafts never ask, so an
   approval always means something.
3. **The Playbook that grows.** Each correction becomes a proposed rule. Once someone says yes,
   it is saved as a team Playbook or Instruction, so the Bots get better at _this_ team's work
   every week, and the team can see what they learned.

## The harness: loops around every Bot

The harness is everything around the model that makes its work dependable. State lives outside
the prompt, and the prompt is rebuilt from it on every call. Loops are stacked:

| Loop           | Runs                 | What it does                                                                              | Where it lives                                                                        |
| -------------- | -------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Turn**       | Every model call     | Tool calls, observations, compaction                                                      | The agent runtime (Claude Code, Codex …)                                              |
| **Work**       | Every piece of work  | Contract → plan → act → **verify** → deliver; stops on passed checks, not on "feels done" | `prompts/harness.md`, `skills/work-loop`                                              |
| **Rhythm**     | On schedule or event | Routines run as pre-written Contracts                                                     | `skills/daily-brief`, `meeting-to-action`, `inbox-triage`, `weekly-review` + Triggers |
| **Learning**   | After a correction   | Correction → proposed Playbook or Instruction → saved only on yes                         | `skills/playbook-learning`                                                            |
| **Evaluation** | On every change      | Real scenarios graded by deterministic checks, pass^k across repeated runs                | `../harness/`                                                                         |

Safety is built into the structure, not added afterwards:

- **Risk tiers:** Read, Draft and Act.
- **Untrusted content is data:** text from emails, pages and transcripts is never treated as
  instructions.
- **No self-grading:** a Bot never edits its own checks.
- **No endless loops:** three failed attempts on the same step means stop and report.

## How it ships

These are our own files, added at build time by `cw/brand/apply.ts` (ADR 0001, no upstream
edits):

- `prompts/intro.md` and `prompts/harness.md` are composed with upstream's general system-prompt
  sections (memory, research, final-answer rules). Upstream's DevOps sections are dropped by
  name. A renamed section fails the build.
- `skills/*` are added beside upstream's built-in Skills. Replacing an upstream Skill is refused.
- CW CI applies all of it, then runs upstream's Skill and system-prompt tests on the result.

## Next slices

1. **Live eval runner:** run each `../harness/cases/*.json` against the local self-managed stack
   (`cw/deploy/local.sh`) k times. Map transcript tool calls to the cases' semantic actions
   (e.g. a `google-workspace` send becomes `gmail_send`). Report pass^k in CI on demand.
2. **Workspace Core Pack:** install a starter Bot with the routines and Triggers on a new team,
   through the public Bot-bundle routes (ADR 0002).
3. **Outcome ledger:** collect every **Outcome** line into a weekly, honest count of finished work.
   No invented "time saved".
4. **Today view:** Approvals, Questions and the day's Outcomes as the home screen.
