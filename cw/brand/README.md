# CognitiveWork brand

The name, domain, IDs and colours live in [`brand.json`](brand.json). The rules for applying the
brand to the product are in [ADR 0004](../docs/adr/0004-rebrand-before-distribution.md).

## The mark: "Done"

A **C**, for Cognitive, whose stroke finishes as a **check mark** (the slogan says the same: _From thought to done_): thinking that ends in work that's
done and approved. That's the promise of the product. Bots finish real work, and they ask before
they act.

- **Construction** (`assets/svg/symbol.svg`, 256 grid, solid shapes only): a C on a centre-line
  radius of 80, open from 60° above the horizontal, the long way round to the bottom. From there
  the check's long arm rises at about 52°. The stroke is 32 units, with round caps and joint.
- **Small-size cut** (`assets/svg/symbol-small.svg`): a 42-unit stroke. Use it from 16 to 32 px:
  favicons, the macOS 16/32 icons and the menu bar.
- **Wordmark**: custom geometric lowercase **cognitivework**, drawn in the mark's rounded stroke
  (no font licence involved). "work" is set in Signal Green, because work is what gets done.

## Colours

| Name         | HEX       | Use                                                                |
| ------------ | --------- | ------------------------------------------------------------------ |
| Signal Green | `#0B7A5A` | The mark, "work", app-icon tiles, primary actions (5.3:1 on white) |
| Ink          | `#0E1A16` | The wordmark's "cognitive", body text (17.8:1 on white)            |
| Paper        | `#F5F6F2` | Light backgrounds (Signal Green on Paper: 4.9:1)                   |
| Mint         | `#5FD3A6` | The mark and "work" on dark backgrounds (9.6:1 on Ink)             |

On a single-colour job, use the mark in Signal Green, Ink, black or white. Never use a gradient.

## Files

| File                                            | Use                                                                                             |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `assets/svg/lockup-horizontal.svg`              | Default logo: website header, documents, sign-in screen                                         |
| `assets/svg/lockup-horizontal-on-dark.svg`      | The same on dark backgrounds (white and Mint)                                                   |
| `assets/svg/lockup-horizontal-black.svg`        | One-colour print, embossing                                                                     |
| `assets/svg/lockup-stacked.svg`                 | Square spaces: splash screens, social avatars, stickers                                         |
| `assets/svg/symbol*.svg`                        | The mark alone: icons, favicons, small spaces                                                   |
| `assets/svg/app-icon.svg`, `app-icon-small.svg` | App icon (macOS-style tile), and its 16–32 px cut                                               |
| `assets/desktop/`                               | The desktop app's icon (`.png`, `.icns`), favicon and sign-in lockups, swapped in at build time |
| `assets/web/`                                   | Website favicon set, app icons, web manifest and the `<head>` snippet                           |

## Using it

- **Clear space:** keep a margin of at least one stroke width of the mark (1/8 of its height) on
  every side.
- **Minimum size:** the mark at 16 px uses the small-size cut. The horizontal lockup needs at
  least 96 px of width on screen, or 25 mm in print.
- **Don't:**
  - rotate, mirror, stretch or outline the mark
  - recolour it outside the palette
  - add effects (shadows, glows, gradients)
  - set the wordmark in another typeface
  - put the green mark on a busy photo; use white on a dark overlay instead
- **Slogan:** **From thought to done.** It's the mark's own story: the team thinks it, the Bots
  get it done, and people approve it. The descriptor, where a sentence needs one, is "AI coworkers
  for the whole team". Translations are in `brand.json` under `copy`.
- **Wording:** the product is **CognitiveWork**: one word, capital C and W. The domain is
  `cognitivexr.app`. When describing where it comes from, say "based on Nuphos". Never imply
  endorsement by Zeabur.

## How the product gets it

`bun cw/brand/apply.ts <source root>` runs in CI and in the release workflow, never on your
working tree. It does the following, then fails the build if any upstream brand is left:

- replaces upstream positioning with the `copy` overrides in `brand.json`, such as the
  tagline and its translations
- renames "Nuphos" as wording to CognitiveWork across the desktop, backend, iOS and Android
  sources and catalogs
- points the `nuphos.ai` domain at `cognitivexr.app` wherever it appears: URLs, bare hosts,
  email addresses, any case, and regex-escaped (`nuphos\.ai`). `api.` goes to our API host.
- sets the desktop app's identity and swaps in the icons and logos

### Testing the CognitiveWork build

Every unit test in CI runs on the branded build, not on upstream's. `--with-tests` rebrands the
tests and e2e scenarios too, so they expect CognitiveWork wording and addresses:

```bash
bun cw/brand/apply.ts <copy of the repo> --with-tests
```

A few upstream tests check behaviour we change on purpose. Each is listed with its reason in
[`expected-test-differences.json`](expected-test-differences.json): `skip` marks a test skipped
by its exact name (the build fails if upstream renames it), and `keep` leaves a test file from a
given line on as upstream wrote it, such as fixtures that copy upstream's runtime image byte for byte. Add one
only for a deliberate product difference, never to hide a regression.

It leaves alone code identifiers, settings, headers and `nuphos://` links (names other code
matches), and `LICENSE` and `NOTICE`, whose attribution Apache-2.0 requires.

The marks were drawn for CognitiveWork. Before relying on them commercially, have a trademark
search done for the name and the mark.
