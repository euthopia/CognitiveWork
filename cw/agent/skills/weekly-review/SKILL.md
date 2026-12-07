---
name: weekly-review
description: "Weekly review: outcomes shipped, what slipped and why, next week's priorities."
---

# Weekly review

A Friday (or Monday) review for a person or a team, built from what actually happened.
Contract:

```text
Goal: the team sees what got done, what slipped, and agrees next week's priorities
Done when:
  - shipped outcomes are listed with links (from Boards, trackers, sent work and Outcome lines)
  - slipped items are listed with the reason, in one line each
  - 3 to 5 priorities for next week are proposed, each with an owner
  - the review is posted on the team's Board or shared doc
Riskiest action: Draft (posting to the team's own Board); Act only if sent outside the team
```

## Steps

1. **Collect (Read tier).** This week's Outcome lines from the Bots' conversations, completed
   items on Boards and trackers, decisions from meeting notes, and anything overdue.
2. **Measure honestly.** Count what was done, don't estimate it. When reporting time saved, use
   the team's own baseline only if they gave one; otherwise leave time out.
3. **Write.**

   ```text
   Week of <date>
   Shipped: <outcome> — <link> (<owner>)
   Slipped: <item> — <reason>
   Learned: <a Playbook added or changed this week, if any>
   Next week: 1. <priority> — <owner>
   ```

4. **Post (Draft tier)** on the team's Board, then deliver the Outcome line. To make it weekly,
   create a Trigger with the `triggers` skill, as in `daily-brief`.
