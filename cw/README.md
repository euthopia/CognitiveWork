# cw/

CognitiveWork's own product and delivery files, kept apart from upstream (nuphos/nuphos) files
so upstream syncs merge cleanly.

| Path                                                   | What                                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| [`CONTEXT.md`](CONTEXT.md)                             | Glossary: the words we use for the product, in docs and code                        |
| [`docs/product/strategy.md`](docs/product/strategy.md) | Strategy, target architecture, editions and phased roadmap                          |
| [`docs/adr/`](docs/adr)                                | Architecture decision records                                                       |
| [`docs/releasing.md`](docs/releasing.md)               | Branches, CI, versions, releases, SIT/UAT/Prod, rollback, upstream sync             |
| [`docs/hosting.md`](docs/hosting.md)                   | Self-managed, free hosting: local trial, servers, operations, restore               |
| `brand/brand.json`, `brand/apply.ts`                   | The brand (name, domain, app IDs, endpoints) and the build-time rebrand (ADR 0004)  |
| `release/`                                             | Version, changelog, promotion-policy and PR-title tooling (`bun cw/release/cli.ts`) |
| `deploy/local.sh`                                      | Run the whole self-managed stack on one computer                                    |
| `deploy/setup-wizard.sh`                               | Guided setup of hosts, Cloudflare, backups and GitHub secrets                       |
| `deploy/compose/`                                      | The self-managed stack, one compose project per environment (+ `compose.local.yml`) |
| `deploy/deploy.sh`                                     | Applies a release to an environment (`compose-ssh`, or a dry run)                   |
| `deploy/backup.sh`, `deploy/host-bootstrap.sh`         | Nightly off-site backups; first-time host preparation                               |
| `scripts/sync-upstream.sh`                             | Merge upstream by hand when the weekly sync conflicts                               |
| `ci/backend-tests.sh`                                  | Backend test runner used by CW CI                                                   |
