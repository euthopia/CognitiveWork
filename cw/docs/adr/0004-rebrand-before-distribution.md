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

## Consequences

- Bundle IDs and update feeds cannot change after people install them, so pick them once:
  for example `ai.cognitivework.desktop` and `ai.cognitivework.ios`.
- Default endpoints must point at our backend, never at Nuphos Cloud, so users and data never
  reach a service that is not ours by accident.
- Wherever we describe origin, say "based on Nuphos". Never imply endorsement.
