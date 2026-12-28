#!/usr/bin/env bash
# Render only the signed-out screen, offline, in the capture script's isolated profile.
set -euo pipefail
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
agent="$HOME/.gemini/antigravity-cli"
mkdir -p "$agent/themes"
cp "$2/elide-$1.agy.json" "$agent/themes/elide-$1.json"
IFS=- read -r mode variant <<< "$1"
printf '{"colorScheme":"Elide %s%s"}\n' "${mode^}" "${variant:+ ${variant^}}" > "$agent/settings.json"
(sleep 1.5; touch "$HOME/.ready") &
exec unshare --user --map-root-user --net agy --no-server --log-file "$HOME/agy.log"
