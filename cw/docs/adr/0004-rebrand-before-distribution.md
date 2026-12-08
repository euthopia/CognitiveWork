---
status: accepted
---

# Rebrand every user-facing surface before anything is distributed

The code is Apache-2.0, but "Nuphos" and its logo are trademarks of Zeabur Inc., and
upstream's TRADEMARK.md requires a renamed product for any build distributed as our own.
Before the first public build, installer, app store listing or hosted service, user-facing
names, icons, bundle and application IDs, update feeds, sign-in copy, email senders and
default endpoints become CognitiveWork's. This is done through build-time configuration and
assets in our own files, not by editing upstream source strings, so syncs stay clean. Source
code, LICENSE, NOTICE and attribution keep the upstream name, as the license requires.

## The brand

| Item                   | Value                                                                |
| ---------------------- | -------------------------------------------------------------------- |
| Product name           | CognitiveWork                                                        |
| Domain                 | cognitivexr.app (Cloudflare)                                         |
| Desktop app ID         | `app.cognitivexr.desktop`                                            |
| iOS bundle ID          | `app.cognitivexr.ios` (extensions: `app.cognitivexr.ios.<name>`)     |
| Android application ID | `app.cognitivexr.android`                                            |
| Deep-link scheme       | `cognitivework://`                                                   |
| Prod API               | `https://api.cognitivexr.app`                                        |
| SIT and UAT APIs       | `https://sit-api.cognitivexr.app`, `https://uat-api.cognitivexr.app` |

These live in [`cw/brand/brand.json`](../../brand/brand.json), the single source that builds and
deploys read.

## How: brand at build time

The upstream name appears about 9,500 times in 1,250 client files, mostly code identifiers.
Editing user-visible strings in place would conflict with every upstream sync. Release builds
instead apply the brand to a throwaway copy of the source:

- **Configuration:** app IDs, product name, protocol, update feed and default endpoint.
- **Assets:** icons and logos.
- **User-visible strings:** an allowlist of files and patterns (locale catalogs, window
  titles, sign-in copy). Code identifiers are never touched.

A check fails the build if the packaged app still shows "Nuphos" outside attribution.

### Implemented: `cw/brand/apply.ts`

`bun cw/brand/apply.ts <source root>` rewrites a CI checkout or a throwaway copy, never your
working tree. It does four things, then ends with a leak check:

- **Wording, in every app:** "Nuphos" becomes CognitiveWork across the desktop, backend
  (including emails, built-in Skills and `nuphos-admin`), iOS and Android sources and catalogs.
  In the desktop's translation catalogs, keys and values change together and keys are
  re-sorted, so every translation still matches.
- **Addresses:** `nuphos.ai` points at `cognitivexr.app`, with the API at `api.cognitivexr.app`.
- **Desktop identity:** the window title and the app's identity in its package config.
- **Images:** the five upstream icon and logo files are replaced from `cw/brand/assets/`.

On a full checkout that is 7,329 places before and 0 after.

What stays: names other code matches exactly. That means code identifiers (`NuphosApi`),
settings (`NUPHOS_*`), headers (`X-Nuphos-…`), dotted names (`Theme.Nuphos`) and `nuphos://`
links. The backend and the upstream runtime still send `nuphos://`, so the desktop app
registers both `cognitivework://` and `nuphos://`. `LICENSE` and `NOTICE` keep the attribution
Apache-2.0 requires.

Where it runs:

- **CW CI, "Desktop and backend with the CognitiveWork brand":** applies it, then typechecks
  both apps, runs the translation tests and builds the desktop.
- **CW Release:** applies it before building the backend image.

- **CW CI, "Backend" and "Desktop":** apply it with `--with-tests`, which rebrands upstream's
  tests too, then run every unit test on the CognitiveWork build. We test what we ship, not
  upstream's build. The few upstream tests of behaviour we change on purpose are listed, each
  with its reason, in `cw/brand/expected-test-differences.json`.

**No usage data goes to upstream.** The desktop and iOS apps ship with upstream's PostHog
project key and send usage analytics to it from production builds. The `copy` overrides remove
the key, so the desktop sends nothing unless our own `POSTHOG_KEY` / `VITE_POSTHOG_KEY` is
set, and they turn iOS analytics off. The leak check fails any build where the key survives.
Crash reports already go to the team's own backend.

The features that only exist on Nuphos Cloud, such as renting computers and Google sign-in
through the web page, follow the backend's configuration. A self-managed backend without
them shows neither.

Still to do:

- **Mobile builds:** the iOS and Android sources are rebranded too, but there is no mobile
  build pipeline yet to set their bundle IDs and icons and to prove they compile.
- **Done: the slogan.** Upstream's positioning ("The open source Grok Bot alternative" and the
  matching sentences in the agent's system prompt, the Slack home tab and the Lark setup) is
  replaced by the `copy` overrides in `brand.json`. The slogan is **"From thought to done"**,
  translated for all eight desktop locales. CognitiveWork is not open source, so nothing in the
  product says it is.

## Consequences

- Bundle IDs and update feeds cannot change after people install them; the values above are
  final.
- Default endpoints must point at our backend, never at Nuphos Cloud, so users and data never
  reach a service that is not ours by accident.
- Wherever we describe origin, say "based on Nuphos". Never imply endorsement.
