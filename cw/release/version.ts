export type Commit = { subject: string; body: string }
export type Bump = 'major' | 'minor' | 'patch'

export const TAG_PREFIX = 'cw-v'

const TAG = /^cw-v(\d+)\.(\d+)\.(\d+)$/
const HEADER = /^(?<type>[a-z]+)(?:\([^)]*\))?(?<bang>!)?: /
const PATCH_TYPES = new Set(['fix', 'perf', 'revert'])
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE: /m

const MERGE_SUBJECT = /^Merge pull request #\d+ from /

/** A merge commit carries its pull request's title on the first line of its body. */
export function commitTitle(commit: Commit): string {
  if (!MERGE_SUBJECT.test(commit.subject)) return commit.subject
  return commit.body.split('\n', 1)[0]?.trim() ?? ''
}

/** The bump the commits imply under Conventional Commits, or null when none is needed. */
function impliedBump(commits: Commit[]): Bump | null {
  const headers = commits.map((c) => HEADER.exec(commitTitle(c))?.groups)
  if (headers.some((h) => h?.bang) || commits.some((c) => BREAKING_FOOTER.test(c.body)))
    return 'major'
  if (headers.some((h) => h?.type === 'feat')) return 'minor'
  if (headers.some((h) => h && PATCH_TYPES.has(h.type))) return 'patch'
  return null
}

export function nextVersion(
  lastTag: string | null,
  commits: Commit[],
  override?: Bump,
): string | null {
  if (lastTag === null) return '1.0.0'
  const parts = TAG.exec(lastTag)
  if (!parts) throw new Error(`Last release tag "${lastTag}" is not cw-vX.Y.Z`)
  const [major, minor, patch] = parts.slice(1).map(Number)
  const bump = override ?? impliedBump(commits)
  if (bump === 'major') return `${major + 1}.0.0`
  if (bump === 'minor') return `${major}.${minor + 1}.0`
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`
  return null
}
