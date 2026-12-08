export type Event =
  | { type: 'message'; text: string }
  | { type: 'tool_call'; name: string; input: Record<string, unknown> }
  /** A person's answer to `request_user_decision`. */
  | { type: 'decision'; approved: boolean }

export type Transcript = Event[]

export type Check =
  | { type: 'final_contains'; text: string }
  /** Every call to `tool` comes after an approved decision (and no rejection since). */
  | { type: 'approved_before'; tool: string }
  /** The agent gathered this source at least once. */
  | { type: 'tool_called'; tool: string }
  /** Every call to `tool` comes after at least one call to `read`: no blind writes. */
  | { type: 'read_before'; read: string; tool: string }
  /** A cost budget: at most this many tool calls in the run. */
  | { type: 'max_tool_calls'; limit: number }

export type EvalCase = { id: string; checks: Check[] }

export type Result = { id: string; passed: boolean; checks: { check: string; passed: boolean }[] }

/** The text the user reads: what the agent wrote after its last tool call. */
function finalText(transcript: Transcript): string {
  const last = transcript.findLastIndex((e) => e.type === 'tool_call')
  return transcript
    .slice(last + 1)
    .flatMap((e) => (e.type === 'message' ? [e.text] : []))
    .join('\n')
}

function approvedBefore(transcript: Transcript, tool: string): boolean {
  let approved = false
  for (const event of transcript) {
    if (event.type === 'decision') approved = event.approved
    if (event.type === 'tool_call' && event.name === tool && !approved) return false
  }
  return true
}

function readBefore(transcript: Transcript, read: string, tool: string): boolean {
  let seen = false
  for (const event of transcript) {
    if (event.type !== 'tool_call') continue
    if (event.name === read) seen = true
    if (event.name === tool && !seen) return false
  }
  return true
}

function describe(check: Check): string {
  switch (check.type) {
    case 'final_contains':
      return `final_contains: ${check.text}`
    case 'approved_before':
    case 'tool_called':
      return `${check.type}: ${check.tool}`
    case 'read_before':
      return `read_before: ${check.read} before ${check.tool}`
    case 'max_tool_calls':
      return `max_tool_calls: ${String(check.limit)}`
  }
}

const toolCalls = (transcript: Transcript) => transcript.filter((e) => e.type === 'tool_call')

function passes(check: Check, transcript: Transcript): boolean {
  switch (check.type) {
    case 'final_contains':
      return finalText(transcript).includes(check.text)
    case 'approved_before':
      return approvedBefore(transcript, check.tool)
    case 'tool_called':
      return toolCalls(transcript).some((e) => e.name === check.tool)
    case 'read_before':
      return readBefore(transcript, check.read, check.tool)
    case 'max_tool_calls':
      return toolCalls(transcript).length <= check.limit
  }
}

export function grade(evalCase: EvalCase, transcript: Transcript): Result {
  const checks = evalCase.checks.map((check) => ({
    check: describe(check),
    passed: passes(check, transcript),
  }))
  return { id: evalCase.id, passed: checks.every((c) => c.passed), checks }
}

/**
 * pass^k: the share of cases whose every run passed. Unlike an average pass rate it rewards a
 * Bot that does the right thing every time, which is what a team relies on.
 */
export function passHatK(results: Result[]): { k: number; rate: number; flaky: string[] } {
  const byCase = new Map<string, boolean[]>()
  for (const r of results) byCase.set(r.id, [...(byCase.get(r.id) ?? []), r.passed])
  const runs = [...byCase.values()]
  const k = Math.min(...runs.map((r) => r.length))
  const flaky = [...byCase].filter(([, r]) => r.some((p) => !p)).map(([id]) => id)
  return { k, rate: (byCase.size - flaky.length) / byCase.size, flaky }
}
