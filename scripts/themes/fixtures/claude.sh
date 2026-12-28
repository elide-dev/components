#!/usr/bin/env bash
# Claude Code shows the theme picker during onboarding in a fresh profile.
set -euo pipefail
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
export CLAUDE_CONFIG_DIR="$HOME/.claude"
export CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 DISABLE_AUTOUPDATER=1
mkdir -p "$CLAUDE_CONFIG_DIR/themes"
cp "$2/elide-$1.claude.json" "$CLAUDE_CONFIG_DIR/themes/elide-$1.json"
printf '{"theme":"custom:elide-%s"}\n' "$1" > "$CLAUDE_CONFIG_DIR/settings.json"
(sleep 2; touch "$HOME/.ready") &
exec unshare --user --map-root-user --net claude --bare
