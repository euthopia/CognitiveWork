// Applies the CognitiveWork brand (cw/brand/brand.json) to the desktop app in a source tree,
// for release builds (ADR 0004). It rewrites files in place, so it runs on a throwaway copy
// or a CI checkout, never on your working tree:
//
//   bun cw/brand/apply.ts <source root>            rebrand, then check for leaks
//   bun cw/brand/apply.ts <source root> --check    only check
//
// It changes: translated strings in the renderer and the Electron main process, the
// translation catalogs (keys and values together), nuphos.ai addresses, the window title, and
// electron-builder's identity, deep-link schemes, update feed and macOS prompts. Code
// identifiers and nuphos:// deep links are left as they are.
import { readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import {
  brandLeaks,
  rebrandCatalog,
  rebrandDesktopPackage,
  rebrandSource,
  type Brand,
} from './rebrand.ts'

const here = import.meta.dirname
const repo = resolve(here, '../..')

type BrandFile = {
  name: string
  domain: string
  repository: string
  ids: { desktop: string; scheme: string }
  environments: { prod: { api: string } }
}

export function loadBrand(): Brand {
  const file = JSON.parse(readFileSync(join(here, 'brand.json'), 'utf8')) as BrandFile
  return {
    name: file.name,
    domain: file.domain,
    api: file.environments.prod.api,
    desktopId: file.ids.desktop,
    scheme: file.ids.scheme,
    repository: file.repository,
  }
}

/** Source files a user's eyes reach through: renderer and Electron main, never tests. */
function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path))
    else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) out.push(path)
  }
  return out
}

function edit(path: string, change: (text: string) => string): boolean {
  const before = readFileSync(path, 'utf8')
  const after = change(before)
  if (after !== before) writeFileSync(path, after)
  return after !== before
}

function apply(root: string, brand: Brand): void {
  const desktop = join(root, 'apps/desktop')
  let files = 0
  for (const path of [
    ...sourceFiles(join(desktop, 'src')),
    ...sourceFiles(join(desktop, 'electron')),
  ]) {
    if (edit(path, (text) => rebrandSource(text, brand))) files++
  }
  const locales = join(desktop, 'src/i18n/locales')
  for (const name of readdirSync(locales).filter((n) => n.endsWith('.json'))) {
    edit(join(locales, name), (text) => {
      const catalog = JSON.parse(text) as Record<string, string>
      return `${JSON.stringify(rebrandCatalog(catalog, brand), null, 2)}\n`
    })
  }
  edit(join(desktop, 'index.html'), (text) =>
    text.replace(/<title>[^<]*<\/title>/, `<title>${brand.name}</title>`),
  )
  edit(join(desktop, 'package.json'), (text) => {
    const pkg = JSON.parse(text) as { build: Record<string, unknown> }
    return `${JSON.stringify(rebrandDesktopPackage(pkg, brand), null, 2)}\n`
  })
  console.log(`Rebranded ${files} source files, the catalogs, index.html and package.json.`)
}

function check(root: string): number {
  const desktop = join(root, 'apps/desktop')
  let count = 0
  for (const path of [
    ...sourceFiles(join(desktop, 'src')),
    ...sourceFiles(join(desktop, 'electron')),
  ]) {
    const leaks = brandLeaks(readFileSync(path, 'utf8'))
    for (const leak of leaks) console.error(`${relative(root, path)}: ${leak}`)
    count += leaks.length
  }
  const pkg = JSON.parse(readFileSync(join(desktop, 'package.json'), 'utf8')) as {
    build: { productName?: string }
  }
  if (pkg.build.productName === 'Nuphos') {
    console.error('apps/desktop/package.json: productName is still Nuphos')
    count++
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
console.log('No upstream brand left in translated strings, web addresses or app identity.')
