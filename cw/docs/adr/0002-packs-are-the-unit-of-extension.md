---
status: accepted
---

# Packs are the unit of extension, installed through the public API

To serve work beyond engineering without growing the core, each kind of work ships as a
**Pack**: a versioned bundle of Bot templates, Skills, Board templates, Trigger recipes,
required Connectors and evaluations. A vertical is content, not code. The Pack installer is a
CognitiveWork module that talks to the backend only through its public routes (the existing
`/bot-imports/preview` and `/bot-imports/:batchId/apply` Bot bundle routes, Skills, Triggers
and Boards), so it adds no upstream diff and works against any compatible backend.

## Considered options

- **Hard-code each vertical into the app** (new views per use case). Every vertical becomes
  core code, and every one deepens the fork.
- **One generic agent and no packaging.** A blank box loses non-technical users: they need a
  working Bot for a job they recognize, set up in minutes.
- **Packs over the public API (chosen).** One deep module, the installer, with a small
  interface: a manifest plus install, upgrade and uninstall. It serves any number of Packs.

## Consequences

- The Pack manifest is a public contract with its own SemVer. Breaking it needs a migration
  for existing Pack Installs.
- A Pack must declare the Connectors and permissions it uses. Installing it shows them, and
  the Pack never gets more than it declared.
- Every Pack ships evaluations that run against the scripted test agent in CI, so a Pack
  upgrade is verified like code.
- Proven December 2026 (roadmap spike S4): `cw/packs/workspace-core` installs through the public
  Bot-import routes on a self-managed stack. Upstream's parser reads our bundles in CI.
