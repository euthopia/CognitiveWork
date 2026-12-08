// Applies the CognitiveWork brand (cw/brand/brand.json) to a source tree, for release builds
// (ADR 0004). It rewrites files in place, so it runs on a throwaway copy or a CI checkout,
// never on your working tree:
//
//   bun cw/brand/apply.ts <source root>            rebrand every app, then check for leaks
//   bun cw/brand/apply.ts <source root> --check    only check
//   bun cw/brand/apply.ts <source root> --with-tests
//       also rebrand the tests and e2e scenarios, so they test the CognitiveWork build: they
//       then expect "CognitiveWork" and cognitivexr.app wherever they expected upstream's.
//       Tests of behaviour we change on purpose are handled as expected-test-differences.json
//       says, each with its reason.
//
// Every app (desktop, backend, iOS, Android): "Nuphos" as wording becomes CognitiveWork, and
// nuphos.ai addresses become cognitivexr.app. The desktop also gets its translation catalogs
// (keys and values together), window title, electron-builder identity and icons. Left as they
// are: code identifiers, settings, headers and nuphos:// links (names other code matches), and
// LICENSE / NOTICE, whose attribution Apache-2.0 requires.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'

import {
  brandLeaks,
  rebrandCatalog,
  rebrandDesktopPackage,
  rebrandSource,
  skipTests,
  type Brand,
  type CopyOverride,
} from './rebrand.ts'
import { composePrompt } from './prompt.ts'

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
  /** Folder in the source tree → our folder whose files are added to it (relative to this repo). */
  overlays?: Record<string, string>
  /** The agent system prompt: our intro and sections around upstream's general ones. */
  prompt?: { target: string; intro: string; append: string; drop: string[] }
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

/**
 * Where each app's user-facing wording lives. Tests are rebranded only with --with-tests, so a
 * test run checks the CognitiveWork build against CognitiveWork wording.
 */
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
/** Tests outside the app sources, rebranded only with --with-tests. */
const TEST_TARGETS = [
  { app: 'e2e', dirs: ['scripts/e2e'], files: /\.(ts|mjs)$/ },
  { app: 'desktop', dirs: ['apps/desktop/local-runtime'], files: /\.test\.mjs$/ },
]
const TEST_DIRS = new Set(['test', 'tests', 'UITests', 'androidTest'])
const SKIP_DIRS = new Set(['node_modules', 'dist'])
const TEST_FILE = /\.test\.|Tests?\.(swift|kt)$/

function walk(dir: string, files: RegExp, withTests = false): string[] {
  const out: string[] = []
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return out // an app this tree does not have
  }
  for (const entry of entries) {
    if (entry.startsWith('.') || SKIP_DIRS.has(entry)) continue
    if (!withTests && TEST_DIRS.has(entry)) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) out.push(...walk(path, files, withTests))
    else if (files.test(entry) && (withTests || !TEST_FILE.test(entry))) out.push(path)
  }
  return out
}

/**
 * Upstream tests of behaviour CognitiveWork changes on purpose, each with its reason: `skip`
 * tests are marked skipped, `keep` leaves a file's tail as upstream wrote it.
 */
type TestDifferences = {
  skip: { file: string; test: string; reason: string }[]
  /** The file's text from the line `from` to its end. */
  keep: { file: string; from: string; reason: string }[]
}
const differences = JSON.parse(
  readFileSync(join(here, 'expected-test-differences.json'), 'utf8'),
) as TestDifferences

function wordingFiles(root: string, withTests = false): { app: string; path: string }[] {
  return [...TARGETS, ...(withTests ? TEST_TARGETS : [])].flatMap(({ app, dirs, files }) =>
    dirs.flatMap((dir) => walk(join(root, dir), files, withTests).map((path) => ({ app, path }))),
  )
}

/** Rebrands a file's text, except a `keep` tail, which stays as upstream wrote it. */
function rebrandFile(root: string, path: string, text: string, brand: Brand): string {
  const keep = differences.keep.find((k) => join(root, k.file) === path)
  if (!keep) return rebrandSource(text, brand)
  const at = text.indexOf(keep.from)
  if (at < 0) throw new Error(`${keep.file} no longer has "${keep.from}" to keep from`)
  return rebrandSource(text.slice(0, at), brand) + text.slice(at)
}

function skipDifferences(root: string): void {
  const byFile = Map.groupBy(differences.skip, (d) => d.file)
  for (const [file, tests] of byFile) {
    edit(join(root, file), (text) =>
      skipTests(
        text,
        tests.map((t) => t.test),
      ),
    )
  }
}

/** Every file under `dir`, as paths relative to it. */
function filesUnder(dir: string, rel = ''): string[] {
  return readdirSync(join(dir, rel)).flatMap((entry) => {
    const path = join(rel, entry)
    return statSync(join(dir, path)).isDirectory() ? filesUnder(dir, path) : [path]
  })
}

/**
 * Overlays add our files (Skills, prompts) to an upstream folder. Adding is fine; replacing
 * an upstream file is refused, so an upstream rename can never be silently shadowed.
 */
function applyOverlays(root: string, overlays: Record<string, string>): number {
  let count = 0
  for (const [target, source] of Object.entries(overlays)) {
    for (const rel of filesUnder(join(repo, source))) {
      const to = join(root, target, rel)
      if (existsSync(to))
        throw new Error(`Overlay ${source}/${rel} would replace upstream's ${target}/${rel}`)
      mkdirSync(dirname(to), { recursive: true })
      copyFileSync(join(repo, source, rel), to)
      count++
    }
  }
  return count
}

function edit(path: string, change: (text: string) => string): boolean {
  const before = readFileSync(path, 'utf8')
  const after = change(before)
  if (after !== before) writeFileSync(path, after)
  return after !== before
}

function composeAgentPrompt(root: string): void {
  const plan = loadBrandFile().prompt
  if (!plan) return
  const read = (rel: string) => readFileSync(join(repo, rel), 'utf8')
  edit(join(root, plan.target), (upstream) =>
    composePrompt(upstream, {
      intro: read(plan.intro),
      append: read(plan.append),
      drop: plan.drop,
    }),
  )
}

function apply(root: string, brand: Brand, withTests: boolean): void {
  // Before the wording pass: the sections to drop are named by upstream's headings.
  composeAgentPrompt(root)
  const changed: Record<string, number> = {}
  for (const { app, path } of wordingFiles(root, withTests)) {
    if (edit(path, (text) => rebrandFile(root, path, text, brand)))
      changed[app] = (changed[app] ?? 0) + 1
  }
  if (withTests) skipDifferences(root)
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
  const overlaid = applyOverlays(root, loadBrandFile().overlays ?? {})
  const summary = Object.entries(changed)
    .map(([app, n]) => `${app} ${n}`)
    .join(', ')
  console.log(
    `Rebranded files (${summary}), the desktop catalogs, title and identity, ${assets.length} icon and logo files, and ${overlaid} overlay files.`,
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
  // The agent prompt opens with our intro and carries our harness.
  const prompt = loadBrandFile().prompt
  if (prompt) {
    const text = readFileSync(join(root, prompt.target), 'utf8')
    const intro = readFileSync(join(repo, prompt.intro), 'utf8').split('\n', 1)[0] ?? ''
    if (!text.startsWith(intro)) {
      console.error(`${prompt.target}: does not open with ${prompt.intro}`)
      count++
    }
    for (const heading of prompt.drop) {
      if (text.includes(`# ${heading}`)) {
        console.error(`${prompt.target}: still has the "${heading}" section`)
        count++
      }
    }
  }
  // Overlays: each of our files must be present, unchanged.
  for (const [target, source] of Object.entries(loadBrandFile().overlays ?? {})) {
    for (const rel of filesUnder(join(repo, source))) {
      const at = join(root, target, rel)
      if (!existsSync(at) || !readFileSync(at).equals(readFileSync(join(repo, source, rel)))) {
        console.error(`${target}/${rel}: overlay missing or changed`)
        count++
      }
    }
  }
  return count
}

const [target, ...flags] = process.argv.slice(2)
const checkOnly = flags.includes('--check')
const withTests = flags.includes('--with-tests')
if (!target) {
  console.error('Usage: bun cw/brand/apply.ts <source root> [--check | --with-tests]')
  process.exit(2)
}
const root = resolve(target)
if (!checkOnly && realpathSync(root) === realpathSync(repo) && !process.env.CI) {
  console.error('Refusing to rewrite your working tree. Run it on a copy, or in CI.')
  process.exit(2)
}
if (!checkOnly) apply(root, loadBrand(), withTests)
const leaks = check(root)
if (leaks > 0) {
  console.error(`${leaks} place(s) still show the upstream brand.`)
  process.exit(1)
}
console.log('No upstream brand left in wording, web addresses, app identity, icons or logos.')
