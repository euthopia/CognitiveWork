---
status: proposed
---

# The web client is a second adapter for the renderer's window.api, not a rewrite

The desktop renderer reaches everything through one seam, `window.api` (about 900 call sites).
Behind it, Electron's main process proxies roughly 500 channels, most of them plain backend
calls (`atlas:*`, most of `agent:*`), and serves a few desktop-only features (local runtime,
SSH, tunnels, device vault, updater, dialogs). A browser build of the same renderer gets a
second adapter: backend channels become direct authenticated HTTP calls, and desktop-only
channels report "unavailable" so their views hide. This gives people who will not install a
desktop app the same workspace, from the same code, instead of a second front end that would
always lag behind.

## Consequences

- One adapter per platform behind the same seam. Shared contract tests run each `window.api`
  channel against both adapters, so drift is caught in CI.
- The backend must accept browser sessions for those routes (CORS origin allowlist,
  cookie-based auth with CSRF protection). That is an upstream-friendly change, proposed
  upstream first.
- Status is **proposed** until the spike in the roadmap (twenty high-traffic channels working
  end to end in a browser) succeeds.
