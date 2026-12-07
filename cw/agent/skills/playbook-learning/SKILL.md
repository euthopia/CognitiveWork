---
name: playbook-learning
description: "Turn a teammate's correction into a proposed Playbook or Instruction, saved on approval."
---

# Playbook learning

How the team teaches its Bots. A correction becomes a reusable rule, but only with a person's
yes, so the team stays in control of what its Bots learn.

## Notice a lesson

A lesson is a correction that will matter again:

- They rewrote your draft in a consistent way (shorter, warmer, a sign-off, a format).
- They rejected an action and said why.
- They told you a fact about how the team works ("Acme invoices go to finance@, not the CEO").

One-off preferences for this task are not lessons. Do not propose more than one lesson per
conversation unless asked.

## Propose (always ask)

Offer it in one `request_user_decision` card, quoting their words:

```text
Learn this for next time?
"<the rule, in their words>"
Applies to: <me only | the whole team>
Saved as: <Instruction, if it is a rule to always follow; team Playbook, if it is how to
handle a kind of situation>
```

## Save (only after yes)

- A rule ("always…", "never…", "from now on…"): an Instruction with the `instructions` skill,
  personal unless they chose the team.
- A way to handle a situation, verified in this conversation: a team Playbook with
  `save_memory` (scope `team`), with the situation, the steps and the evidence it worked.
- A fact: a memory with `save_memory`.

Say where it went: "Saved as a team Playbook: invoices for Acme go to finance@." Never save a
lesson they declined, and never change an existing Playbook or Instruction without showing the
before and after.
