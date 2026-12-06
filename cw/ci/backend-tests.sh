#!/usr/bin/env bash
# Backend unit and MongoDB tests, split the way upstream's ci.yml splits them: suites that
# mock a module other suites import share Bun's module registry badly, so each of those runs
# in a process of its own. Keep CONTENDED in step with upstream's "List the unit test suites".
set -euo pipefail
cd "$(dirname "$0")/../../apps/backend"

CONTENDED='@/routes/agent|@/lib/identity|@/lib/agent/db|@/models|@/lib/slack/api|@/lib/slack/agent-bot|@/middleware/auth'
isolated=$(grep -rlE "mock\.module\('($CONTENDED)'|import\('@/index-app'\)" src --include='*.test.ts' --exclude='*.mongo.test.ts' | sort || true)
shared=$(find src -name '*.test.ts' ! -name '*.mongo.test.ts' | sort | comm -23 - <(echo "$isolated"))

echo "::group::Shared unit suites"
# shellcheck disable=SC2086 # one word per suite path
bun test $shared
echo "::endgroup::"

for suite in $isolated; do
  echo "::group::$suite"
  bun test "$suite"
  echo "::endgroup::"
done

echo "::group::Tests against a real MongoDB"
out=$(mktemp)
# shellcheck disable=SC2046 # one word per suite path
bun test $(find src -name '*.mongo.test.ts' | sort) 2>&1 | tee "$out"
if grep -q '^(skip)' "$out"; then
  echo "::error::A *.mongo.test.ts test skipped against the real MongoDB"
  exit 1
fi
echo "::endgroup::"
