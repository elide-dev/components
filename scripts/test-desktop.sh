#!/usr/bin/env bash
set -euo pipefail
if [[ -z "${CARGO_TARGET_DIR:-}" ]]; then
  CARGO_TARGET_DIR=$(mktemp -d)
  export CARGO_TARGET_DIR
  trap 'rm -r "$CARGO_TARGET_DIR"' EXIT
fi
manifest=experiments/desktop/Cargo.toml
cargo +stable test --locked --manifest-path "$manifest" --bin desktop-replay
# Keep XTEST on a private display. No window manager, scaling or compositor.
xvfb-run -a -s "-screen 0 1024x768x24 -nolisten tcp" \
  cargo +stable test --locked --manifest-path "$manifest" --test window -- --ignored --nocapture
