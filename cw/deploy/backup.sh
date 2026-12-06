#!/usr/bin/env bash
# Nightly backup of one environment to Cloudflare R2: a MongoDB archive and the Journal's
# RustFS volume. Runs on the host from /opt/cognitivework/<environment> (the setup wizard
# installs the cron entry; CW Deploy keeps this file up to date). Retention is an R2 lifecycle
# rule on the backup bucket, so this script only ever adds objects.
#
# Restore (see cw/docs/hosting.md):
#   aws s3 cp s3://<bucket>/<env>/mongo/<stamp>.archive.gz - --endpoint-url "$R2_ENDPOINT" |
#     docker compose --env-file .env exec -T mongo mongorestore --archive --gzip --drop
set -euo pipefail

cd "$(dirname "$0")"
# shellcheck disable=SC1091 # the host's .env, written by the setup wizard
set -a && . ./.env && set +a
: "${CW_ENVIRONMENT:?} ${R2_ENDPOINT:?} ${R2_ACCESS_KEY_ID:?} ${R2_SECRET_ACCESS_KEY:?} ${R2_BACKUP_BUCKET:?}"

CW_VERSION=$(cat deployed-version)
export CW_VERSION
stamp=$(date -u +%Y%m%dT%H%M%SZ)
prefix="s3://$R2_BACKUP_BUCKET/$CW_ENVIRONMENT"

upload() {
  docker run --rm -i \
    -e AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" -e AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
    -e AWS_DEFAULT_REGION=auto \
    amazon/aws-cli:2.43.3 s3 cp - "$1" --endpoint-url "$R2_ENDPOINT" --only-show-errors
}

echo "$(date -u +%FT%TZ) backing up $CW_ENVIRONMENT ($CW_VERSION)"

docker compose --env-file .env exec -T mongo mongodump --archive --gzip --quiet |
  upload "$prefix/mongo/$stamp.archive.gz"

docker run --rm -v "cw-${CW_ENVIRONMENT}_rustfs-data:/data:ro" alpine:3.21 \
  tar -czf - -C /data . |
  upload "$prefix/journal/$stamp.tar.gz"

echo "$(date -u +%FT%TZ) done: $prefix/{mongo,journal}/$stamp"
