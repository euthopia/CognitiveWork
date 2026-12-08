#!/usr/bin/env bash
# CognitiveWork Sheets for Bots: /teams/TEAM_ID/cw/sheets[RESOURCE], with the conversation's
# token, through the runtime's shared API helper.
set -euo pipefail

if [[ $# -lt 2 || $# -gt 4 ]]; then
  printf 'usage: sheets-api.sh TEAM_ID METHOD [RESOURCE_PATH] [JSON_OR_@FILE]\n' >&2
  exit 2
fi

team_id=$1
method=$2
resource=${3-}
body=${4-}
[[ -z "$resource" || "$resource" == /* ]] || resource="/$resource"
if [[ ! "$team_id" =~ ^[0-9a-f]{24}$ ]]; then
  printf 'TEAM_ID must be the 24-character team ID\n' >&2
  exit 2
fi

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
request="$script_dir/../../_runtime/scripts/nuphos-api.sh"
args=("$method" "/teams/$team_id/cw/sheets$resource")
[[ -z "$body" ]] || args+=("$body")
exec bash "$request" "${args[@]}"
