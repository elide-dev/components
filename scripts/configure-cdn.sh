#!/usr/bin/env bash
# Run locally with cf 1.1+, gh and jq. Keep the API token out of files and arguments.
set -euo pipefail
repo=elide-dev/components
environment=components-cdn
account=8d4252856750d8486c1740c063bc5a40
export CLOUDFLARE_ACCOUNT_ID=$account

gh api "repos/$repo/environments/$environment/deployment-branch-policies" \
  | jq -e '.branch_policies | length == 1 and .[0].name == "main" and .[0].type == "branch"' >/dev/null

# R2 Bucket Item Read and Write, restricted to the public JavaScript bucket.
policies=$(jq -cn --arg resource "com.cloudflare.edge.r2.bucket.${account}_default_elide-static-js" '
  [{effect:"allow", resources:{($resource):"*"}, permission_groups:[
    {id:"6a018a9f2fc74eb6b293b0c548f38b39"},
    {id:"2efd5506f9c8494dacb1fa10a3e7d5b6"}
  ]}]')
token=$(cf accounts tokens create --profile components-cdn \
  --name "components-cdn-$(date -u +%Y%m%dT%H%M%SZ)" --policies "$policies")
# R2 uses the token ID and hex SHA-256 of the token value as S3 credentials.
jq -erj '.value' <<<"$token" | sha256sum | cut -d' ' -f1 \
  | gh secret set R2_SECRET_ACCESS_KEY --repo "$repo" --env "$environment"
jq -er '.id' <<<"$token" | gh secret set R2_ACCESS_KEY_ID --repo "$repo" --env "$environment"
