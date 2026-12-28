#!/usr/bin/env bash
# Render only the signed-out screen, offline, in the capture script's isolated profile.
set -euo pipefail
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
agent="$HOME/.gemini/antigravity-cli"
mkdir -p "$agent/themes"
cp "$2/elide-$1.agy.json" "$agent/themes/elide-$1.json"
printf '{"colorScheme":"Elide %s"}\n' "${1^}" > "$agent/settings.json"
(sleep 1.5; touch "$HOME/.ready") &
exec unshare --user --map-root-user --net agy --no-server --log-file "$HOME/agy.log"
