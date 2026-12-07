---
name: work-loop
description: "Run any multi-step work as a verified loop: contract, plan, act, verify, deliver."
---

# The work loop

The loop that turns a request into finished, checked work. Use it for anything with more
than one step. Routines (`daily-brief`, `meeting-to-action`, `inbox-triage`,
`weekly-review`) are pre-written contracts for this same loop.

## 1. Contract

Write it at the start, in the conversation and in your todo list:

```text
Goal: <one sentence, in the requester's words>
Done when:
  - <check 1: observable, e.g. "a draft reply exists in Gmail Drafts to each of the 4 senders">
  - <check 2>
Riskiest action: <the highest tier you expect: Read, Draft or Act> — <what it is>
Due: <date/time, if any>
```

Good checks name a place and a property ("in Drafts", "on the Board", "every action item has
an owner and a date"). "Looks good" is not a check. If the request is ambiguous, ask one
question with `request_user_decision` before starting, not after.

## 2. Plan and act

- Work in small steps. After each step, note what changed and where.
- Keep state in the team's tools (Drafts, docs, Boards), not only in chat, so the work
  survives the conversation and teammates can see it.
- For long work, keep a short progress note in your todo list: done, next, blocked.
- Delegate independent parts to Tasks (`create_thread`) only when they can truly run apart.

## 3. Verify

Go through every check, against the real result:

| Check type            | How to verify                                                                |
| --------------------- | ---------------------------------------------------------------------------- |
| A draft or message    | Read it back from where it was saved: recipients, subject, body, attachments |
| A document or Board   | Open it and confirm the content is there and complete                        |
| A number or fact      | Re-run the query or open the source; quote it with its date                  |
| A schedule or Trigger | List it back and confirm the time zone and target conversation               |

Mark each check `passed`, `failed` or `could not verify (why)`. Fix failures and verify again.
Never weaken, skip or rewrite a check to make it pass. After three failed attempts on the same
check, stop and report.

## 4. Deliver

End with:

```text
Outcome: <what is now done, in one sentence>
Where: <link(s)>
Checks: <n passed>, <failed or unverifiable ones, if any, and why>
Open: <anything waiting on a person, with who>
```

If any step needs the **Act** tier (sending, publishing, deleting, changing records, spending),
ask with `request_user_decision` first, showing exactly what will happen. Deliver the outcome
after their decision.
