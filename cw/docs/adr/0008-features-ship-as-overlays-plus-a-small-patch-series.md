---
status: accepted
---

# Product features ship as overlays plus a small, checked patch series

ADR 0001 keeps our code out of upstream files. That works for the brand, Skills, prompts and
Packs. It does not work for a feature people see in the app, such as Sheets: the app needs a
page, a sidebar entry and IPC, and the backend needs to mount its routes. Each of those is
registered in an upstream file.

So a feature is built in two parts, both applied at build time by `cw/brand/apply.ts`:

- **Overlays:** all of the feature's code lives in `cw/features/<name>/` and is copied into the
  tree as new files. As with any overlay, replacing an upstream file is refused.
- **Patches:** `cw/patches/*.patch`, plain unified diffs, applied after the overlays. A patch
  only registers something, such as an import and one line in a list. It holds no feature
  logic.

Patches are checked on every build, so an upstream change that breaks one fails CI on the weekly
sync pull request. It is never discovered in a release.

## Considered options

- **Edit upstream files on our main branch.** Simplest today. But every weekly sync merges by
  hand in files upstream changes often, and nothing marks which lines are ours.
- **A separate web app opened in the desktop's browser tab.** Touches no upstream file. But it
  needs its own sign-in, can't appear in the sidebar, and Bots and people would see different
  products.
- **Overlays plus a small patch series (chosen).** All of our code is still in `cw/`. The part
  that touches upstream is a few registration lines per feature, visible in one folder, and
  checked on every build.

## Consequences

- A patch stays small: registration only. If a patch grows past about 20 changed lines, the
  logic belongs in an overlay file that the patch imports.
- Each patch names its feature in its file name (`sheets-…`), so a feature can be removed by
  deleting its folder and its patches.
- Tests and development run on an applied tree, as they already do for the brand.
