import { describe, expect, test } from 'bun:test'

import {
  brandLeaks,
  mergeTranslations,
  rebrandCatalog,
  rebrandDesktopPackage,
  rebrandSource,
  skipTests,
} from './rebrand.ts'

const brand = {
  name: 'CognitiveWork',
  domain: 'cognitivexr.app',
  api: 'https://api.cognitivexr.app',
  desktopId: 'app.cognitivexr.desktop',
  scheme: 'cognitivework',
  repository: 'euthopia/CognitiveWork',
  copy: [
    {
      from: 'The open source Grok Bot alternative',
      to: 'Open source AI coworkers for the whole team',
      translations: { es: 'Compañeros de trabajo con IA de código abierto para todo el equipo' },
    },
    {
      from: 'Nuphos is the open source Grok Bot alternative for your team, right here in Slack.',
      to: 'CognitiveWork brings open source AI coworkers to your whole team, right here in Slack.',
    },
  ],
}

describe('rebrandSource', () => {
  test('renames the product inside a translated string', () => {
    expect(rebrandSource("<Button>{t('Ask Nuphos')}</Button>", brand)).toBe(
      "<Button>{t('Ask CognitiveWork')}</Button>",
    )
  })

  test('renames the product wherever it is wording: messages, templates, emails', () => {
    expect(
      rebrandSource("throw new Error('Signed out of Nuphos; stopping the local runtimes.')", brand),
    ).toBe("throw new Error('Signed out of CognitiveWork; stopping the local runtimes.')")
    expect(rebrandSource("subject: `You're invited to ${teamName} on Nuphos`", brand)).toBe(
      "subject: `You're invited to ${teamName} on CognitiveWork`",
    )
    expect(rebrandSource('text: `Hi,\n\nNuphos keeps it going.`', brand)).toBe(
      'text: `Hi,\n\nCognitiveWork keeps it going.`',
    )
  })

  test('leaves identifiers, settings, headers and dotted names alone', () => {
    const code = [
      'const url = process.env.NUPHOS_API_URL',
      'class NuphosApi {}',
      "c.header('X-Nuphos-Social-Oidc-Name', name)",
      '<style name="Theme.Nuphos" />',
      "const ua = 'Nuphos-Desktop/1.0'",
      'nuphosClient.send()',
    ].join('\n')
    expect(rebrandSource(code, brand)).toBe(code)
  })

  test('renames a translated string split across lines', () => {
    expect(rebrandSource("t(\n  'Allow Nuphos to use the microphone',\n)", brand)).toBe(
      "t(\n  'Allow CognitiveWork to use the microphone',\n)",
    )
  })

  test('renames a string that is exactly the product name, such as an image alt', () => {
    expect(rebrandSource('<img src="/nuphos-lockup-light.png" alt="Nuphos" />', brand)).toBe(
      '<img src="/nuphos-lockup-light.png" alt="CognitiveWork" />',
    )
    expect(rebrandSource("app.setName('Nuphos')", brand)).toBe("app.setName('CognitiveWork')")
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
    // Each leak is reported as the line it sits on, and each nuphos.ai host as itself.
    expect(brandLeaks(code)).toEqual(["t('Ask Nuphos')", 'nuphos.ai'])
    expect(brandLeaks(rebrandSource(code, brand))).toEqual([])
  })
})

describe('copy overrides', () => {
  test('replace upstream positioning in code, before the name is renamed', () => {
    expect(rebrandSource("{t('The open source Grok Bot alternative')}", brand)).toBe(
      "{t('Open source AI coworkers for the whole team')}",
    )
    expect(
      rebrandSource(
        "text: 'Nuphos is the open source Grok Bot alternative for your team, right here in Slack. Ask it.'",
        brand,
      ),
    ).toBe(
      "text: 'CognitiveWork brings open source AI coworkers to your whole team, right here in Slack. Ask it.'",
    )
  })

  test('give the new key its translation in each catalog', () => {
    const es = {
      'The open source Grok Bot alternative': 'La alternativa de código abierto a Grok Bot',
      Close: 'Cerrar',
    }
    expect(rebrandCatalog(es, brand, 'es')).toEqual({
      Close: 'Cerrar',
      'Open source AI coworkers for the whole team':
        'Compañeros de trabajo con IA de código abierto para todo el equipo',
    })
  })

  test('refuse a catalog the new copy has no translation for', () => {
    const fr = { 'The open source Grok Bot alternative': 'L’alternative open source à Grok Bot' }
    expect(() => rebrandCatalog(fr, brand, 'fr')).toThrow('no fr translation')
  })
})

describe('addresses and wording in every form', () => {
  test('a nuphos.ai domain becomes ours, bare, uppercase or regex-escaped', () => {
    expect(
      rebrandSource("const hosts = ['nuphos.ai', 'www.nuphos.ai', 'app.nuphos.ai']", brand),
    ).toBe("const hosts = ['cognitivexr.app', 'www.cognitivexr.app', 'app.cognitivexr.app']")
    expect(rebrandSource("assert(isCloud('https://API.NUPHOS.AI/'))", brand)).toBe(
      "assert(isCloud('https://api.cognitivexr.app/'))",
    )
    expect(rebrandSource('/curl -fsSL https:\\/\\/nuphos\\.ai\\/install/', brand)).toBe(
      '/curl -fsSL https:\\/\\/cognitivexr\\.app\\/install/',
    )
    expect(rebrandSource('from: "noreply@nuphos.ai"', brand)).toBe(
      'from: "noreply@cognitivexr.app"',
    )
  })

  test('the name is renamed in a regex literal too', () => {
    expect(rebrandSource('assert.match(page, /Nuphos couldn.t save your sign-in/)', brand)).toBe(
      'assert.match(page, /CognitiveWork couldn.t save your sign-in/)',
    )
  })
})

test('catalog keys follow the code when an address is part of the text', () => {
  expect(
    rebrandCatalog({ 'Web sign-in (nuphos.ai)': 'Web サインイン（nuphos.ai）' }, brand, 'ja'),
  ).toEqual({
    'Web sign-in (cognitivexr.app)': 'Web サインイン（cognitivexr.app）',
  })
})

test('an escaped subdomain stays escaped once', () => {
  expect(rebrandSource('/https:\\/\\/www\\.nuphos\\.ai/', brand)).toBe(
    '/https:\\/\\/www\\.cognitivexr\\.app/',
  )
  expect(rebrandSource('/api\\.nuphos\\.ai/', brand)).toBe('/api\\.cognitivexr\\.app/')
})

test('a name after a slash in a path or role ARN stays, since it names something real', () => {
  expect(rebrandSource("roleArn: 'qcs::cam::uin/100001:roleName/Nuphos'", brand)).toBe(
    "roleArn: 'qcs::cam::uin/100001:roleName/Nuphos'",
  )
  expect(rebrandSource("'~/Library/Application Support/Nuphos/logs'", brand)).toBe(
    "'~/Library/Application Support/Nuphos/logs'",
  )
})

describe('skipTests', () => {
  test('marks every test of that name skipped, whatever the runner calls it', () => {
    const source = "test('a b', () => {})\n  it(\"a b\", async () => {})\ntest('other', () => {})"
    expect(skipTests(source, ['a b'])).toBe(
      "test.skip('a b', () => {})\n  it.skip(\"a b\", async () => {})\ntest('other', () => {})",
    )
  })

  test('fails when upstream renamed the test, so the list never goes stale', () => {
    expect(() => skipTests("test('renamed', () => {})", ['a b'])).toThrow('a b')
  })
})

describe('mergeTranslations', () => {
  const ours = { Sheets: { ja: 'シート', fr: 'Feuilles' } }

  test("adds our features' wording to a catalog, kept sorted", () => {
    expect(Object.keys(mergeTranslations({ Apple: 'A', Zebra: 'Z' }, ours, 'ja'))).toEqual([
      'Apple',
      'Sheets',
      'Zebra',
    ])
    expect(mergeTranslations({}, ours, 'fr')).toEqual({ Sheets: 'Feuilles' })
  })

  test('a missing translation, or a key upstream already has, fails the build', () => {
    expect(() => mergeTranslations({}, ours, 'ko')).toThrow('ko')
    expect(() => mergeTranslations({ Sheets: 'x' }, ours, 'ja')).toThrow('Sheets')
  })
})
