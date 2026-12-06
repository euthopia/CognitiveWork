// Release tooling for CognitiveWork. Run with Bun from the repository root:
//
//   bun cw/release/cli.ts next [--bump patch|minor|major]      print the next version, or nothing
//   bun cw/release/cli.ts prepare [--bump ...]                  write its CHANGELOG.md section
//   bun cw/release/cli.ts notes <X.Y.Z>                         print a version's release notes
//   bun cw/release/cli.ts check-title "<pull request title>"
//   bun cw/release/cli.ts check-promotion <env> <cw-vX.Y.Z> <history.json> [--rollback]
//
// Versions come from git tags (cw-vX.Y.Z) and the first-parent history of main, so upstream
// files are never edited to record a version and syncs from nuphos/nuphos do not conflict.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

import { prependSection, renderSection, sectionFor, type ChangelogCommit } from './changelog.ts'
import { checkPromotion, type Deployment } from './promotion.ts'
import { checkTitle } from './title.ts'
import { nextVersion, type Bump } from './version.ts'

const CHANGELOG = 'CHANGELOG.md'
/** Marks the upstream commit CognitiveWork forked from; the first release starts there. */
const BASELINE = 'cw-base'

const git = (...args: string[]) => execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

function lastTag(): string | null {
  try {
    return git('describe', '--tags', '--abbrev=0', '--first-parent', '--match', 'cw-v*', 'HEAD')
  } catch {
    try {
      git('rev-parse', '--verify', '--quiet', `refs/tags/${BASELINE}`)
    } catch {
      throw new Error(
        `No ${BASELINE} tag: fetch tags (git fetch --tags, or fetch-depth: 0 in Actions).`,
      )
    }
    return null
  }
}

/** One entry per first-parent commit: a squash-merged pull request or a merged sync. */
function commitsSince(tag: string | null): ChangelogCommit[] {
  const log = git('log', '--first-parent', '--format=%H%x1f%s%x1f%b%x1e', `${tag ?? BASELINE}..HEAD`)
  return log
    .split('\x1e')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const [sha = '', subject = '', body = ''] = r.split('\x1f')
      return { sha, subject, body: body.trim() }
    })
}

function repoUrl(): string {
  const remote = git('remote', 'get-url', 'origin')
  return remote.replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '')
}

function bumpFlag(args: string[]): Bump | undefined {
  const value = args[args.indexOf('--bump') + 1]
  if (!args.includes('--bump') || value === 'auto') return undefined
  if (value === 'patch' || value === 'minor' || value === 'major') return value
  throw new Error(`--bump must be auto, patch, minor or major, not "${value}"`)
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const [command, ...args] = process.argv.slice(2)

try {
  run()
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
}

function run() {
switch (command) {
  case 'next': {
    const tag = lastTag()
    console.log(nextVersion(tag, commitsSince(tag), bumpFlag(args)) ?? '')
    break
  }
  case 'prepare': {
    const tag = lastTag()
    const commits = commitsSince(tag)
    const version = nextVersion(tag, commits, bumpFlag(args))
    if (!version) fail('Nothing to release: no feat, fix, perf or revert since the last release.')
    const date = new Date().toISOString().slice(0, 10)
    const section = renderSection(version, date, commits, repoUrl())
    writeFileSync(CHANGELOG, prependSection(readFileSync(CHANGELOG, 'utf8'), section))
    console.log(version)
    break
  }
  case 'notes': {
    console.log(sectionFor(readFileSync(CHANGELOG, 'utf8'), args[0] ?? fail('notes <X.Y.Z>')))
    break
  }
  case 'check-title': {
    const problem = checkTitle(args.join(' '))
    if (problem) fail(problem)
    console.log('Title follows Conventional Commits.')
    break
  }
  case 'check-promotion': {
    const [environment = '', version = '', historyFile = ''] = args
    const history = JSON.parse(readFileSync(historyFile, 'utf8')) as Deployment[]
    const result = checkPromotion(environment, version, history, args.includes('--rollback'))
    if (!result.ok) fail(result.reason)
    console.log(`${version} may deploy to ${environment}.`)
    break
  }
  default:
    fail('Commands: next, prepare, notes, check-title, check-promotion (see the header of cw/release/cli.ts)')
}
}
