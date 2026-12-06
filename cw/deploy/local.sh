#!/usr/bin/env bash
# Try the whole self-managed CognitiveWork stack on this computer before any server exists:
# the same compose file as SIT/UAT/Prod (backend, runtime, MongoDB, Redis + Sentinel, RustFS),
# with cw/deploy/compose/compose.local.yml on top (localhost ports, no tunnel).
#
#   cw/deploy/local.sh up [--version cw-vX.Y.Z]   start; builds the backend from this checkout,
#                                                 or pulls a released image with --version
#   cw/deploy/local.sh bootstrap you@example.com  create the first user and team, print a code
#   cw/deploy/local.sh status | logs [service]
#   cw/deploy/local.sh down                       stop, keep data
#   cw/deploy/local.sh reset                      stop and delete this stack's data
#
# Needs Docker with Compose and buildx. Secrets are generated once into
# cw/deploy/.local/local.env (git-ignored).
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
env_file="$here/.local/local.env"
api_port=${CW_LOCAL_API_PORT:-3100}
storage_port=${CW_LOCAL_STORAGE_PORT:-9100}
runtime_port=${CW_LOCAL_RUNTIME_PORT:-18190}

ensure_env() {
  [[ -f "$env_file" ]] && return
  mkdir -p "$(dirname "$env_file")"
  chmod 700 "$(dirname "$env_file")"
  hex() { openssl rand -hex "$1"; }
  cat > "$env_file" <<EOF
CW_ENVIRONMENT=local
CW_NODE_ENV=development
CW_LOCAL_STACK=true
CW_API_URL=http://localhost:$api_port
CW_JWT_SECRET=$(hex 32)
CW_RUNTIME_TOKEN_ENCRYPTION_KEY=$(openssl rand -base64 32)
CW_RUNTIME_AUTH_KEY=$(hex 24)
CW_REDIS_PASSWORD=$(hex 32)
CW_STORAGE_ACCESS_KEY=local$(hex 6)
CW_STORAGE_SECRET_KEY=$(hex 24)
FILES_S3_PUBLIC_ENDPOINT=http://localhost:$storage_port
CLOUDFLARE_TUNNEL_TOKEN=unused-locally
EOF
  chmod 600 "$env_file"
  echo "Generated secrets in ${env_file#"$root"/}"
}

compose() {
  docker compose --env-file "$env_file" \
    -f "$here/compose/docker-compose.yml" -f "$here/compose/compose.local.yml" "$@"
}

image_env() {
  if [[ -f "$here/.local/local.version" ]]; then
    read -r CW_BACKEND_IMAGE CW_VERSION < "$here/.local/local.version"
  else
    CW_BACKEND_IMAGE=cw-backend-local CW_VERSION=checkout
  fi
  export CW_BACKEND_IMAGE CW_VERSION
}

cmd=${1:-help}
shift || true
case "$cmd" in
  up)
    ensure_env
    if [[ "${1:-}" == --version ]]; then
      echo "ghcr.io/euthopia/cognitivework-backend ${2:?--version needs a tag, e.g. cw-v1.0.0}" > "$here/.local/local.version"
    else
      rm -f "$here/.local/local.version"
      echo "Building the backend image from this checkout (a few minutes the first time)…"
      docker buildx build --load -q -f "$root/apps/backend/Dockerfile" -t cw-backend-local:checkout "$root" >/dev/null
    fi
    image_env
    compose up -d --wait --wait-timeout 300
    runtime_key=$(grep '^CW_RUNTIME_AUTH_KEY=' "$env_file" | cut -d= -f2)
    cat <<EOF

CognitiveWork is running locally ($CW_BACKEND_IMAGE:$CW_VERSION).

  API      http://localhost:$api_port   (Desktop sign-in screen → Change / Set API endpoint)
  Runtime  http://localhost:$runtime_port  console; pair it in Settings → Agents as
           ws://runtime:8080/acp with key $runtime_key
  Files    http://localhost:$storage_port

Next: cw/deploy/local.sh bootstrap you@example.com
EOF
    ;;
  bootstrap)
    image_env
    compose exec backend nuphos-admin bootstrap --email "${1:?bootstrap needs an email}" --team CognitiveWork
    ;;
  status)
    image_env
    compose ps --format 'table {{.Service}}\t{{.Status}}'
    ;;
  logs)
    image_env
    compose logs -f "$@"
    ;;
  down)
    image_env
    compose down
    ;;
  reset)
    image_env
    printf 'Delete all local CognitiveWork data (volumes of project cw-local)? [y/N] '
    read -r reply
    [[ "$reply" =~ ^[Yy] ]] || exit 1
    compose down --volumes
    ;;
  *)
    sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
    ;;
esac
