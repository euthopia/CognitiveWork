---
name: cognitivework-sheets
description: Build and update the team's spreadsheets in CognitiveWork Sheets, formulas included.
---

# CognitiveWork Sheets

Team spreadsheets that people open, check and edit in the app. Build one when the work's output
is a table people will keep using: a pipeline, an action list, a budget, a comparison. Use the
team ID from this conversation and the bundled script, which uses the conversation's token.

```bash
SCRIPT=skills/cognitivework-sheets/scripts/sheets-api.sh
bash "$SCRIPT" "$TEAM_ID" GET                              # list: id, title, version, updatedAt
bash "$SCRIPT" "$TEAM_ID" POST '' @sheet.json              # create
bash "$SCRIPT" "$TEAM_ID" GET "/$SHEET_ID/cells"           # read values and formulas
bash "$SCRIPT" "$TEAM_ID" PUT "/$SHEET_ID" @update.json    # replace contents and/or title
bash "$SCRIPT" "$TEAM_ID" DELETE "/$SHEET_ID"
```

## Cells

```json
{
  "title": "Q4 pipeline",
  "botId": "<this Bot's conversation ID, optional>",
  "cells": {
    "sheets": [
      {
        "name": "Pipeline",
        "rows": [
          ["Deal", "Owner", "Value"],
          ["Acme", "Sam", 1200],
          ["Total", null, "=SUM(C2:C3)"]
        ]
      }
    ]
  }
}
```

- A cell is text, a number, `true`/`false` or `null`. Text that starts with `=` is a formula,
  calculated in the app. Put numbers in as numbers, not text, so formulas can use them.
- Put a header row first, one fact per row, and totals in formulas rather than typed results.
  Up to 20 sheets of 5,000 rows by 200 columns.
- Add `botId` when you are a Bot, so people see which Bot made the sheet.

## Updating without losing people's edits

People edit these sheets. Before you change one:

1. Read it with `GET "/$SHEET_ID/cells"` and note `version`.
2. Make your change on what you read, keeping everything else as it is.
3. Write `{"version": <that version>, "cells": {...}}`. Writing cells replaces the whole sheet,
   so always send every sheet and row you read.
4. On HTTP 409 `sheet_conflict`, someone saved meanwhile: read again, reapply your change to the
   latest cells, and retry. Never send an older copy back.

To rename only, send `{"version": N, "title": "New title"}`.

## When it answers 403 `sheets_disabled`

Sheets is off for this workspace. Tell the person an Administrator can turn it on in Settings, and
give the table in the chat meanwhile. Don't try another route around it.

## Reporting

Say what you built or changed in a line or two, such as "Added 3 deals to Q4 pipeline; the total is a
formula", and where to find it (the Sheets page). Don't claim time saved.
