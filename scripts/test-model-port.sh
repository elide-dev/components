#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${CARGO_TARGET_DIR:-}" ]]; then
  CARGO_TARGET_DIR=$(mktemp -d)
  export CARGO_TARGET_DIR
  trap 'rm -rf "$CARGO_TARGET_DIR"' EXIT
fi

manifest=experiments/model-port/Cargo.toml
cargo +stable test --locked --manifest-path "$manifest"
cargo +stable build --locked --release --manifest-path "$manifest" --bin elide-models
cargo +stable build --locked --release --manifest-path "$manifest" --lib --target wasm32-unknown-unknown
bun "apps/storybook/scripts/check-${1:?model name required}-port.ts" \
  "$CARGO_TARGET_DIR/release/elide-models" \
  "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/elide_models.wasm"
