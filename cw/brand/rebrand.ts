export type Brand = {
  name: string
  domain: string
  api: string
  desktopId: string
  scheme: string
  /** owner/name on GitHub, whose Releases carry desktop updates. */
  repository: string
  /** Upstream positioning replaced with ours, applied before the name is renamed. */
  copy?: CopyOverride[]
}

export type CopyOverride = {
  /** Upstream text, exactly as it appears (a translation key, a sentence in a message). */
  from: string
  to: string
  /** The new text in each desktop locale, for when `from` is a translation key. */
  translations?: Record<string, string>
}

/** Longest first, so a sentence is replaced before a phrase it contains. */
const overrides = (brand: Brand) =>
  [...(brand.copy ?? [])].sort((a, b) => b.from.length - a.from.length)

// "Nuphos" as a word of wording, wherever it appears: translated strings, messages, templates,
// emails, catalogs, comments. Not when it is joined to an identifier, header, path or dotted
// name (NuphosApi, X-Nuphos-…, Nuphos-Desktop/1.0, Theme.Nuphos, nuphos, NUPHOS_), since
// those are names other code, the mobile apps or the upstream runtime match exactly.
// After a slash only as the start of a sentence (a regex literal like /Nuphos couldn't …/),
// never as a path segment or role name (Application Support/Nuphos/, roleName/Nuphos).
const WORDING = /(?<![\w$.\-/])Nuphos(?![\w$\-])|(?<=\/)Nuphos(?= )/g
// The nuphos.ai domain and its subdomains, in any case, with or without a scheme, and with
// regex-escaped dots (nuphos\.ai) as tests and URL checks write them. api. maps to our API
// host; every other subdomain (www., docs., app.) keeps its name on our domain.
const HOST = /(?<![\w-])((?:[a-z0-9-]+\\?\.)*)nuphos(\\?\.)ai(?![\w-])/gi

/** The name as wording, and the domain wherever it appears. */
const rename = (text: string, brand: Brand) => {
  const apiHost = new URL(brand.api).host
  return text
    .replace(HOST, (_match, subs: string, dot: string) => {
      const sub = subs.toLowerCase().replaceAll('\\', '')
      const host = sub === 'api.' ? apiHost : `${sub}${brand.domain}`
      return host.replaceAll('.', dot)
    })
    .replace(WORDING, brand.name)
}

export function rebrandSource(source: string, brand: Brand): string {
  const copied = overrides(brand).reduce((text, o) => text.split(o.from).join(o.to), source)
  return rename(copied, brand)
}

/** A translation catalog is keyed by the English source text, so keys change with the code. */
export function rebrandCatalog(
  catalog: Record<string, string>,
  brand: Brand,
  locale = '',
): Record<string, string> {
  const entry = ([key, value]: [string, string]): readonly [string, string] => {
    const o = overrides(brand).find((c) => c.from === key)
    if (!o) return [rename(key, brand), rename(value, brand)]
    const translated = o.translations?.[locale]
    if (!translated) throw new Error(`"${o.to}" has no ${locale} translation in brand.json`)
    return [o.to, translated]
  }
  // Sorted like apps/desktop/scripts/sort-locales.mjs, since renaming moves keys.
  return Object.fromEntries(
    Object.entries(catalog)
      .map(entry)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  )
}

type DesktopPackage = { build: Record<string, unknown> } & Record<string, unknown>

/** electron-builder settings: identity, deep-link schemes, update feed and macOS prompts. */
export function rebrandDesktopPackage<T extends DesktopPackage>(pkg: T, brand: Brand): T {
  const [owner, repo] = brand.repository.split('/')
  const mac = pkg.build.mac as { extendInfo?: Record<string, string> } | undefined
  const build: Record<string, unknown> = {
    ...pkg.build,
    appId: brand.desktopId,
    productName: brand.name,
    protocols: [{ name: brand.name, schemes: [brand.scheme, 'nuphos'] }],
    publish: { provider: 'github', owner, repo },
  }
  if (mac?.extendInfo) {
    build.mac = {
      ...mac,
      extendInfo: Object.fromEntries(
        Object.entries(mac.extendInfo).map(([k, v]) => [k, rename(v, brand)]),
      ),
    }
  }
  return { ...pkg, build }
}

/** What a user would still see of the upstream brand: its name as wording, and its web addresses. */
export function brandLeaks(source: string): string[] {
  const leaks: string[] = []
  for (const match of source.matchAll(WORDING)) {
    const line = source.slice(source.lastIndexOf('\n', match.index) + 1).split('\n', 1)[0] ?? ''
    leaks.push(line.trim().slice(0, 120))
  }
  for (const match of source.matchAll(HOST)) leaks.push(match[0])
  return leaks
}

/**
 * Marks upstream tests of behaviour we change on purpose as skipped, by exact name. A name that
 * no longer matches throws, so the list of differences can't go stale unnoticed.
 */
export function skipTests(source: string, names: string[]): string {
  return names.reduce((text, name) => {
    const quoted = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const call = new RegExp(`\\b(test|it)\\((\\s*)(['"\`])${quoted}\\3`, 'g')
    if (!call.test(text)) throw new Error(`No test named "${name}" to skip`)
    return text.replace(
      call,
      (_m, fn: string, space: string, q: string) => `${fn}.skip(${space}${q}${name}${q}`,
    )
  }, source)
}

/**
 * Our features' wording added to a translation catalog. Each entry needs this locale's
 * translation, and none may take a key upstream already uses: both fail the build.
 */
export function mergeTranslations(
  catalog: Record<string, string>,
  ours: Record<string, Record<string, string>>,
  locale: string,
): Record<string, string> {
  const merged = { ...catalog }
  for (const [key, translations] of Object.entries(ours)) {
    if (key in catalog) throw new Error(`"${key}" is already in upstream's ${locale} catalog`)
    const value = translations[locale]
    if (!value) throw new Error(`"${key}" has no ${locale} translation`)
    merged[key] = value
  }
  return Object.fromEntries(Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}
