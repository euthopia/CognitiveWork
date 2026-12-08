#!/usr/bin/env bash
# A CognitiveWork tree to test and develop in: upstream at this checkout's HEAD, with the brand,
# features and patches applied, tests included (ADR 0004, 0008). Your working tree is never
# rewritten; the applied tree is a git worktree of its own, refreshed on every run.
#
#   cw/dev/applied-tree.sh [path]        prints the path when done
#
# Features come from this checkout's cw/ as it is now, committed or not. The tree shares this
# checkout's installed dependencies, so run `bun install` (root and apps/backend) and
# `pnpm install` (apps/desktop) here first.
set -euo pipefail

repo=$(cd "$(dirname "$0")/../.." && pwd)
tree=${1:-${TMPDIR:-/tmp}/cognitivework-applied}
head=$(git -C "$repo" rev-parse HEAD)

if [ -e "$tree/.git" ]; then
  git -C "$tree" checkout -q -f --detach "$head"
  git -C "$tree" clean -fdq
else
  git -C "$repo" worktree add -q --detach "$tree" "$head"
fi

for dir in . apps/backend apps/desktop; do
  if [ -d "$repo/$dir/node_modules" ] && [ ! -e "$tree/$dir/node_modules" ]; then
    ln -s "$repo/$dir/node_modules" "$tree/$dir/node_modules"
  fi
done

bun "$repo/cw/brand/apply.ts" "$tree" --with-tests >&2
echo "$tree"
