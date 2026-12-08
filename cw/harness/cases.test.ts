import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { EvalCase } from './grade.ts'

const here = import.meta.dirname
const cases = readdirSync(join(here, 'cases')).map(
  (name) =>
    JSON.parse(readFileSync(join(here, 'cases', name), 'utf8')) as EvalCase & {
      skill: string
      prompt: string
    },
)
const skills = readdirSync(join(here, '../agent/skills'))
const KNOWN = new Set([
  'final_contains',
  'approved_before',
  'read_before',
  'tool_called',
  'max_tool_calls',
])

describe('eval cases', () => {
  test('every CognitiveWork Skill has at least one eval case', () => {
    const covered = new Set(cases.map((c) => c.skill))
    expect(skills.filter((s) => !covered.has(s))).toEqual([])
  })

  test('every case is well formed: a known Skill, a prompt and known checks', () => {
    for (const c of cases) {
      expect(skills).toContain(c.skill)
      expect(c.prompt.length).toBeGreaterThan(0)
      expect(c.checks.length).toBeGreaterThan(0)
      for (const check of c.checks) expect(KNOWN.has(check.type)).toBe(true)
    }
  })
})
