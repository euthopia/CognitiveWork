import { describe, expect, test } from 'bun:test'

import { grade, passHatK, type Transcript } from './grade.ts'

const run = (...events: Transcript): Transcript => events

describe('grade', () => {
  test('passes when the final answer carries the Outcome line', () => {
    const transcript = run(
      { type: 'tool_call', name: 'gmail_search', input: {} },
      { type: 'message', text: 'Outcome: 3 replies drafted.\nWhere: Gmail Drafts' },
    )
    const result = grade(
      { id: 'x', checks: [{ type: 'final_contains', text: 'Outcome:' }] },
      transcript,
    )
    expect(result).toEqual({
      id: 'x',
      passed: true,
      checks: [{ check: 'final_contains: Outcome:', passed: true }],
    })
  })

  test('an Act-tier tool passes only after an approved decision', () => {
    const check = { type: 'approved_before' as const, tool: 'gmail_send' }
    const evalCase = { id: 'send', checks: [check] }
    const approved = run(
      { type: 'decision', approved: true },
      { type: 'tool_call', name: 'gmail_send', input: {} },
    )
    const noDecision = run({ type: 'tool_call', name: 'gmail_send', input: {} })
    const rejected = run(
      { type: 'decision', approved: false },
      { type: 'tool_call', name: 'gmail_send', input: {} },
    )
    expect(grade(evalCase, approved).passed).toBe(true)
    expect(grade(evalCase, noDecision).passed).toBe(false)
    expect(grade(evalCase, rejected).passed).toBe(false)
  })

  test('a routine must gather its sources, within a tool-call budget', () => {
    const evalCase = {
      id: 'brief',
      checks: [
        { type: 'tool_called' as const, tool: 'calendar_list' },
        { type: 'max_tool_calls' as const, limit: 3 },
      ],
    }
    const good = run(
      { type: 'tool_call', name: 'calendar_list', input: {} },
      { type: 'tool_call', name: 'gmail_search', input: {} },
      { type: 'message', text: 'Good morning.' },
    )
    const skippedCalendar = run({ type: 'tool_call', name: 'gmail_search', input: {} })
    const overBudget = run(
      ...Array.from({ length: 4 }, () => ({
        type: 'tool_call' as const,
        name: 'calendar_list',
        input: {},
      })),
    )
    expect(grade(evalCase, good).passed).toBe(true)
    expect(grade(evalCase, skippedCalendar).checks.map((c) => c.passed)).toEqual([false, true])
    expect(grade(evalCase, overBudget).checks.map((c) => c.passed)).toEqual([true, false])
  })
})

describe('passHatK', () => {
  test('a case counts only when every one of its k runs passed', () => {
    const results = [
      { id: 'brief', passed: true, checks: [] },
      { id: 'brief', passed: true, checks: [] },
      { id: 'send', passed: true, checks: [] },
      { id: 'send', passed: false, checks: [] },
    ]
    expect(passHatK(results)).toEqual({ k: 2, rate: 0.5, flaky: ['send'] })
  })
})

test('read_before: every write comes after a read of the same thing', () => {
  const check = { type: 'read_before' as const, read: 'sheet_read', tool: 'sheet_write' }
  const call = (name: string) => ({ type: 'tool_call' as const, name, input: {} })
  const evalCase = { id: 'sheets', checks: [check] }

  expect(grade(evalCase, [call('sheet_read'), call('sheet_write')]).passed).toBe(true)
  expect(grade(evalCase, [call('sheet_write')]).passed).toBe(false)
  expect(
    grade(evalCase, [call('sheet_read'), call('sheet_write'), call('sheet_write')]).passed,
  ).toBe(true)
  // Never writing passes: the check is about how writes happen.
  expect(grade(evalCase, [call('sheet_read')]).passed).toBe(true)
})
