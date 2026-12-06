// Pull request titles become the squash commit on main, which drives versions and the
// changelog, so they must follow Conventional Commits.
const TYPES = ['feat', 'fix', 'perf', 'revert', 'refactor', 'docs', 'test', 'build', 'ci', 'chore', 'style']
const TITLE = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9._/-]+\\))?!?: \\S.*$`)

export function checkTitle(title: string): string | null {
  if (TITLE.test(title)) return null
  return (
    `"${title}" is not a Conventional Commit title. Use "<type>(<optional scope>): <summary>", ` +
    `e.g. "fix(backend): reject empty team names". Types: ${TYPES.join(', ')}. ` +
    'Add ! after the type for a breaking change.'
  )
}
