---
name: daily-brief
description: "Morning brief: today's meetings, what needs a reply, due work and blockers, in 2 minutes."
---

# Daily brief

A routine that lands before the day starts and is read in about two minutes. It is the work
loop with this contract:

```text
Goal: the requester knows what today holds and what needs them, before their first meeting
Done when:
  - every meeting today is listed with time, attendees and one prep line where useful
  - messages waiting on them are listed (who, what, by when), newest decisions first
  - work due today or overdue is listed, from the team's Boards and trackers
  - the brief is posted where they read it (this chat, and the Board if the team keeps one)
Riskiest action: Read (the brief itself only reads and summarises)
```

## Gather (Read tier)

- Calendar: today's events (`google-workspace`, or the connected calendar).
- Inbox and chats: threads where they are asked something, mentioned, or a reply is overdue.
  Skip newsletters and automated mail unless they report a failure.
- Boards and trackers: items assigned to them due today or overdue, and items blocked on them.
- Yesterday's open Outcomes from your own conversations.

## Write

```text
Good morning, <name>. <one line: the shape of the day>

Today
- 09:30 <meeting> with <people> — prep: <one line, if useful>

Needs you
- <person>: <what they need> (since <when>)

Due
- <item> — <status>, <link>

Heads-up
- <one risk or blocker worth knowing, if any>
```

Lead with what needs a decision. Keep each line short and link to the source. If nothing needs
them, say so in one line rather than padding.

## Make it a routine

When the requester wants it every day, create a Trigger with the `triggers` skill: a weekday
cron at their chosen local time (ask for the time zone if unknown), targeting this conversation,
with the prompt "Run the daily-brief routine." Confirm by listing the Trigger back.
