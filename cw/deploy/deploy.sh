#!/usr/bin/env bash
# Applies one release to one environment. Called by .github/workflows/cw-deploy.yml after the
# promotion policy passed (and, for UAT and Prod, after approval), as:
#
#   cw/deploy/deploy.sh <sit|uat|prod> <cw-vX.Y.Z> <path to the release checkout>
#
# CW_DEPLOY_TARGET (repository variable) picks how:
#   unset        dry run: record the deploy, apply nothing
#   compose-ssh  the free stack of ADR 0005: a Linux host reached by SSH through Cloudflare
#                Tunnel, running cw/deploy/compose/docker-compose.yml as project cw-<env>
#
# compose-ssh reads, for the environment being deployed (set by the workflow):
#   DEPLOY_SSH_HOST            e.g. ssh-nonprod.cognitivexr.app (a Cloudflare Access SSH app)
#   DEPLOY_SSH_USER            the deploy user on the host, e.g. deploy
#   DEPLOY_SSH_KEY             that user's private key
#   DEPLOY_SSH_KNOWN_HOSTS     the host's public key line(s), so the host is verified
#   CF_ACCESS_CLIENT_ID/SECRET a Cloudflare Access service token allowed on that SSH app
#   DEPLOY_API_URL             the environment's public API, checked after the deploy
#
# The same image runs in every environment; only the host's .env differs. A rollback calls
# this with an older tag, which simply runs that older image again.
set -euo pipefail

environment=${1:?environment}
version=${2:?version}
release_dir=${3:?release checkout}
here=$(cd "$(dirname "$0")" && pwd)

compose_ssh() {
  : "${DEPLOY_SSH_HOST:?} ${DEPLOY_SSH_USER:?} ${DEPLOY_SSH_KEY:?} ${DEPLOY_SSH_KNOWN_HOSTS:?}"
  : "${CF_ACCESS_CLIENT_ID:?} ${CF_ACCESS_CLIENT_SECRET:?} ${DEPLOY_API_URL:?}"
  command -v cloudflared >/dev/null || { echo "::error::cloudflared is not installed"; exit 1; }

  local dir key known remote
  dir=$(mktemp -d)
  trap 'rm -rf "$dir"' RETURN
  key="$dir/key"
  known="$dir/known_hosts"
  printf '%s\n' "$DEPLOY_SSH_KEY" > "$key"
  chmod 600 "$key"
  printf '%s\n' "$DEPLOY_SSH_KNOWN_HOSTS" > "$known"
  remote="/opt/cognitivework/$environment"

  local -a ssh_opts=(
    -i "$key"
    -o "UserKnownHostsFile=$known"
    -o StrictHostKeyChecking=yes
    -o BatchMode=yes
    -o "ProxyCommand=cloudflared access ssh --hostname %h"
  )
  # cloudflared reads the Access service token from these, so it never appears in a process
  # list or a log line.
  export TUNNEL_SERVICE_TOKEN_ID="$CF_ACCESS_CLIENT_ID"
  export TUNNEL_SERVICE_TOKEN_SECRET="$CF_ACCESS_CLIENT_SECRET"
  local target="$DEPLOY_SSH_USER@$DEPLOY_SSH_HOST"

  echo "Copying the compose file and backup script from main to $target:$remote"
  scp "${ssh_opts[@]}" "$here/compose/docker-compose.yml" "$here/backup.sh" "$target:$remote/"

  echo "Starting $version as project cw-$environment"
  # shellcheck disable=SC2029 # $remote and $version are meant to expand here
  ssh "${ssh_opts[@]}" "$target" "set -e
    cd '$remote'
    test -f .env || { echo 'No .env in $remote: run the setup wizard first' >&2; exit 1; }
    grep -q '^CW_ENVIRONMENT=$environment\$' .env || { echo '.env is not for $environment' >&2; exit 1; }
    export CW_VERSION='$version'
    docker compose --env-file .env pull --quiet
    docker compose --env-file .env up -d --wait --wait-timeout 300 --remove-orphans
    echo '$version' > deployed-version"

  echo "Checking $DEPLOY_API_URL/health/ready"
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 10 "$DEPLOY_API_URL/health/ready" >/dev/null; then
      echo "$version is live in $environment."
      return 0
    fi
    sleep 5
  done
  echo "::error::$DEPLOY_API_URL/health/ready did not answer within 150 s after the deploy."
  return 1
}

case "${CW_DEPLOY_TARGET:-}" in
  '')
    echo "Dry run: would deploy $version ($(git -C "$release_dir" rev-parse --short HEAD)) to $environment."
    echo "No hosting is configured: set the repository variable CW_DEPLOY_TARGET (see cw/docs/hosting.md)."
    ;;
  compose-ssh)
    compose_ssh
    ;;
  *)
    echo "::error::Unknown CW_DEPLOY_TARGET '$CW_DEPLOY_TARGET'. Add it to cw/deploy/deploy.sh."
    exit 1
    ;;
esac
