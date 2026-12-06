#!/usr/bin/env bash
# Applies one release to one environment. Called by .github/workflows/cw-deploy.yml after the
# promotion policy passed, as:
#
#   cw/deploy/deploy.sh <sit|uat|prod> <cw-vX.Y.Z> <path to the release checkout>
#
# Until hosting is chosen this is a dry run. To go live, set the repository variable
# CW_DEPLOY_TARGET (e.g. helm, railway or compose-ssh), add that target's branch below, and
# store its credentials as per-environment secrets (SIT_*, UAT_*, PROD_*). Deploy the same
# artifact everywhere: build it once from the tag, address it by version or digest, and let
# only configuration differ between environments. A rollback calls this with an older tag,
# so a target must be able to redeploy any earlier version as-is.
set -euo pipefail

environment=${1:?environment}
version=${2:?version}
release_dir=${3:?release checkout}

case "${CW_DEPLOY_TARGET:-}" in
  '')
    echo "Dry run: would deploy $version ($(git -C "$release_dir" rev-parse --short HEAD)) to $environment."
    echo "No hosting is configured: set the repository variable CW_DEPLOY_TARGET and extend cw/deploy/deploy.sh."
    ;;
  # helm)
  #   helm upgrade --install cognitivework "$release_dir/deploy/helm" \
  #     --namespace "cognitivework-$environment" --values "cw/deploy/values-$environment.yaml" \
  #     --set image.tag="$version" --atomic --wait
  #   ;;
  *)
    echo "::error::Unknown CW_DEPLOY_TARGET '$CW_DEPLOY_TARGET'. Add it to cw/deploy/deploy.sh."
    exit 1
    ;;
esac
