// Renders one CHANGELOG.md section from the first-parent history since the last release:
// one line per merged pull request, so an upstream sync is a single line, not its hundreds
// of upstream commits.
import { commitTitle, type Commit } from './version.ts'

const HEADER = /^(?<type>[a-z]+)(?:\((?<scope>[^)]*)\))?(?<bang>!)?: (?<text>.+)$/
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE: /m

const SECTIONS = [
  ['breaking', '⚠ Breaking changes'],
  ['upstream', 'Upstream (nuphos/nuphos)'],
  ['feat', 'Features'],
  ['fix', 'Bug fixes'],
  ['perf', 'Performance'],
  ['revert', 'Reverts'],
] as const

export type ChangelogCommit = Commit & { sha: string }

export function renderSection(
  version: string,
  date: string,
  commits: ChangelogCommit[],
  repoUrl: string,
): string {
  const groups = new Map<string, string[]>()
  for (const c of commits) {
    const m = HEADER.exec(commitTitle(c))?.groups
    if (!m) continue
    const breaking = Boolean(m.bang) || BREAKING_FOOTER.test(c.body)
    const key = breaking ? 'breaking' : m.scope === 'upstream' ? 'upstream' : m.type
    if (!SECTIONS.some(([k]) => k === key)) continue
    const scope = m.scope && m.scope !== 'upstream' ? `**${m.scope}:** ` : ''
    const line = `- ${scope}${m.text} ([${c.sha.slice(0, 7)}](${repoUrl}/commit/${c.sha}))`
    groups.set(key, [...(groups.get(key) ?? []), line])
  }
  const body = SECTIONS.filter(([k]) => groups.has(k))
    .map(([k, title]) => `### ${title}\n\n${groups.get(k)!.join('\n')}`)
    .join('\n\n')
  return `## [${version}](${repoUrl}/releases/tag/cw-v${version}) (${date})\n\n${body || '_Maintenance release._'}\n`
}

export const MARKER = '<!-- next-release -->'

/** Inserts a section under the marker, newest first. */
export function prependSection(changelog: string, section: string): string {
  if (!changelog.includes(MARKER)) throw new Error(`CHANGELOG.md has no ${MARKER} line`)
  return changelog.replace(MARKER, `${MARKER}\n\n${section.trimEnd()}`)
}

/** The body of one version's section, for its GitHub Release. */
export function sectionFor(changelog: string, version: string): string {
  const start = changelog.indexOf(`## [${version}]`)
  if (start === -1) throw new Error(`CHANGELOG.md has no section for ${version}`)
  const rest = changelog.slice(start)
  const end = rest.indexOf('\n## [', 1)
  return (end === -1 ? rest : rest.slice(0, end)).split('\n').slice(1).join('\n').trim()
}
