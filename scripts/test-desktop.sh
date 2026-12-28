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
# WSLg can mount the socket directory read-only. x11rb 0.14 needs a
# filesystem socket, so give Xvfb its own directory just for this test.
display=()
if [[ -d /tmp/.X11-unix && ! -w /tmp/.X11-unix ]]; then
  display=(unshare --user --map-root-user --mount bash -ec '
    mount -t tmpfs -o mode=1777,nosuid,nodev,noexec tmpfs /tmp/.X11-unix
    exec "$@"
  ' desktop-display)
fi
"${display[@]}" xvfb-run -a -s "-screen 0 1024x768x24 -nolisten tcp" \
  cargo +stable test --locked --manifest-path "$manifest" --test window -- --ignored --nocapture
