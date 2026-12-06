#!/usr/bin/env bash
# Merge nuphos/nuphos's main into CognitiveWork by hand, for when the weekly CW Upstream
# sync pull request conflicts (or the CW_SYNC_TOKEN secret is not set up).
#
#   cw/scripts/sync-upstream.sh            merge, then push and open the pull request
#   cw/scripts/sync-upstream.sh --continue after resolving conflicts and committing
#
# It merges on the `upstream-sync` branch, cut from main, so main only changes through the
# pull request. Merge that pull request with "Create a merge commit", never squash.
set -euo pipefail

UPSTREAM_URL=https://github.com/nuphos/nuphos.git
BRANCH=upstream-sync

cd "$(git rev-parse --show-toplevel)"

publish() {
  git push --force-with-lease origin "$BRANCH"
  short=$(git rev-parse --short upstream/main)
  title="feat(upstream): sync nuphos/nuphos to $short"
  body="Merges nuphos/nuphos up to $short, with conflicts resolved by hand.

**Merge with \"Create a merge commit\". Do not squash.**"
  state=$(gh pr view "$BRANCH" --json state --jq .state 2>/dev/null || true)
  if [ "$state" = OPEN ]; then
    gh pr edit "$BRANCH" --title "$title" --body "$body"
  else
    gh pr create --base main --head "$BRANCH" --title "$title" --body "$body"
  fi
}

if [ "${1:-}" = --continue ]; then
  [ "$(git branch --show-current)" = "$BRANCH" ] || { echo "Switch to $BRANCH first."; exit 1; }
  if git rev-parse -q --verify MERGE_HEAD >/dev/null; then
    echo "The merge is still in progress: resolve the conflicts, git add them, then git commit."
    exit 1
  fi
  publish
  exit 0
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "Commit or stash your changes first."
  exit 1
fi

git remote get-url upstream >/dev/null 2>&1 || {
  git remote add upstream "$UPSTREAM_URL"
  git remote set-url --push upstream DISABLED-read-only-upstream
  git config remote.upstream.tagOpt --no-tags
}
git fetch origin main
git fetch --no-tags upstream main

if git merge-base --is-ancestor upstream/main origin/main; then
  echo "main already has everything from upstream."
  exit 0
fi

git switch -C "$BRANCH" origin/main
if git merge --no-ff --no-edit -m "Merge nuphos/nuphos main ($(git rev-parse --short upstream/main))" upstream/main; then
  publish
else
  echo
  echo "Conflicts. Resolve them, git add the files, git commit, then run:"
  echo "  cw/scripts/sync-upstream.sh --continue"
  exit 1
fi
