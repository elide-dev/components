#!/usr/bin/env bash
set -euo pipefail
if [[ -z "${CARGO_TARGET_DIR:-}" ]]; then
  CARGO_TARGET_DIR=$(mktemp -d)
  export CARGO_TARGET_DIR
  trap 'rm -rf "$CARGO_TARGET_DIR"' EXIT
fi
suite=meter
features=()
if [[ "${1:-}" == "--plot" ]]; then
  suite=plot
  features=(--features paths)
  shift
fi
manifest=experiments/meter/Cargo.toml
cargo +stable test --locked --manifest-path "$manifest" "${features[@]}"
cargo +stable build --locked --manifest-path "$manifest" "${features[@]}" --release --bin meter-raster
cargo +stable build --locked --manifest-path "$manifest" "${features[@]}" --release --lib --target wasm32-unknown-unknown
for arg in "$@"; do
  case "$arg" in
    --arm)
      CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER=rust-lld cargo +stable build --locked \
        --manifest-path "$manifest" "${features[@]}" --release --bin meter-raster --target aarch64-unknown-linux-musl ;;
    --tern|--record) ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done
bun apps/storybook/scripts/"$suite"/check.mjs "$@"
