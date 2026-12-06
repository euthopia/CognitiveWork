# cw/

CognitiveWork's own delivery tooling, kept apart from upstream (nuphos/nuphos) files so
upstream syncs merge cleanly.

| Path                                                   | What                                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| [`CONTEXT.md`](CONTEXT.md)                             | Glossary: the words we use for the product, in docs and code                        |
| [`docs/product/strategy.md`](docs/product/strategy.md) | Strategy, target architecture and phased roadmap                                    |
| [`docs/adr/`](docs/adr)                                | Architecture decision records                                                       |
| [`docs/releasing.md`](docs/releasing.md)               | Branches, CI, versions, releases, SIT/UAT/Prod, rollback, upstream sync             |
| `release/`                                             | Version, changelog, promotion-policy and PR-title tooling (`bun cw/release/cli.ts`) |
| `deploy/deploy.sh`                                     | Applies a release to an environment (dry run until hosting is chosen)               |
| `scripts/sync-upstream.sh`                             | Merge upstream by hand when the weekly sync conflicts                               |
| `ci/backend-tests.sh`                                  | Backend test runner used by CW CI                                                   |
