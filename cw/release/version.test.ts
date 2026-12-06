import { describe, expect, test } from 'bun:test'

import { nextVersion } from './version.ts'

const commit = (subject: string, body = '') => ({ subject, body })

describe('nextVersion', () => {
  test('the first release is 1.0.0', () => {
    expect(nextVersion(null, [commit('fix: anything')])).toBe('1.0.0')
  })

  test('a fix since the last release bumps the patch', () => {
    expect(nextVersion('cw-v1.2.3', [commit('fix(api): reject empty names (#12)')])).toBe('1.2.4')
  })

  test('a feature bumps the minor and resets the patch', () => {
    const commits = [commit('fix: a typo'), commit('feat(bots): schedule a bot (#14)')]
    expect(nextVersion('cw-v1.2.3', commits)).toBe('1.3.0')
  })

  test('a breaking change marked with ! bumps the major', () => {
    expect(nextVersion('cw-v1.2.3', [commit('feat(api)!: drop v1 routes')])).toBe('2.0.0')
  })

  test('a BREAKING CHANGE footer bumps the major', () => {
    const body = 'Clients must re-authenticate.\n\nBREAKING CHANGE: session tokens are rotated'
    expect(nextVersion('cw-v1.2.3', [commit('fix(auth): rotate tokens', body)])).toBe('2.0.0')
  })

  test('docs, ci and chores alone need no release', () => {
    const commits = [commit('docs: fix a link'), commit('ci: cache pnpm'), commit('chore: tidy')]
    expect(nextVersion('cw-v1.2.3', commits)).toBeNull()
  })

  test('a manual bump overrides what the commits imply', () => {
    expect(nextVersion('cw-v1.2.3', [commit('chore: rebuild')], 'patch')).toBe('1.2.4')
    expect(nextVersion('cw-v1.2.3', [commit('fix: x')], 'major')).toBe('2.0.0')
  })

  test('a merged upstream sync counts by its pull request title', () => {
    const sync = commit(
      'Merge pull request #21 from euthopia/upstream-sync',
      'feat(upstream): sync nuphos/nuphos to 9aa1363',
    )
    expect(nextVersion('cw-v1.2.3', [sync])).toBe('1.3.0')
  })

  test('a tag that is not cw-vX.Y.Z is refused', () => {
    expect(() => nextVersion('v1.2.3', [commit('fix: x')])).toThrow('cw-vX.Y.Z')
    expect(() => nextVersion('cw-v1.2', [commit('fix: x')])).toThrow('cw-vX.Y.Z')
  })
})
