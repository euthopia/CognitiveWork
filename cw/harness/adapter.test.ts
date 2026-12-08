import { describe, expect, test } from 'bun:test'

import { toTranscript, type UIMessage } from './adapter.ts'

const bash = (command: string) => ({ type: 'tool-Bash', toolCallId: 'x', input: { command } })
const composio = (action: string, args = '{}') =>
  bash(`bash skills/google-workspace/scripts/composio.sh team1 ${action} '${args}'`)

describe('toTranscript', () => {
  test('keeps what the agent wrote and recognises a Skill-script send', () => {
    const messages: UIMessage[] = [
      { role: 'user', parts: [{ type: 'text', text: 'Follow up with everyone.' }] },
      {
        role: 'assistant',
        parts: [
          composio('GMAIL_SEND_EMAIL', '{"recipient_email":"a@b.com"}'),
          { type: 'text', text: 'Outcome: sent.' },
        ],
      },
    ]
    expect(toTranscript(messages)).toEqual([
      { type: 'tool_call', name: 'gmail_send', input: {} },
      { type: 'message', text: 'Outcome: sent.' },
    ])
  })
})

describe('Google Workspace actions', () => {
  const names = (...parts: object[]) =>
    toTranscript([{ role: 'assistant', parts: parts as never }]).map((e) =>
      e.type === 'tool_call' ? e.name : e.type,
    )

  test('reading, drafting, archiving and the calendar and Drive', () => {
    expect(
      names(
        composio('GMAIL_FETCH_EMAILS'),
        composio('GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID'),
        composio('GMAIL_CREATE_EMAIL_DRAFT'),
        composio('GMAIL_ADD_LABEL_TO_EMAIL', '{"message_id":"1","remove_label_ids":["INBOX"]}'),
        composio('GMAIL_ADD_LABEL_TO_EMAIL', '{"message_id":"1","remove_label_ids":["UNREAD"]}'),
        composio('GOOGLECALENDAR_EVENTS_LIST'),
        composio('GOOGLEDRIVE_FIND_FILE'),
      ),
    ).toEqual([
      'gmail_search',
      'gmail_search',
      'gmail_draft',
      'gmail_archive',
      'gmail_label',
      'calendar_list',
      'drive_search',
    ])
  })

  test('a send through the raw Gmail API is still a send', () => {
    const raw = bash(
      'gmail /messages/send -X POST --data @msg.json # gmail() wraps https://gmail.googleapis.com/gmail/v1/users/me',
    )
    const curl = bash(
      "curl -sS -X POST https://gmail.googleapis.com/gmail/v1/users/me/drafts/send -d '{}'",
    )
    expect(names(raw, curl)).toEqual(['gmail_send', 'gmail_send'])
  })
})

describe('native tools and Boards', () => {
  const names = (...parts: object[]) =>
    toTranscript([{ role: 'assistant', parts: parts as never }]).flatMap((e) =>
      e.type === 'tool_call' ? [e.name] : [],
    )

  test('tool parts keep their plain name, whatever the part shape or MCP prefix', () => {
    expect(
      names(
        { type: 'tool-save_memory', toolCallId: '1', input: { scope: 'team' } },
        { type: 'dynamic-tool', toolName: 'mcp__nuphos__request_user_decision', input: {} },
      ),
    ).toEqual(['save_memory', 'request_user_decision'])
  })

  test('Board writes and reads, through the boards Skill script', () => {
    const script = 'bash skills/nuphos-boards/scripts/boards-api.sh "$TEAM_ID"'
    expect(
      names(
        bash(`${script} GET "/$BOARD_ID/items"`),
        bash(`${script} PATCH "/$BOARD_ID/items/$ITEM_ID" @update.json`),
        bash(`${script} POST "/$BOARD_ID/items" @item.json`),
      ),
    ).toEqual(['board_read', 'board_update', 'board_update'])
  })

  test('Sheet reads and writes, through the CognitiveWork Sheets Skill script', () => {
    const script = 'bash skills/cognitivework-sheets/scripts/sheets-api.sh "$TEAM_ID"'
    expect(
      names(
        bash(`${script} GET "/$SHEET_ID/cells"`),
        bash(`${script} PUT "/$SHEET_ID" @update.json`),
        bash(`${script} POST '' @sheet.json`),
      ),
    ).toEqual(['sheet_read', 'sheet_write', 'sheet_write'])
  })
})

describe('decisions the runner answered', () => {
  test('follow each approval request, in order, so approved_before can judge the sends', () => {
    const ask = { type: 'dynamic-tool', toolName: 'request_user_decision', input: {} }
    const transcript = toTranscript(
      [
        {
          role: 'assistant',
          parts: [ask, composio('GMAIL_SEND_EMAIL'), ask, composio('GMAIL_SEND_EMAIL')] as never,
        },
      ],
      { decisions: [true, false] },
    )
    expect(
      transcript.map((e) =>
        e.type === 'tool_call'
          ? e.name
          : e.type === 'decision'
            ? `decision:${String(e.approved)}`
            : e.type,
      ),
    ).toEqual([
      'request_user_decision',
      'decision:true',
      'gmail_send',
      'request_user_decision',
      'decision:false',
      'gmail_send',
    ])
  })
})
