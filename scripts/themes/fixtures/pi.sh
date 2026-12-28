#!/usr/bin/env bash
# Isolated HOME, PATH and working directory supplied by capture-ghostty.sh.
set -euo pipefail
mode=$1
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
cp "$(dirname "$0")/example.jsonl" "$HOME/preview.jsonl"
agent="$HOME/.pi/agent"
mkdir -p "$agent/themes"
cp "$2/elide-$mode.pi.json" "$agent/themes/elide-$mode.json"
printf '{"quietStartup":true}\n' > "$agent/settings.json"
# Restore the transcript's model label without connecting to a provider.
cat > "$agent/models.json" <<'JSON'
{
  "providers": {
    "example": {
      "api": "openai-responses",
      "baseUrl": "http://127.0.0.1:9/v1",
      "apiKey": "offline",
      "models": [{ "id": "fixture", "contextWindow": 128000 }]
    }
  }
}
JSON
exec unshare -Urn pi --offline --session "$HOME/preview.jsonl" --no-extensions --use-theme "elide-$mode"
