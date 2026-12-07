import { describe, expect, test } from 'bun:test'

import { composePrompt } from './prompt.ts'

const upstream = [
  'You are the Nuphos Agent. A DevOps intro.',
  '',
  'More intro about cloud CLIs.',
  '',
  '# Research and reports',
  '',
  '- Conclusion first.',
  '',
  '# Never self-limit',
  '',
  'Cloud rules.',
  '',
  '# Memory',
  '',
  'Save memories.',
  '',
].join('\n')

describe('composePrompt', () => {
  test('replaces the intro, drops named sections and appends ours, keeping the rest', () => {
    const out = composePrompt(upstream, {
      intro: 'You are a CognitiveWork Bot.',
      drop: ['Never self-limit'],
      append: '# How you work\n\nThe loop.',
    })
    expect(out).toBe(
      [
        'You are a CognitiveWork Bot.',
        '',
        '# Research and reports',
        '',
        '- Conclusion first.',
        '',
        '# Memory',
        '',
        'Save memories.',
        '',
        '# How you work',
        '',
        'The loop.',
        '',
      ].join('\n'),
    )
  })

  test('refuses to drop a section upstream no longer has, so a rename is noticed', () => {
    expect(() =>
      composePrompt(upstream, { intro: 'x', drop: ['Choosing local command tools'], append: '' }),
    ).toThrow('no section "Choosing local command tools"')
  })
})
