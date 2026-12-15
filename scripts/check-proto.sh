#!/usr/bin/env bash
set -euo pipefail

buf=packages/ui/node_modules/.bin/buf
"$buf" format --diff --exit-code proto
"$buf" lint
"$buf" build
if [[ -n "${BUF_BASELINE:-}" ]]; then
  "$buf" breaking --against "$BUF_BASELINE"
fi

# Generate outside the checkout. Catch new, removed and locally edited bindings.
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
"$buf" generate --output "$scratch"
for generated in packages/ui/src/contracts/gen packages/website/src/gen packages/brand/src/gen; do
  diff -ru "$generated" "$scratch/$generated"
done
