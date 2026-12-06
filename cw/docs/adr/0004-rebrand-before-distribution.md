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

## Consequences

- Bundle IDs and update feeds cannot change after people install them; the values above are
  final.
- Default endpoints must point at our backend, never at Nuphos Cloud, so users and data never
  reach a service that is not ours by accident.
- Wherever we describe origin, say "based on Nuphos". Never imply endorsement.
