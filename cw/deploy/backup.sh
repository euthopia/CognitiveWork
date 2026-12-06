#!/usr/bin/env bash
# Nightly off-site backup of one environment: a MongoDB archive and the RustFS volume (files,
# Skills and the Journal), uploaded to any S3-compatible bucket (BACKUP_S3_* in .env; R2's free
# tier fits). Runs on the host from /opt/cognitivework/<environment>; the setup wizard installs
# the cron entry and CW Deploy keeps this file up to date. Retention is a lifecycle rule on the
# backup bucket, so this script only ever adds objects.
#
# Restore: see cw/docs/hosting.md.
set -euo pipefail

cd "$(dirname "$0")"
# shellcheck disable=SC1091 # the host's .env, written by the setup wizard
set -a && . ./.env && set +a
: "${CW_ENVIRONMENT:?}"
if [[ -z "${BACKUP_S3_BUCKET:-}" ]]; then
  echo "BACKUP_S3_BUCKET is empty: backups are off for $CW_ENVIRONMENT."
  exit 0
fi
: "${BACKUP_S3_ENDPOINT:?} ${BACKUP_S3_ACCESS_KEY_ID:?} ${BACKUP_S3_SECRET_ACCESS_KEY:?}"

CW_VERSION=$(cat deployed-version)
export CW_VERSION
stamp=$(date -u +%Y%m%dT%H%M%SZ)
prefix="s3://$BACKUP_S3_BUCKET/$CW_ENVIRONMENT"

upload() {
  docker run --rm -i \
    -e AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" -e AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
    -e AWS_DEFAULT_REGION="${BACKUP_S3_REGION:-auto}" \
    amazon/aws-cli:2.43.3 s3 cp - "$1" --endpoint-url "$BACKUP_S3_ENDPOINT" --only-show-errors
}

echo "$(date -u +%FT%TZ) backing up $CW_ENVIRONMENT ($CW_VERSION)"

docker compose --env-file .env exec -T mongo mongodump --archive --gzip --quiet |
  upload "$prefix/mongo/$stamp.archive.gz"

docker run --rm -v "cw-${CW_ENVIRONMENT}_rustfs-data:/data:ro" alpine:3.21 \
  tar -czf - -C /data . |
  upload "$prefix/storage/$stamp.tar.gz"

echo "$(date -u +%FT%TZ) done: $prefix/{mongo,storage}/$stamp"
