export type Brand = {
  name: string
  domain: string
  api: string
  desktopId: string
  scheme: string
  /** owner/name on GitHub, whose Releases carry desktop updates. */
  repository: string
}

// t('…') or t("…"), possibly on the next line, with escaped characters inside; the literal is
// the translation key. Same shape as apps/desktop/src/i18n/i18n.test.ts reads them.
const TRANSLATED = /\bt\((\s*)(['"])((?:(?!\2)[^\\]|\\.)*)\2/g
const PRODUCT = /\bNuphos\b/g
const API_ORIGIN = /https:\/\/api\.nuphos\.ai\b/g
// nuphos.ai and its subdomains other than api. (docs., www.): the product's web pages.
const WEB_ORIGIN = /https:\/\/((?:[a-z0-9-]+\.)?)nuphos\.ai\b/g

const rename = (text: string, brand: Brand) => text.replace(PRODUCT, brand.name)

export function rebrandSource(source: string, brand: Brand): string {
  return source
    .replace(API_ORIGIN, brand.api)
    .replace(WEB_ORIGIN, (_match, sub: string) => `https://${sub}${brand.domain}`)
    .replace(
      TRANSLATED,
      (_match, space: string, quote: string, text: string) =>
        `t(${space}${quote}${rename(text, brand)}${quote}`,
    )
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

/** What a user would still see of the upstream brand: translated strings and web addresses. */
export function brandLeaks(source: string): string[] {
  const leaks: string[] = []
  for (const match of source.matchAll(TRANSLATED)) {
    if (/\bNuphos\b/.test(match[3] ?? '')) leaks.push(match[0])
  }
  // WEB_ORIGIN also matches api.nuphos.ai.
  for (const match of source.matchAll(WEB_ORIGIN)) leaks.push(match[0])
  return leaks
}
