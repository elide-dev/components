#!/usr/bin/env bash
# Open the built-in syntax theme picker in an offline temporary tmux session.
set -euo pipefail
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
export CODEX_HOME="$HOME/.codex"
mkdir -p "$CODEX_HOME/themes"
cp "$2/elide-$1.tmTheme" "$CODEX_HOME/themes/"
cat > "$CODEX_HOME/config.toml" <<TOML
model_provider = "local"
[model_providers.local]
name = "Local"
base_url = "http://127.0.0.1:9/v1"
[tui]
theme = "elide-$1"
TOML
cat > "$HOME/.tmux.conf" <<'TMUX'
set-option -g status off
set-option -g destroy-unattached on
set-option -g default-terminal "tmux-256color"
set-option -g terminal-features "xterm-256color:RGB"
TMUX
socket="$HOME/preview.sock"
(
  for _ in {1..50}; do
    if tmux -S "$socket" capture-pane -p | grep -q "Ask Codex"; then
      tmux -S "$socket" send-keys -l '/theme'
      sleep .25
      tmux -S "$socket" send-keys Enter
      break
    fi
    sleep .08
  done
  for _ in {1..30}; do
    if tmux -S "$socket" capture-pane -p | grep -q "elide-$1"; then
      touch "$HOME/.ready"
      break
    fi
    sleep .08
  done
) >/dev/null 2>&1 &
exec tmux -S "$socket" -f "$HOME/.tmux.conf" new-session \
  unshare --user --map-root-user --net codex --no-daemon -s read-only
