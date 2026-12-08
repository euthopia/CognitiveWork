/** Each file a unified diff changes, with the non-blank lines it adds. */
export function addedLines(diff: string): Map<string, string[]> {
  const files = new Map<string, string[]>()
  let current: string[] | undefined
  for (const line of diff.split('\n')) {
    const target = /^\+\+\+ b\/(.+)$/.exec(line)
    if (target) files.set(target[1]!, (current = []))
    else if (current && line.startsWith('+') && line.slice(1).trim()) current.push(line.slice(1))
  }
  return files
}
