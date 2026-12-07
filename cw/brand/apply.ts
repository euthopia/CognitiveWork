// Applies the CognitiveWork brand (cw/brand/brand.json) to a source tree, for release builds
// (ADR 0004). It rewrites files in place, so it runs on a throwaway copy or a CI checkout,
// never on your working tree:
//
//   bun cw/brand/apply.ts <source root>            rebrand every app, then check for leaks
//   bun cw/brand/apply.ts <source root> --check    only check
//
// Every app (desktop, backend, iOS, Android): "Nuphos" as wording becomes CognitiveWork, and
// nuphos.ai addresses become cognitivexr.app. The desktop also gets its translation catalogs
// (keys and values together), window title, electron-builder identity and icons. Left as they
// are: code identifiers, settings, headers and nuphos:// links (names other code matches), and
// LICENSE / NOTICE, whose attribution Apache-2.0 requires.
import {
  copyFileSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, relative, resolve } from 'node:path'

import {
  brandLeaks,
  rebrandCatalog,
  rebrandDesktopPackage,
  rebrandSource,
  type Brand,
  type CopyOverride,
} from './rebrand.ts'

const here = import.meta.dirname
const repo = resolve(here, '../..')

type BrandFile = {
  name: string
  domain: string
  repository: string
  ids: { desktop: string; scheme: string }
  environments: { prod: { api: string } }
  /** Upstream file (relative to the source root) → its CognitiveWork replacement (relative to this repo). */
  assets: Record<string, string>
  copy: CopyOverride[]
}

function loadBrandFile(): BrandFile {
  return JSON.parse(readFileSync(join(here, 'brand.json'), 'utf8')) as BrandFile
}

export function loadBrand(): Brand {
  const file = loadBrandFile()
  return {
    name: file.name,
    domain: file.domain,
    api: file.environments.prod.api,
    desktopId: file.ids.desktop,
    scheme: file.ids.scheme,
    repository: file.repository,
    copy: file.copy,
  }
}

/** Where each app's user-facing wording lives. Tests are left alone: they assert upstream's. */
const TARGETS = [
  { app: 'desktop', dirs: ['apps/desktop/src', 'apps/desktop/electron'], files: /\.tsx?$/ },
  {
    app: 'backend',
    dirs: ['apps/backend/src', 'apps/backend/bin'],
    files: /\.(ts|md|sh|py)$|^nuphos-admin$/,
  },
  {
    app: 'ios',
    dirs: [
      'apps/ios/nuphos-ios',
      'apps/ios/NuphosWidgets',
      'apps/ios/NuphosNotifications',
      'apps/ios/NuphosShare',
      'apps/ios/Shared',
      'apps/ios/ShareSupport',
    ],
    files: /\.(swift|xcstrings|strings|plist)$/,
  },
  { app: 'android', dirs: ['apps/android/app/src/main'], files: /\.(kt|xml)$/ },
]
const SKIP_DIRS = new Set(['node_modules', 'test', 'tests', 'UITests', 'androidTest', 'dist'])
const TEST_FILE = /\.test\.|Tests?\.(swift|kt)$/

function walk(dir: string, files: RegExp): string[] {
  const out: string[] = []
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return out // an app this tree does not have
  }
  for (const entry of entries) {
    if (entry.startsWith('.') || SKIP_DIRS.has(entry)) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) out.push(...walk(path, files))
    else if (files.test(entry) && !TEST_FILE.test(entry)) out.push(path)
  }
  return out
}

function wordingFiles(root: string): { app: string; path: string }[] {
  return TARGETS.flatMap(({ app, dirs, files }) =>
    dirs.flatMap((dir) => walk(join(root, dir), files).map((path) => ({ app, path }))),
  )
}

function edit(path: string, change: (text: string) => string): boolean {
  const before = readFileSync(path, 'utf8')
  const after = change(before)
  if (after !== before) writeFileSync(path, after)
  return after !== before
}

function apply(root: string, brand: Brand): void {
  const changed: Record<string, number> = {}
  for (const { app, path } of wordingFiles(root)) {
    if (edit(path, (text) => rebrandSource(text, brand))) changed[app] = (changed[app] ?? 0) + 1
  }
  const desktop = join(root, 'apps/desktop')
  const locales = join(desktop, 'src/i18n/locales')
  for (const name of readdirSync(locales).filter((n) => n.endsWith('.json'))) {
    edit(join(locales, name), (text) => {
      const catalog = JSON.parse(text) as Record<string, string>
      const locale = name.replace(/\.json$/, '')
      return `${JSON.stringify(rebrandCatalog(catalog, brand, locale), null, 2)}\n`
    })
  }
  edit(join(desktop, 'index.html'), (text) =>
    text.replace(/<title>[^<]*<\/title>/, `<title>${brand.name}</title>`),
  )
  edit(join(desktop, 'package.json'), (text) => {
    const pkg = JSON.parse(text) as { build: Record<string, unknown> }
    return `${JSON.stringify(rebrandDesktopPackage(pkg, brand), null, 2)}\n`
  })
  const assets = Object.entries(loadBrandFile().assets)
  for (const [target, source] of assets) copyFileSync(join(repo, source), join(root, target))
  const summary = Object.entries(changed)
    .map(([app, n]) => `${app} ${n}`)
    .join(', ')
  console.log(
    `Rebranded files (${summary}), the desktop catalogs, title and identity, and ${assets.length} icon and logo files.`,
  )
}

function check(root: string): number {
  let count = 0
  const positioning = loadBrandFile().copy.map((c) => c.from)
  for (const { path } of wordingFiles(root)) {
    const text = readFileSync(path, 'utf8')
    const leaks = [...brandLeaks(text), ...positioning.filter((from) => text.includes(from))]
    for (const leak of leaks) console.error(`${relative(root, path)}: ${leak}`)
    count += leaks.length
  }
  const desktop = join(root, 'apps/desktop')
  for (const name of readdirSync(join(desktop, 'src/i18n/locales'))) {
    const leaks = brandLeaks(readFileSync(join(desktop, 'src/i18n/locales', name), 'utf8'))
    if (leaks.length)
      console.error(`apps/desktop/src/i18n/locales/${name}: ${leaks.length} entries`)
    count += leaks.length
  }
  const pkg = JSON.parse(readFileSync(join(desktop, 'package.json'), 'utf8')) as {
    build: { productName?: string }
  }
  if (pkg.build.productName === 'Nuphos') {
    console.error('apps/desktop/package.json: productName is still Nuphos')
    count++
  }
  // Icons and logos: each upstream image must have been replaced by its CognitiveWork file.
  for (const [target, source] of Object.entries(loadBrandFile().assets)) {
    if (!readFileSync(join(root, target)).equals(readFileSync(join(repo, source)))) {
      console.error(`${target}: still upstream's image (expected ${basename(source)})`)
      count++
    }
  }
  return count
}

const [target, flag] = process.argv.slice(2)
if (!target) {
  console.error('Usage: bun cw/brand/apply.ts <source root> [--check]')
  process.exit(2)
}
const root = resolve(target)
if (flag !== '--check' && realpathSync(root) === realpathSync(repo) && !process.env.CI) {
  console.error('Refusing to rewrite your working tree. Run it on a copy, or in CI.')
  process.exit(2)
}
if (flag !== '--check') apply(root, loadBrand())
const leaks = check(root)
if (leaks > 0) {
  console.error(`${leaks} place(s) still show the upstream brand.`)
  process.exit(1)
}
console.log('No upstream brand left in wording, web addresses, app identity, icons or logos.')
