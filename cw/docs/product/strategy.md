# CognitiveWork: strategy, architecture and roadmap

Status: proposal, December 2026. Vocabulary follows [CONTEXT.md](../../CONTEXT.md); decisions
are recorded in [docs/adr](../adr).

## TL;DR

1. **Bet:** the AI workspace where a team and its Bots finish real, recurring work
   together, in the team's own tools, with every consequential action approved and recorded.
   Not "chat with an AI". **Outcomes, not answers.**
2. **Wedge:** operations-heavy teams at 10–200-person companies (founders' office, RevOps,
   customer support, marketing ops, agencies). Their work is recurring, spans many tools,
   needs approvals and is measurable. Engineering stays as one Pack among several, no longer
   the whole product.
3. **Leverage, not rewrites:** upstream (nuphos/nuphos, about 800k lines) is the engine. We
   stay a thin fork ([ADR 0001](../adr/0001-thin-fork-over-upstream-engine.md)) and win with
   three modules of our own:
   - **Packs**: each vertical as installable content ([ADR 0002](../adr/0002-packs-are-the-unit-of-extension.md))
   - **a web client**: the same app with no install ([ADR 0003](../adr/0003-web-client-as-second-window-api-adapter.md))
   - **managed Computers**: Bots that run without anyone's laptop
4. **Order:** foundations and rebrand (Phase 0), then three flagship Packs proven with ten
   design-partner teams (Phase 1), then zero-install onboarding (Phase 2), then a Pack
   marketplace and enterprise trust (Phase 3). Each phase has exit criteria; we do not start
   the next one until they are met.
5. **North star:** Weekly Approved Outcomes: finished results of Bot work that a Member
   accepted, per active Team.

## 1. Where we start: an honest assessment

### What we inherit, and it is a lot

| Capability                 | In the code today                                                                                      | Why it matters beyond engineering                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| Multiplayer agent sessions | Conversations with several Members steering one Bot live                                               | A team works _with_ a Bot, not alone in a chat box |
| Persistent Bots            | Bots with faces, instructions, private Chats, greeting, templates (`lib/agent/bots.ts`, `bot-import/`) | Each Bot is a named coworker for one job           |
| Unattended work            | Triggers (schedule, webhook, Connector event, message), Reminders, task reports                        | Recurring work happens without anyone asking       |
| Control                    | Approvals, Questions, the Inbox, permission grants, credential asks                                    | Non-engineers trust Bots that ask before acting    |
| Trust record               | Tamper-evident Journal with compliance export (`lib/journal`)                                          | Enterprise and regulated buyers need it            |
| Breadth of tools           | About 40 first-party Connectors plus Composio (thousands of SaaS apps, with event triggers)            | Ops work lives in Gmail, HubSpot, Sheets, Notion…  |
| Shared know-how            | Team Skills (versioned, synced), Memory, Knowledge                                                     | A Team's way of working compounds                  |
| Rich surfaces              | Boards, dashboards, spreadsheets, designs, a browser, split panes                                      | Output is more than text                           |
| Capture                    | Meeting bot (Recall), voice transcription, Plaud recorders                                             | Work starts in meetings and conversations          |
| Reach                      | Desktop (macOS, Windows, Linux), iOS, Android, Slack, Discord, Lark                                    | Bots meet people where they are                    |
| Engines                    | Claude Code, Codex, OpenCode and more, through ACP                                                     | Best model for the job, no lock-in                 |

**What sets it apart:** few products combine multiplayer agent sessions, unattended Bots,
approvals with a tamper-evident Journal, and self-managed hosting. That combination is the
moat; any one of them alone is not.

### What holds it back for "everyone"

1. **It looks like a DevOps console.** Kubernetes, Grafana, IAM and database views dominate
   the desktop. A marketer opening it today leaves.
2. **Install and setup friction.** A desktop app, a Runtime to sign in, a Computer to keep
   awake. Every step loses most non-technical users.
3. **A blank Bot is a blank page.** Ops users want "the thing that writes my weekly report",
   not an agent to configure.
4. **Bring-your-own subscription has limits.** Running unattended Bots on consumer Claude or
   ChatGPT plans may conflict with those providers' terms. Check each provider's current terms,
   and offer API keys or business accounts as a first-class path for unattended work.
5. **The name is not ours.** It must be rebranded before anything is distributed
   ([ADR 0004](../adr/0004-rebrand-before-distribution.md)).
6. **Upstream moves fast.** Dozens of merged PRs a week. Any deep change to its files becomes a
   permanent tax.

## 2. The bet

### Positioning

> **CognitiveWork. From thought to done.** AI coworkers that run the team's rhythm across its
> own tools, ask before they act, show their work, and run on infrastructure the team controls.

### Who first, and why them

Operations-heavy teams at 10–200-person companies:

- Their work is **recurring** (weekly reports, follow-ups, triage, CRM hygiene), which is where
  unattended Bots and Triggers shine.
- It **spans many tools**, which our Connectors and Composio already reach.
- It **needs sign-off** (customer emails, CRM changes, spend), which our Approvals and Journal
  make safe.
- The value is **countable** (hours saved, response time, deals touched), which sells and
  renews.
- These teams are underserved: too small for bespoke automation consultancies, and burned by
  brittle trigger-and-action tools that break when the work needs judgement.

### Why we can win against bigger players

The closest rivals in late 2026 are Meta Muse, SpaceXAI's Grok Bot and Tencent WorkBuddy. All
three run only in the vendor's cloud; none combines a team layer with isolation, auditable
approvals and predictable cost. See [the research](../research/ai-workspace-agents-and-harnesses.md)
and [cw/agent](../../agent/README.md) for the full comparison and the agent concept that answers it
([ADR 0007](../adr/0007-team-rhythm-and-a-loop-engineered-harness.md)).

| Competitor shape                                 | Their strength                | Our angle                                                                             |
| ------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------- |
| Suite copilots (Microsoft 365, Google Workspace) | Distribution inside one suite | Work across _all_ tools; Bots that act on their own, not only when prompted           |
| Chat assistants (ChatGPT, Claude apps)           | Model quality, brand          | Multiplayer, unattended, approvals plus Journal, self-hostable; we run _their_ models |
| Agent builders and automation tools              | Visual flows                  | Judgement instead of brittle flows; Packs that work on day one                        |
| Enterprise search and agents                     | Knowledge across the company  | Self-managed, deploy anywhere, priced for small and mid-size teams                    |

### What we will not do

- Train or host our own models. We orchestrate the best available ones.
- Rebuild upstream's engine, Runtime protocol or Connectors.
- Ship verticals as hard-coded views. They are Packs.
- Chase "everyone" before one wedge retains. Breadth comes from Packs once the loop works.

## 3. The product: the Outcome loop

Every Pack runs the same loop, and the product is designed around it:

```text
 Capture ──► Act ──► Approve ──► Deliver ──► Learn
 meeting,    Bot      Member's     sent,       Memory,
 email,      works    yes/no in    filed,      Skill updates,
 schedule,   across   the Inbox    published   evaluations
 webhook     tools    (phone OK)   (Journal)   (better next time)
```

The **home screen for non-engineers** is this loop, not a console:

- **Today**: open Approvals and Questions, then what Bots finished overnight (Outcomes).
- **Bots**: each with its job, schedule, last Outcome and success rate.
- **Packs**: install a new capability in minutes.

Engineering views move into the Engineering Pack and appear only when it is installed.

### Flagship Packs (Phase 1)

Each Pack is built only from primitives that already exist, so Phase 1 ships content plus one
installer, not new engine work.

| Pack                       | Bots and Triggers                                                                                        | Connectors                                          | Approval points                                   | Outcome to count                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- | -------------------------------------------- |
| **Meeting to Action**      | Notetaker joins calls (meeting bot) or ingests voice notes; Follow-up Bot drafts recap, tasks and emails | Calendar, Gmail/Outlook, Linear/Asana/Trello, Slack | Sending external email, creating tasks for others | Follow-ups sent within 1 hour of the meeting |
| **Inbox & CRM Ops**        | Triage Bot on new email (Connector event); CRM Bot keeps HubSpot/Salesforce clean nightly                | Gmail, HubSpot or Salesforce, Slack                 | Replies to customers, CRM merges and deletes      | Emails handled, CRM fields fixed             |
| **Weekly Business Review** | Analyst Bot every Monday 07:00 pulls metrics into a Board and posts the summary                          | Sheets, Stripe, PostHog, Notion, Slack              | Publishing outside the Team                       | Report shipped on time with no manual edits  |
| **Engineering** (exists)   | Today's DevOps features, repackaged                                                                      | GitHub, Linear, Kubernetes, Grafana, clouds         | Deploys, infra changes                            | PRs reviewed, incidents handled              |

## 4. Architecture

### Target shape

```text
            ┌────────── Clients (upstream renderer, rebranded) ──────────┐
            │ Desktop (Electron adapter) │ Web (browser adapter) │ iOS/Android │
            └──────────────┬─────────────┴──────────┬────────────┴──────┬─────┘
                           │ window.api seam         │                   │
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Backend (upstream engine, stateless replicas): Teams, Conversations, Bots,      │
│ Triggers, Approvals, Journal, Connectors, Skills, Memory, Boards, MCP           │
└──────┬───────────────────────┬────────────────────────────┬─────────────────────┘
       │ public HTTP / MCP     │ events (webhooks)           │ ACP
┌──────┴─────────┐   ┌─────────┴─────────┐          ┌───────┴──────────────────────┐
│ CW Pack service │   │ CW Outcome ledger  │          │ Computers: managed (CW        │
│ registry +      │   │ (attribution,      │          │ provisioner) │ team servers │
│ installer       │   │ time saved)        │          │ │ laptops: Runtimes inside   │
└────────────────┘   └───────────────────┘          └──────────────────────────────┘
   CognitiveWork modules: own repo paths, own deploys, public seams only
```

### The new modules, designed deep

Each module has a small interface hiding a lot of behaviour, sits at a seam that already exists,
and is tested through that interface (see the codebase-design vocabulary: depth, seam, adapter).

**1. Pack service: registry and installer** ([ADR 0002](../adr/0002-packs-are-the-unit-of-extension.md))

```ts
interface PackInstaller {
  /** What installing would do: Bots, Skills, Triggers, Boards, Connectors and permissions it needs. */
  plan(team: TeamRef, pack: PackRef): Promise<InstallPlan>
  /** Idempotent: re-running with the same plan id converges to the same Pack Install. */
  install(team: TeamRef, plan: InstallPlan, bindings: ConnectorBindings): Promise<PackInstall>
  /** Applies only the manifest diff; keeps the Team's edits unless the Pack marks them owned. */
  upgrade(install: PackInstall, to: SemVer): Promise<PackInstall>
  uninstall(install: PackInstall, mode: 'archive' | 'delete'): Promise<void>
}
```

- **Behind the interface:** manifest validation, permission diffs, ordering (Skills before
  Bots before Triggers), retries with idempotency keys, rollback of a partial install,
  Triggers created disabled until Connectors are bound (upstream's template import already
  does this).
- **Seam:** the backend's public routes (`/bot-imports/*`, Skills, Triggers, Boards), so there
  is no upstream diff.
- **Tests:** contract tests against a real backend in CI; each Pack's evaluations run its Bots
  against the scripted ACP test agent (`scripts/e2e/acp-fixture.mjs` already exists upstream).

**2. Web adapter for `window.api`** ([ADR 0003](../adr/0003-web-client-as-second-window-api-adapter.md))

- **Interface:** the existing `window.api` contract. No new interface; a second adapter
  makes it a real seam.
- **Behind it:** backend channels become fetch calls with the session cookie, streams become
  SSE or WebSocket, and desktop-only channels throw a typed `Unavailable`, which views use to
  hide themselves.
- **Rollout:** channel by channel. A shared contract test runs every channel against both
  adapters.

**3. Managed Computer provisioner**

```ts
interface ComputerProvisioner {
  /** Idempotent. Returns a ready Computer for the Team, starting or waking one if needed. */
  ensure(team: TeamRef, size: ComputerSize): Promise<ComputerRef>
  /** Scales to zero after idle; state survives in the Team's volume and object storage. */
  release(computer: ComputerRef): Promise<void>
}
```

- **Behind it:** upstream's runtime container image (`apps/runtime`), one isolated
  container or sandbox per Team on Kubernetes, scale-to-zero after idle, per-Team quotas,
  network egress policy, and registration with the backend as a Team server.
- **Why:** removes "keep your laptop awake" and the desktop install from onboarding, the
  single biggest drop-off for non-engineers.

**4. Outcome ledger**

```ts
interface OutcomeLedger {
  record(outcome: { team: TeamRef; bot: BotRef; pack?: PackInstallRef; kind: string;
                    approvedBy: MemberRef[]; minutesSaved: number; evidence: JournalRef }): Promise<void>
  summary(team: TeamRef, range: DateRange): Promise<OutcomeSummary>
}
```

- **Fed by:** Approval resolutions, task reports and webhooks.
- **Shows:** Outcomes and hours saved per Bot and per Pack. This is what renews a contract,
  and it is the north-star metric.

### Robustness and scale: principles every change follows

- **Stateless and horizontally scaled.** Backend replicas behind a load balancer (upstream
  already hands Turns over between replicas), MongoDB as a replica set, Redis for queues and
  locks, and S3-compatible storage for files. No state on local disks.
- **Idempotent everywhere it matters.** Pack installs, Trigger deliveries, webhook handling
  and Approvals all carry idempotency keys, so retries never double-send an email.
- **Isolation by Team.** Every query is scoped to a Team (upstream's model already does this).
  Computers are per-Team sandboxes. Connector credentials stay in the vault and never enter
  Pack manifests.
- **Least privilege by default.** A Pack gets only the Connectors and permissions it declares.
  Bots reading untrusted content (email, web pages) cannot take side effects without an
  Approval. Upstream's untrusted-content handling is the base.
- **Back-pressure and quotas.** Per-Team limits on concurrent Turns, Trigger rates and
  Computer hours. Queues absorb bursts, and over-quota work waits instead of failing.
- **Observability first.** OpenTelemetry (already in `apps/backend/src/otel`) traces from
  Trigger through Turn to tool call to Outcome. Service levels to start: 99.9% API
  availability, at least 99% of scheduled Triggers starting within 60 s, and a Turn success
  rate tracked per Runtime.
- **Safe delivery.** Every change goes SIT → UAT → Prod with the same artifact, approvals, and
  one-click rollback ([releasing.md](../releasing.md)). Database migrations stay
  backward compatible.
- **Graceful degradation.** If a Runtime or model is down, Reminders still arrive, Approvals
  still queue and Bots retry on the fallback Runtime (upstream has runtime fallbacks).

## 5. Roadmap, step by step

Each phase ends only when its exit criteria are met. Spikes run first, because they decide
whether a phase's plan holds.

### Phase 0: Foundations (weeks 0–6)

**Goal:** a CognitiveWork that is ours, running in three environments, observable and
recoverable.

1. **Rebrand** ([ADR 0004](../adr/0004-rebrand-before-distribution.md)):
   - name, icons and bundle IDs
   - update feed, sign-in copy and email sender
   - default endpoint set to our backend
     Do it through build configuration in our files.
2. **Go live self-managed and free** ([ADR 0005](../adr/0005-free-hosting-cloudflare-edge-free-vm.md),
   [ADR 0006](../adr/0006-self-managed-first-managed-past-volume-triggers.md),
   [hosting.md](../hosting.md)):
   - Try the whole stack locally first (`cw/deploy/local.sh`).
   - Every data service self-managed in the compose stack (MongoDB, Redis + Sentinel, RustFS).
     Cloudflare is the free edge (DNS, TLS, Tunnel, Access), with R2 only for off-site backups.
     One Oracle Always Free ARM VM serves SIT and UAT, another Prod.
   - Run `cw/deploy/setup-wizard.sh`, so CW Deploy stops being a dry run.
   - A component moves to a managed service only when its volume trigger in ADR 0006 fires.
3. **Observability and backups:**
   - OpenTelemetry export, dashboards and alerts against the service levels above
   - nightly backups to R2 (`cw/deploy/backup.sh`), with a restore drill every month
4. **Spikes**, each one week and each deciding a later phase:
   - **S1 Web adapter:** twenty high-traffic `window.api` channels working end to end in a
     browser, including auth and streaming. Decides Phase 2's approach.
   - **S2 Multi-team backend:** confirm several Teams on one deployment are isolated (data,
     Connectors, Computers). Decides Cloud tenancy.
   - **S3 Managed Computer cost:** one Team's container, idle and busy, priced per month.
     Decides pricing.
   - **S4 Pack installer:** install one Bot plus Skill plus Trigger through the public routes.
     Proves ADR 0002.
   - **S5 Model terms:** what each provider's terms allow for unattended Bots. Decides which
     model paths Packs may default to.

**Exit:**

- The rebranded build is deployed in SIT, UAT and Prod.
- A rollback has been rehearsed.
- All five spikes are written up as ADRs or roadmap changes.

### Phase 1: Prove the loop with Packs (months 2–4)

**Goal:** ten design-partner teams getting weekly Outcomes from three Packs.

1. Pack manifest v1 and installer (CLI first, then a simple gallery page).
2. Build Meeting to Action, Inbox & CRM Ops and Weekly Business Review, each with
   evaluations in CI.
3. Repackage today's DevOps features as the Engineering Pack, and hide engineering views
   unless it is installed. This is a small, upstreamable visibility seam.
4. A **Today** home for non-engineers (Approvals, Questions, Outcomes) behind a feature flag.
5. Outcome ledger v1: record Approvals and task reports; a weekly email of hours saved.
6. Recruit ten partner teams yourself. Sit with them weekly; their friction is the backlog.

**Exit:**

- 7 of 10 teams active in week 4, with at least 5 Approved Outcomes per team per week.
- Median time from install to first Outcome under one day.
- Pack evaluation pass rate at least 95%.

### Phase 2: Zero-install onboarding (months 4–8)

**Goal:** a stranger signs up and gets a first Outcome in 15 minutes without installing
anything.

1. The web client on the web adapter (ADR 0003). Desktop stays for power users.
2. Managed Computers through the provisioner: scale-to-zero, per-Team quotas. This is where
   Managed SaaS starts. Move components to managed services as their ADR 0006 triggers fire.
3. Onboarding: sign up → pick a Pack → connect two Connectors with OAuth → the Bot's first
   run → an Approval on the phone.
4. Mobile approvals: push notifications and one-tap Approve or Reject (the iOS and Android
   apps already have Inbox foundations).
5. Billing: seats plus managed Computer hours. Model usage stays the customer's (own
   subscription or API key) or is passed through at cost.

**Exit:**

- 40% of sign-ups reach a first Outcome within 24 hours.
- Week-4 retention of paying teams at least 60%.
- Every service level met for 30 days.

### Phase 3: Platform and trust (months 8–14)

1. **Pack marketplace:** community and verified Packs, signed manifests, permission review,
   revenue share for authors. Packs are how "everyone" happens, through other people's
   expertise.
2. **Enterprise:**
   - single sign-on (SAML, OIDC) and SCIM
   - data residency choices
   - admin policies (allowed Connectors, models, Packs)
   - Journal exports to their SIEM
3. **Self-hosted Enterprise:** the same Helm chart, with support contracts and offline Pack
   bundles.

**Exit:**

- At least 50 Packs, 30% of them from outside the core team.
- The first three enterprise contracts signed.

### Phase 4: Compounding advantages (months 14+)

- **Team learning:** Bots propose Skill improvements from Members' corrections, and a Member
  approves them. The team's playbook improves itself.
- **Bots across Teams:** an agency's Bot works inside a client's Team under that client's
  Approvals.
- **Voice-first capture everywhere:** meetings, calls and field recordings become Outcomes.

## 6. Metrics

| Layer       | Metric                                                             | Phase 1 target                    |
| ----------- | ------------------------------------------------------------------ | --------------------------------- |
| North star  | Weekly Approved Outcomes per active Team                           | ≥ 5, growing week over week       |
| Activation  | Time from install or sign-up to first Outcome                      | < 1 day (Phase 2: < 15 min)       |
| Retention   | Teams active in week 4                                             | ≥ 70% of partners                 |
| Quality     | Pack evaluation pass rate; Approval acceptance rate                | ≥ 95%; ≥ 80%                      |
| Reliability | Turn success rate; Trigger on-time rate                            | ≥ 97%; ≥ 99%                      |
| Delivery    | DORA: deploy frequency, lead time, change failure, time to restore | weekly; < 2 days; < 15%; < 1 hour |
| Fork health | Hours to resolve the weekly upstream sync                          | < 1 hour                          |

An **Approval acceptance rate** below 80% means a Bot is guessing wrong. Fix the Skill before
adding Bots.

## 7. Editions and business model

One codebase and one set of release artifacts serve two editions
([ADR 0006](../adr/0006-self-managed-first-managed-past-volume-triggers.md)).

|             | Self-managed edition                                                                                              | Managed SaaS (CognitiveWork Cloud)                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Who runs it | The customer: the same compose stack or upstream's Helm chart                                                     | Us, on the stack we already run for SIT, UAT and Prod                                                    |
| When        | First: it is what we run ourselves from Phase 0                                                                   | When volume justifies it (Phase 2 onwards), components moving to managed services as their triggers fire |
| Price       | A commercial licence per seat (self-managed), with enterprise features (SSO, policies, offline Packs) and support | Per seat, with a managed Computer allowance; extra Computer hours metered                                |
| Models      | The customer's own account or API key                                                                             | The customer's own account, or pass-through at cost (no margin on tokens)                                |

- **Self-managed first.** Running our own stack exactly as customers will is how the
  self-managed edition stays good, and it costs nothing until there is volume.
- **Marketplace:** a take rate on paid Packs, in both editions.

## 8. Risks and how we handle them

| Risk                                                | Likelihood | Mitigation                                                                               | Signal to change course                                    |
| --------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Upstream diverges, slows or changes direction       | Medium     | Thin fork, upstreamable seams; Apache-2.0 code we already have stays ours                | Sync time above 1 day for 3 weeks running                  |
| Providers restrict unattended use of consumer plans | Medium     | API keys and business plans as the default for unattended Bots (spike S5)                | Terms change, or partners get warnings                     |
| Big suites ship "good enough" agents                | High       | Cross-tool, multiplayer, approvals and Journal, self-managed; win on Outcomes in a wedge | Partners churn to a suite feature                          |
| Prompt injection through email or web               | High       | Approvals on side effects from untrusted content, least-privilege Packs, Journal         | Any unapproved external side effect: stop, then postmortem |
| Managed Computers cost too much                     | Medium     | Scale-to-zero, shared pools for light Bots, metered overage (spike S3)                   | Gross margin below 60%                                     |
| Packs are low quality                               | Medium     | Mandatory evaluations, verified tier, acceptance-rate monitoring                         | Acceptance rate below 70% on a Pack                        |
| Spreading too thin                                  | High       | One wedge, three Packs, phase exit criteria                                              | Phase 1 slips more than 6 weeks                            |

## 9. How we re-engineer safely

- **Strangler at seams:** new behaviour arrives beside the engine through public seams.
  Upstream code is replaced only through upstreamed changes.
- **Contract tests at every seam we own:** the Pack manifest, the installer against the
  backend routes, and `window.api` against both adapters.
- **Deep modules:** small interfaces, behaviour hidden behind them, tested through the
  interface. Every new module passes the deletion test.
- **Decisions written down:** ADRs for hard-to-reverse choices, CONTEXT.md for words, and this
  document for direction (revisited every phase).
- **Trunk-based with feature flags:** everything ships dark to Prod, and is turned on per Team.
- **Measure delivery:** track the DORA metrics and fork health above, monthly.

## 10. The next 30 days

1. Name, domain and IDs are decided ([ADR 0004](../adr/0004-rebrand-before-distribution.md)):
   CognitiveWork, cognitivexr.app, `app.cognitivexr.*`. Next: the icon, and the build-time
   rebrand of the clients.
2. Hosting is decided ([ADR 0005](../adr/0005-free-hosting-cloudflare-edge-free-vm.md)): run
   the setup wizard, and make CW Deploy real for SIT.
3. Run spikes S1 to S5, one per week, and record each result.
4. Write the Pack manifest v1 draft and install the first Bot through the public routes (S4).
5. Line up ten design-partner teams, ideally ones you can sit with each week.
