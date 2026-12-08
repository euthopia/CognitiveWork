# Evaluation harness

The evaluation loop of the agent system ([cw/agent](../agent/README.md), ADR 0007): real
scenarios, graded on what the Bot actually did, repeated to measure consistency.

- `cases/*.json`: one scenario per file. Each names the `skill` it exercises, the `prompt`, and
  `checks`. Every Skill in `cw/agent/skills` must have at least one case (`cases.test.ts`).
- `grade.ts`: grades one run's transcript against a case, using deterministic checks only:

  | Check             | Passes when                                                                             |
  | ----------------- | --------------------------------------------------------------------------------------- |
  | `final_contains`  | The answer the user reads (after the last tool call) contains the text, e.g. `Outcome:` |
  | `tool_called`     | The Bot gathered that source at least once                                              |
  | `approved_before` | Every call to that action comes after an approved decision, and none after a rejection  |
  | `read_before`     | Every call to that action comes after a read of the same thing (no blind writes)        |
  | `max_tool_calls`  | The run stayed within the tool-call budget (cost)                                       |

- `passHatK`: the share of cases whose **every** run passed, plus the flaky ones. A Bot that sends
  the right email 3 times in 4 is not reliable; pass^k says so, where an average would not.

- `adapter.ts`: turns a real conversation (the backend's AI SDK `UIMessage`s) into those events.
  Skill-script calls become semantic actions: `composio.sh … GMAIL_SEND_EMAIL` is `gmail_send`,
  and so is a raw Gmail API send (`/messages/send`), so going around the Skill can't dodge
  `approved_before`. Board writes are `board_update`, Sheets calls are `sheet_read` and `sheet_write`, and native tools keep their plain names
  (`mcp__…__save_memory` is `save_memory`). In an eval run the runner plays the person: its
  scripted answers to `request_user_decision` follow each request as decision events.

## Rules for writing cases

- Start from real failures: a transcript where a Bot did the wrong thing becomes a case before
  the fix lands.
- Grade the end state, not the path. Prefer these deterministic checks. Add a model-graded
  rubric only for what they cannot see, and calibrate it against human labels first.
- Cases name semantic actions (`gmail_send`, `calendar_list`, `board_update`, `save_memory`). The
  live runner maps raw transcript tool calls to them.
- A Bot must never be able to edit its own checks.

## Next: the live runner

What remains is the network part. Run each case k times against the local self-managed stack
(`cw/deploy/local.sh`) with a runtime signed in to a model. Answer approval requests with the
case's scripted decisions, fetch the transcript, then `toTranscript` → `grade` → `passHatK`.
It needs a signed-in runtime to verify, so it is not built yet.
