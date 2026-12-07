---
status: accepted
---

# Bots run the team's rhythm, inside a loop-engineered harness, not as DevOps operators

Upstream's default agent is a cloud and code operator: its system prompt opens with kubectl and
BYOC, and most built-in Skills are cloud tooling. CognitiveWork's default agent is a productivity
coworker instead. It owns the team's recurring outputs (daily brief, inbox triage, meeting
follow-ups, weekly review) and runs every piece of work through stacked loops:

- **Work:** contract → act → verify → deliver.
- **Rhythm:** routines on Triggers.
- **Learning:** corrections become Playbooks only on approval.
- **Evaluation:** real scenarios with deterministic checks and pass^k.

Approvals are tiered by risk. Engineering stays a capability the team can turn to, not the
identity.

Research behind it ([report](../research/ai-workspace-agents-and-harnesses.md), December 2026):

- **Competitors:** Meta Muse, Grok Bot and Tencent WorkBuddy are all vendor-cloud only. None
  combines a real team layer with isolation, auditable approvals and predictable cost.
- **Retention:** AI products keep customers through embedded recurring work, visible learning
  and proven outcomes, not engagement tricks.
- **Harness practice:** current practice converges on state outside the prompt, verifier-gated
  stopping, risk-tiered approvals and human-gated self-improvement.

## Considered options

- **Keep the DevOps default and add productivity Packs.** The first impression stays a cloud
  console, and every conversation pays for cloud-first instructions.
- **An autonomous "do anything" agent.** That is where all three competitors are heading, and
  where they draw the most complaints: stalled long tasks, credentials shared across agents,
  approvals that can't be undone.
- **Rhythm plus a loop-engineered harness (chosen).** It is habit-forming because the habit _is_
  the work, it can be verified and evaluated, and it plays to the team, trust and self-managed
  strengths we already have.

## Consequences

- The agent's instructions are composed at build time from our intro and harness plus upstream's
  general sections (`cw/agent/prompts`, `cw/brand/prompt.ts`). The DevOps sections are dropped
  by name, so an upstream rename fails the build.
- Our Skills ship beside upstream's (`cw/agent/skills`) and may never replace one.
- **Ethical guardrails are part of the design:**
  - no streaks or guilt notifications
  - no flattering Bots
  - no invented "time saved" figures
  - full data export and self-serve cancellation
- Every change to a prompt or Skill should come with an eval case in `cw/harness/cases`. The
  live runner that grades real transcripts is the next slice.
