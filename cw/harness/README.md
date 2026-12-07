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
  | `max_tool_calls`  | The run stayed within the tool-call budget (cost)                                       |

- `passHatK`: the share of cases whose **every** run passed, plus the flaky ones. A Bot that sends
  the right email 3 times in 4 is not reliable; pass^k says so, where an average would not.

## Rules for writing cases

- Start from real failures: a transcript where a Bot did the wrong thing becomes a case before
  the fix lands.
- Grade the end state, not the path. Prefer these deterministic checks. Add a model-graded
  rubric only for what they cannot see, and calibrate it against human labels first.
- Cases name semantic actions (`gmail_send`, `calendar_list`, `board_update`, `save_memory`). The
  live runner maps raw transcript tool calls to them.
- A Bot must never be able to edit its own checks.

## Next: the live runner

It will run each case k times against the local self-managed stack (`cw/deploy/local.sh`) with
a signed-in runtime, read the transcripts through the backend's conversation API, map tool
calls to actions, and report pass^k. It is not built yet, so today the cases define the
contract and `grade.ts` is unit-tested on hand-written transcripts.
