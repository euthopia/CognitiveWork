// Composes CognitiveWork's agent system prompt from upstream's at build time: our intro in place
// of upstream's (everything before the first heading), upstream's general sections kept as
// they are (so their improvements keep arriving), named upstream sections dropped, ours appended.

export type PromptPlan = {
  intro: string
  /** Upstream `# ` headings to leave out; each must exist, so a rename is noticed. */
  drop: string[]
  append: string
}

export function composePrompt(upstream: string, plan: PromptPlan): string {
  const lines = upstream.split('\n')
  const first = lines.findIndex((line) => line.startsWith('# '))
  const body = first === -1 ? [] : lines.slice(first)

  const sections: { heading: string; text: string[] }[] = []
  for (const line of body) {
    if (line.startsWith('# ')) sections.push({ heading: line.slice(2).trim(), text: [line] })
    else sections.at(-1)?.text.push(line)
  }
  for (const name of plan.drop) {
    if (!sections.some((s) => s.heading === name)) {
      throw new Error(`Upstream prompt has no section "${name}" to drop`)
    }
  }
  const kept = sections.filter((s) => !plan.drop.includes(s.heading))
  const trim = (text: string) => text.replace(/\s+$/, '')
  const parts = [plan.intro, ...kept.map((s) => s.text.join('\n')), plan.append]
    .map(trim)
    .filter(Boolean)
  return `${parts.join('\n\n')}\n`
}
