---
status: accepted
---

# Self-managed first; a managed service replaces a component only past its volume trigger

CognitiveWork runs every data service itself: MongoDB, Redis with Sentinel, and RustFS for
files, Skills and the Journal, all in the one compose file of each environment. Cloudflare
stays at the edge (DNS, TLS, Tunnel, Access, all free), and off-site backups go to any
S3-compatible bucket, because a backup on the same host is not a backup. We pay nothing,
learn the stack's real behaviour and costs, and keep a single deployment shape that becomes
the **self-managed edition** customers run. A component moves to a managed service only when
its trigger below fires, and the move is a change of variables in `.env`, never a new code
path.

| Component          | Self-managed now                      | Managed later                                              | Trigger (sustained 2 weeks, or one incident)                       |
| ------------------ | ------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| Database           | MongoDB replica set (1 node)          | MongoDB Atlas                                              | > 20 GB data, > 70% VM memory, or a need for point-in-time restore |
| Queues and pub/sub | Redis + 1 Sentinel                    | Managed Redis with Sentinel                                | More than one backend replica, or Redis > 1 GB                     |
| Files and Skills   | RustFS volume                         | Cloudflare R2 (or S3) via `FILES_S3_*` / `SKILLS_S3_*`     | > 50 GB stored, or the disk past 70%                               |
| Journal            | RustFS volume                         | Stays self-managed until a store implements S3 Object Lock | Compliance customer needs WORM storage                             |
| Compute            | One VM per host group                 | Paid VMs, then Kubernetes (upstream Helm chart)            | Prod uptime needs exceed one VM, or > 70% CPU                      |
| Runtimes           | One runtime container per environment | Managed Computers per Team (Phase 2)                       | More than 5 active Teams sharing a runtime                         |

## Considered options

- **Managed services from day one** (Atlas, managed Redis, R2 for everything). Less to operate,
  but there are costs or free-tier ceilings before any revenue, and we would never learn the
  stack customers will self-host.
- **Everything self-managed forever.** Cheapest, but the operations load grows with every Team
  and becomes the bottleneck.
- **Self-managed first, with explicit triggers (chosen).** Free now, honest numbers later, and
  one stack that serves both editions.

## Consequences

- Two editions share one artifact set: **Self-managed** (customers run the compose stack or the
  Helm chart; community and supported tiers) and **Managed SaaS** (we run it, with managed
  components as their triggers fire). Neither edition gets a fork of the code.
- `cw/deploy/local.sh` runs the same stack on one computer, so every change can be tried
  self-managed before it ships.
- Operating our own data services means owning backups and restores: nightly off-site backups
  and a monthly restore drill on SIT are part of the definition of done for each environment.
