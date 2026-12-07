# CognitiveWork

An AI workspace where teams and their Bots do real work together, in the tools
the team already uses, under the team's control. This glossary is the shared language for
product, design and code discussions. Terms follow what people see in the app. Where the
code uses another word, that word is listed under _Avoid_ for new writing.

## People and places

**Team**:
The unit that owns everything: Members, Bots, Connectors, Skills, Memories and Packs. Nothing
is shared across Teams unless a Member is in both.
_Avoid_: Workspace, organization, tenant

**Member**:
A person in a Team, with a Team role (administrator, editor or viewer) that decides what they
may change. Within one Conversation a Member may also be its owner or a manager.
_Avoid_: User (for team context), seat

**Guest**:
A person outside the Team invited into one Chat or Task only.
_Avoid_: External user, collaborator

## Agents and their work

**Bot**:
A named, persistent agent with a face, instructions, Skills and Connector access, that a Team
chats with and that can work on its own.
_Avoid_: Agent (for the persistent identity), assistant, AI

**Task**:
A Conversation started to get one piece of work done, by a person or a Bot, that can run
unattended and be joined by others.
_Avoid_: Session, job, thread (in user-facing text)

**Chat**:
A long-lived Conversation with a Bot (private) or among people and Bots (group).
_Avoid_: DM, channel (unless it is a Slack/Discord/Lark channel)

**Conversation**:
The umbrella term for a Task or a Chat: an ordered record of messages, Turns and tool calls.
_Avoid_: Session

**Turn**:
One stretch of agent work in a Conversation, from the message that starts it until the agent
stops or waits.
_Avoid_: Run, round

**Runtime**:
The agent engine a Bot thinks with (Claude Code, Codex, OpenCode and others), signed in with
the Team's own model account.
_Avoid_: Model (a Runtime may offer several), provider

**Computer**:
A machine where Runtimes execute: one Nuphos-style managed computer, a Team server or a
Member's laptop. A Task can move between Computers.
_Avoid_: Box, device, node (in user-facing text)

## Getting work started

**Trigger**:
A rule that starts a Turn on its own: a schedule, an incoming webhook, a Connector event or a
new message.
_Avoid_: Automation, cron, routine

**Reminder**:
A message saved into a Conversation at a set time, once, with no Turn and no model involved.
_Avoid_: Alarm, notification

## Control and trust

**Approval**:
A Member's yes or no on an action a Bot wants to take that its permissions do not already
allow.
_Avoid_: Permission prompt, consent

**Question**:
Something a Bot asks a Member in order to continue: a choice, a value or a credential.
_Avoid_: Decision request, input request

**Inbox**:
Each Member's queue of open Approvals and Questions across all Conversations.
_Avoid_: Notifications, activity feed

**Journal**:
The Team's tamper-evident record of what people and Bots did, exportable for compliance.
_Avoid_: Audit log (when tamper evidence matters), history

## What Bots know and use

**Connector**:
An authorized link from the Team to an outside account or tool (GitHub, Gmail, HubSpot, AWS…)
that Bots may act through.
_Avoid_: Integration, binding, app

**Skill**:
A reusable, versioned package of instructions and scripts that teaches a Bot how to do one
kind of work, granted once per Team.
_Avoid_: Prompt, plugin, tool

**Memory**:
A fact a Bot or Member saved for later, shared by the Team's Bots across Conversations.
_Avoid_: Note, context

**Knowledge**:
The Team's searchable documents that Bots consult and Members correct.
_Avoid_: RAG, corpus, docs

**Board**:
A live, Bot-maintained page of structured items (a tracker, a dashboard, a list) that people
read and edit beside the Conversation.
_Avoid_: Canvas, artifact, widget

## Extending the workspace

**Pack**:
An installable, versioned bundle that equips a Team for one kind of work: Bot templates,
Skills, Board templates, Trigger recipes, the Connectors they need and the evaluations that
prove they work.
_Avoid_: Template, app, plugin, extension, solution

**Pack Install**:
One Team's copy of a Pack at a specific version, with the Team's own Connectors bound to it.
_Avoid_: Deployment, instance

**Outcome**:
A finished, accepted result of Bot work that a Member would otherwise have done by hand (a
sent follow-up, a closed ticket, a published report).
_Avoid_: Completion, success, task done

## Getting work done well

**Rhythm**:
The team's recurring outputs that Bots own and deliver on time: the daily brief, triaged inboxes,
meeting follow-ups, the weekly review.
_Avoid_: Automation, schedule (for the concept)

**Routine**:
One recurring piece of the Rhythm: a pre-written Contract a Bot runs on a Trigger.
_Avoid_: Workflow, job, cron

**Contract**:
The goal, the checks that define "done", and the riskiest action, written before multi-step work.
_Avoid_: Spec, ticket, brief (for this)

**Check**:
An observable condition a Contract requires, verified against the real result.
_Avoid_: Test (in user-facing text), acceptance criterion

**Risk tier**:
How much a step needs a person: Read and Draft go ahead; Act (seen by others, hard to undo) needs
an Approval.
_Avoid_: Permission level

**Playbook**:
A team's learned way of handling a kind of situation, saved only when a Member agrees.
_Avoid_: Runbook, SOP, template

**Harness**:
Everything around the model that makes a Bot's work dependable: its instructions, Skills, loops,
Approvals and evaluation.
_Avoid_: Framework, wrapper, scaffolding

**Eval case**:
A real scenario with Checks, run against Bots to prove a change keeps them dependable.
_Avoid_: Test case (for model behaviour), benchmark

## Relationships

- A **Team** has many **Members**, **Bots**, **Connectors**, **Skills** and **Pack Installs**.
- A **Bot** works through one **Runtime** on one **Computer** at a time, and acts through
  **Connectors** it has been granted.
- A **Turn** happens inside one **Conversation**; a **Trigger** starts one.
- A Bot needing more than its permissions raises an **Approval**; needing information, a
  **Question**. Both land in the **Inbox** and are recorded in the **Journal**.
- A **Pack** declares the **Connectors** it needs; a **Pack Install** binds the Team's own.
- An **Outcome** is attributed to the **Bot**, the **Pack Install** (if any) and the
  **Members** who approved it.

## Flagged ambiguities

- The code says "session", "conversation" and "thread" for what people see as a Task or a
  Chat. New code should say **Task**, **Chat** or **Conversation**.
- "Plan" in the app is a Bot's proposed course of action that a Member approves from the
  Inbox, not a billing plan. Write **billing plan** for the latter.
- "Owner" is overloaded: a Conversation's owner is not the Team's administrator.
