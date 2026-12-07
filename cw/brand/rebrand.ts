export type Brand = {
  name: string
  domain: string
  api: string
  desktopId: string
  scheme: string
  /** owner/name on GitHub, whose Releases carry desktop updates. */
  repository: string
}

// "Nuphos" as a word of wording, wherever it appears: translated strings, messages, templates,
// emails, catalogs, comments. Not when it is joined to an identifier, header, path or dotted
// name (NuphosApi, X-Nuphos-…, Nuphos-Desktop/1.0, Theme.Nuphos, nuphos, NUPHOS_), since
// those are names other code, the mobile apps or the upstream runtime match exactly.
const WORDING = /(?<![\w$.\-/])Nuphos(?![\w$\-])/g
const API_ORIGIN = /https:\/\/api\.nuphos\.ai\b/g
// nuphos.ai and its subdomains other than api. (docs., www.): the product's web pages.
const WEB_ORIGIN = /https:\/\/((?:[a-z0-9-]+\.)?)nuphos\.ai\b/g

const rename = (text: string, brand: Brand) => text.replace(WORDING, brand.name)

export function rebrandSource(source: string, brand: Brand): string {
  const addresses = source
    .replace(API_ORIGIN, brand.api)
    .replace(WEB_ORIGIN, (_match, sub: string) => `https://${sub}${brand.domain}`)
  return rename(addresses, brand)
}

/** A translation catalog is keyed by the English source text, so keys change with the code. */
export function rebrandCatalog(
  catalog: Record<string, string>,
  brand: Brand,
): Record<string, string> {
  // Sorted like apps/desktop/scripts/sort-locales.mjs, since renaming moves keys.
  return Object.fromEntries(
    Object.entries(catalog)
      .map(([key, value]) => [rename(key, brand), rename(value, brand)] as const)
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
  // WEB_ORIGIN also matches api.nuphos.ai.
  for (const match of source.matchAll(WEB_ORIGIN)) leaks.push(match[0])
  return leaks
}
