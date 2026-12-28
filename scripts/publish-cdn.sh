#!/usr/bin/env bash
# Run in the downloaded release-assets directory. Only identical retries are safe.
set -euo pipefail
: "${AWS_ACCESS_KEY_ID:?missing R2_ACCESS_KEY_ID}" "${AWS_SECRET_ACCESS_KEY:?missing R2_SECRET_ACCESS_KEY}"
[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
sha256sum --check --strict SHA256SUMS
export AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required
endpoint=https://8d4252856750d8486c1740c063bc5a40.r2.cloudflarestorage.com
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

upload() {
  local file=$1 type
  case "$file" in
    *.mjs) type=text/javascript ;;
    *.css) type=text/css ;;
    *.json) type=application/json ;;
    *.tgz) type=application/gzip ;;
    *.tmTheme) type=application/xml ;;
    *.zip|*.vsix) type=application/zip ;;
    *.ghostty|*.zsh-theme|*.mmd) type=text/plain ;;
    SHA256SUMS) type=text/plain ;;
    *) echo "Unexpected release file $file" >&2; exit 1 ;;
  esac
  local object=(--bucket elide-static-js --key "components/$VERSION/$file")
  if ! aws --endpoint-url "$endpoint" s3api put-object "${object[@]}" \
    --body "$file" --if-none-match '*' --content-type "$type" \
    --cache-control 'public, max-age=31536000, immutable' > /dev/null 2>"$scratch/error"; then
    grep -q PreconditionFailed "$scratch/error" || { cat "$scratch/error" >&2; exit 1; }
  fi
  aws --endpoint-url "$endpoint" s3api get-object "${object[@]}" "$scratch/check" >/dev/null
  cmp "$file" "$scratch/check"
}

for file in *; do
  if [[ $file != SHA256SUMS ]]; then upload "$file"; fi
done
upload SHA256SUMS
