---
status: accepted
---

# Keep a thin fork: upstream is the engine, CognitiveWork differentiates at its seams

nuphos/nuphos is about 800k lines across six apps and merges dozens of pull requests a week; a
small team cannot keep pace with a deep fork of it. CognitiveWork therefore changes upstream
code only through changes it would also offer upstream (bug fixes, new extension seams), and
builds everything that makes it different in its own modules that reach the engine through
public seams: the backend HTTP and MCP interfaces, Bot bundles, Skills, Triggers, Boards and
the renderer's `window.api`. Our own code lives in `cw/` and in new apps beside upstream's.

## Considered options

- **Deep fork and re-architect.** Most freedom, but every weekly sync becomes a merge project
  and upstream's security and runtime fixes stop arriving within months.
- **Build from scratch.** Years to reach upstream's runtime, multiplayer and connector depth.
- **Thin fork (chosen).** Upstream's velocity becomes ours. The constraint is that some ideas
  wait for a seam, either one we propose upstream or one we build beside the engine.

## Consequences

- A change to an upstream file needs a reason in its pull request description: an upstream PR
  link, or why it cannot be one. Keep such diffs small and isolated.
- Upstream sync conflicts are a health metric: if a sync takes more than an hour to resolve,
  something has crept into upstream files and should move behind a seam.
