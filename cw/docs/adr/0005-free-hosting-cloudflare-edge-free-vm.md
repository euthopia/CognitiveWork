---
status: accepted
---

# Free hosting: Cloudflare at the edge, one Always Free VM per stage group behind it

Hosting has to cost nothing until the product earns money. The backend cannot move to
Cloudflare Workers without a rewrite: it is a long-running Bun server holding MongoDB change
streams and agent streams, and it starts Docker agent runtimes. That rewrite would break
[ADR 0001](0001-thin-fork-over-upstream-engine.md). So Cloudflare does everything it is good at
for free, and the stack itself runs unchanged under Docker Compose on Oracle Cloud's Always
Free Ampere VMs: 4 ARM cores and 24 GB in total, split into one VM for Prod and one for SIT
plus UAT.

| Concern                                    | Free choice                                                                                                                                                                        |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DNS, TLS, DDoS protection, WAF             | Cloudflare (cognitivexr.app)                                                                                                                                                       |
| Reaching the VMs                           | Cloudflare Tunnel: outbound only, no open ports, no public IP needed                                                                                                               |
| Who may open SIT, UAT and runtime consoles | Cloudflare Access (Zero Trust, free up to 50 users)                                                                                                                                |
| File transfers, Skills and Journal storage | Bundled RustFS on the VM, self-managed ([ADR 0006](0006-self-managed-first-managed-past-volume-triggers.md)); the Journal stays there because R2 does not implement S3 Object Lock |
| Off-site backups                           | Cloudflare R2 (10 GB free, no egress fees)                                                                                                                                         |
| Website                                    | Cloudflare Pages                                                                                                                                                                   |
| Backend and runtime                        | Docker Compose on the VM, images from GHCR (free for public repositories)                                                                                                          |
| Sign-in email codes                        | Resend free tier                                                                                                                                                                   |
| Deploys                                    | GitHub Actions → SSH through Cloudflare Tunnel with an Access service token                                                                                                        |

Hostnames stay one level below the apex (`api.`, `sit-api.`, `uat-api.`), because Cloudflare's
free certificate covers `*.cognitivexr.app` but not `*.sit.cognitivexr.app`.

## Considered options

- **Rewrite for Workers, D1 and Durable Objects.** Cheapest at scale, but months of work, and
  it forks the engine.
- **Cloudflare Containers.** Fits the runtime well, but needs the paid Workers plan. It is the
  first upgrade once revenue starts.
- **Always Free VM behind Cloudflare (chosen).** Costs nothing and runs the stack unchanged.
  The limit is one VM per stage group, with no automatic failover.

## Consequences

- No high availability: a VM restart is downtime. Acceptable for SIT, UAT and the
  design-partner phase. The exit criteria for Phase 2 include moving Prod to paid,
  redundant hosting (Hetzner or managed Kubernetes), with the same images and compose file.
- Oracle may reclaim Always Free instances it sees as idle, and ARM capacity varies by region.
  Nightly backups of MongoDB and RustFS go to R2, and a restore is rehearsed monthly, so
  losing a VM costs at most a day of data.
- Everything stays portable: the same images, compose file and Tunnel run on any Linux host.
