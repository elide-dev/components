#!/usr/bin/env bash
set -euo pipefail
if [[ -z "${CARGO_TARGET_DIR:-}" ]]; then
  CARGO_TARGET_DIR=$(mktemp -d)
  export CARGO_TARGET_DIR
  trap 'rm -rf "$CARGO_TARGET_DIR"' EXIT
fi
mkdir -p "$CARGO_TARGET_DIR"
CARGO_TARGET_DIR=$(cd "$CARGO_TARGET_DIR" && pwd)
export MODEL_WASM="$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/elide_models.wasm"
export MODEL_DEMO="$CARGO_TARGET_DIR/compiler.bin"
cargo +stable build --manifest-path experiments/model-port/Cargo.toml --locked --release --lib --features session --target wasm32-unknown-unknown
bun -e 'import {compilerFiles} from "./packages/code-core/src/fixtures/reports";
import {encode} from "./packages/ui/scripts/coverage-port/corpus";
await Bun.write(process.env.MODEL_DEMO, encode({version:1,reportId:"compiler",
  files:compilerFiles.map(f=>({...f,path:"compiler/"+f.path}))}))'
cargo +stable build --manifest-path experiments/standalone/Cargo.toml --locked --release
host="$CARGO_TARGET_DIR/release/elide-standalone"
case "${1:-terminal}" in
  terminal) "$host" ;;
  perf)
    cargo +stable build --manifest-path experiments/standalone/Cargo.toml --locked --release --example compare
    bun experiments/standalone/measure.ts
    ;;
  test)
    export STANDALONE_HOST="$host"
    cargo +stable build --manifest-path experiments/model-port/Cargo.toml --locked --release --bin elide-models
    for family in coverage install; do
      bun "apps/storybook/scripts/check-$family-port.ts" "$CARGO_TARGET_DIR/release/elide-models"
    done
    bun apps/storybook/scripts/check-standalone.ts
    ;;
  *) exit 2 ;;
esac
