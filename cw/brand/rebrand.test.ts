import { describe, expect, test } from 'bun:test'

import { brandLeaks, rebrandCatalog, rebrandDesktopPackage, rebrandSource } from './rebrand.ts'

const brand = {
  name: 'CognitiveWork',
  domain: 'cognitivexr.app',
  api: 'https://api.cognitivexr.app',
  desktopId: 'app.cognitivexr.desktop',
  scheme: 'cognitivework',
  repository: 'euthopia/CognitiveWork',
}

describe('rebrandSource', () => {
  test('renames the product inside a translated string', () => {
    expect(rebrandSource("<Button>{t('Ask Nuphos')}</Button>", brand)).toBe(
      "<Button>{t('Ask CognitiveWork')}</Button>",
    )
  })

  test('leaves identifiers, settings and untranslated literals alone', () => {
    const code = "const url = process.env.NUPHOS_API_URL\nlog('Nuphos main started', nuphosClient)"
    expect(rebrandSource(code, brand)).toBe(code)
  })

  test('renames a translated string split across lines', () => {
    expect(rebrandSource("t(\n  'Allow Nuphos to use the microphone',\n)", brand)).toBe(
      "t(\n  'Allow CognitiveWork to use the microphone',\n)",
    )
  })

  test('handles double quotes and escaped quotes', () => {
    expect(rebrandSource(`t("Nuphos can't reach it")`, brand)).toBe(
      `t("CognitiveWork can't reach it")`,
    )
    expect(rebrandSource("t('Nuphos\\'s computer')", brand)).toBe("t('CognitiveWork\\'s computer')")
  })

  test('points nuphos.ai addresses at our own, but keeps nuphos:// deep links', () => {
    const code = [
      "const DEFAULT_API_URL = 'https://api.nuphos.ai'",
      "const CHANGELOG = 'https://nuphos.ai/changelog/feed.json'",
      "open('nuphos://open?team=1')",
    ].join('\n')
    expect(rebrandSource(code, brand)).toBe(
      [
        "const DEFAULT_API_URL = 'https://api.cognitivexr.app'",
        "const CHANGELOG = 'https://cognitivexr.app/changelog/feed.json'",
        "open('nuphos://open?team=1')",
      ].join('\n'),
    )
  })
})

describe('rebrandCatalog', () => {
  test('renames the product in keys and values, so lookups from renamed code still match', () => {
    const catalog = { 'Ask Nuphos': 'Preguntar a Nuphos', Close: 'Cerrar' }
    expect(rebrandCatalog(catalog, brand)).toEqual({
      'Ask CognitiveWork': 'Preguntar a CognitiveWork',
      Close: 'Cerrar',
    })
  })

  test('keeps keys sorted, as scripts/sort-locales.mjs leaves them', () => {
    const catalog = { 'Ask Nuphos': 'x', Banana: 'y', Close: 'z' }
    expect(Object.keys(rebrandCatalog(catalog, brand))).toEqual([
      'Ask CognitiveWork',
      'Banana',
      'Close',
    ])
    // "Nuphos…" sorts after "Delete"; renamed to "CognitiveWork…" it must move before it.
    const movesAhead = { Delete: 'y', 'Nuphos is ready': 'x' }
    expect(Object.keys(rebrandCatalog(movesAhead, brand))).toEqual([
      'CognitiveWork is ready',
      'Delete',
    ])
  })
})

describe('rebrandDesktopPackage', () => {
  test('sets our app id, name, schemes, update feed and permission prompts', () => {
    const pkg = {
      name: 'k8s-gui',
      build: {
        appId: 'ai.nuphos.desktop',
        productName: 'Nuphos',
        protocols: [{ name: 'Nuphos', schemes: ['nuphos'] }],
        publish: { provider: 's3', bucket: 'nuphos-releases' },
        mac: { extendInfo: { NSMicrophoneUsageDescription: 'Nuphos uses the microphone.' } },
      },
    }
    expect(rebrandDesktopPackage(pkg, brand).build).toEqual({
      appId: 'app.cognitivexr.desktop',
      productName: 'CognitiveWork',
      // nuphos:// stays registered: the backend and the upstream runtime console still send it.
      protocols: [{ name: 'CognitiveWork', schemes: ['cognitivework', 'nuphos'] }],
      publish: { provider: 'github', owner: 'euthopia', repo: 'CognitiveWork' },
      mac: { extendInfo: { NSMicrophoneUsageDescription: 'CognitiveWork uses the microphone.' } },
    })
  })
})

describe('brandLeaks', () => {
  test('lists what users would still see of the upstream brand, and nothing after rebranding', () => {
    const code =
      "t('Ask Nuphos')\nconst docs = 'https://nuphos.ai/docs'\nconst env = 'NUPHOS_API_URL'"
    expect(brandLeaks(code)).toEqual(["t('Ask Nuphos'", 'https://nuphos.ai'])
    expect(brandLeaks(rebrandSource(code, brand))).toEqual([])
  })
})
