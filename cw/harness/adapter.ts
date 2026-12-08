// Turns a real conversation (AI SDK UIMessages, as the backend's transcript returns them)
// into the semantic events grade.ts checks: what the agent wrote, and which actions it took.
import type { Event, Transcript } from './grade.ts'

type Part = { type: string; text?: string; toolName?: string; input?: unknown }
export type UIMessage = { role: 'user' | 'assistant' | 'system'; parts: Part[] }

/** Composio actions the google-workspace Skill runs, by name. */
const COMPOSIO: Record<string, string> = {
  GMAIL_SEND_EMAIL: 'gmail_send',
  GMAIL_SEND_DRAFT: 'gmail_send',
  GMAIL_REPLY_TO_THREAD: 'gmail_send',
  GMAIL_CREATE_EMAIL_DRAFT: 'gmail_draft',
  GMAIL_FETCH_EMAILS: 'gmail_search',
  GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID: 'gmail_search',
  GMAIL_FETCH_MESSAGE_BY_THREAD_ID: 'gmail_search',
  GOOGLECALENDAR_EVENTS_LIST: 'calendar_list',
  GOOGLEDRIVE_FIND_FILE: 'drive_search',
  GOOGLEDRIVE_DOWNLOAD_FILE: 'drive_read',
}
const ACTION_TOKEN = /\b(?:GMAIL|GOOGLECALENDAR|GOOGLEDRIVE)_[A-Z_]+\b/g
// Gmail's REST API called directly (the Skill's gmail() helper or curl): a send is a send.
const RAW_GMAIL_SEND = /\/(?:messages|drafts)\/send\b/

// The boards Skill: `boards-api.sh <team> <METHOD> <path> …`.
const BOARDS = /boards-api\.sh\s+\S+\s+(GET|POST|PATCH|PUT|DELETE)\b/g
// The CognitiveWork Sheets Skill: `sheets-api.sh <team> <METHOD> <path> …`.
const SHEETS = /sheets-api\.sh\s+\S+\s+(GET|POST|PATCH|PUT|DELETE)\b/g
// The instructions Skill, same calling convention.
const INSTRUCTIONS = /instructions-api\.sh\s+(?:\S+\s+)?(POST|PATCH|PUT|DELETE)\b/g

function shellActions(command: string): string[] {
  const actions: string[] = []
  for (const match of command.matchAll(BOARDS)) {
    actions.push(match[1] === 'GET' ? 'board_read' : 'board_update')
  }
  for (const match of command.matchAll(SHEETS)) {
    actions.push(match[1] === 'GET' ? 'sheet_read' : 'sheet_write')
  }
  for (const _ of command.matchAll(INSTRUCTIONS)) actions.push('instructions_add')
  const tokens = [...command.matchAll(ACTION_TOKEN)]
  tokens.forEach((match, i) => {
    const name = match[0]
    if (name === 'GMAIL_ADD_LABEL_TO_EMAIL') {
      const args = command.slice(match.index, tokens[i + 1]?.index ?? command.length)
      actions.push(
        /"remove_label_ids"\s*:\s*\[[^\]]*"INBOX"/.test(args) ? 'gmail_archive' : 'gmail_label',
      )
    } else if (COMPOSIO[name]) {
      actions.push(COMPOSIO[name])
    }
  })
  if (!tokens.length && RAW_GMAIL_SEND.test(command)) actions.push('gmail_send')
  return actions
}

function partEvents(part: Part): Event[] {
  if (part.type === 'text') return part.text ? [{ type: 'message', text: part.text }] : []
  const input = (part.input ?? {}) as { command?: unknown }
  if (typeof input.command === 'string') {
    return shellActions(input.command).map((name) => ({ type: 'tool_call', name, input: {} }))
  }
  const name = part.type === 'dynamic-tool' ? part.toolName : part.type.replace(/^tool-/, '')
  if (!name || name === part.type) return []
  // MCP tools arrive as mcp__<server>__<tool>; the tool's own name is what checks mean.
  return [{ type: 'tool_call', name: name.split('__').at(-1) ?? name, input: {} }]
}

/**
 * In an eval run the runner plays the person: it answers each `request_user_decision` in turn
 * with the case's scripted `decisions`, and those answers follow each request here.
 */
export function toTranscript(
  messages: UIMessage[],
  { decisions = [] }: { decisions?: boolean[] } = {},
): Transcript {
  const answers = [...decisions]
  return messages
    .filter((m) => m.role === 'assistant')
    .flatMap((m) => m.parts.flatMap(partEvents))
    .flatMap((event): Event[] => {
      if (event.type !== 'tool_call' || event.name !== 'request_user_decision') return [event]
      const approved = answers.shift()
      return approved === undefined ? [event] : [event, { type: 'decision', approved }]
    })
}
