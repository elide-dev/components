#!/usr/bin/env bash
set -euo pipefail
mode=$1
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
cp "$(dirname "$0")/example.jsonl" "$HOME/preview.jsonl"
agent="$HOME/.omp/agent"
mkdir -p "$agent/themes"
cp "$2/elide-$mode.omp.json" "$agent/themes/elide-$mode.json"
cat > "$agent/config.yml" <<YAML
startup:
  setupWizard: false
  quiet: true
  checkUpdate: false
theme:
  dark: elide-$mode
  light: elide-$mode
symbolPreset: unicode
statusLine:
  preset: custom
  leftSegments: [pi, model, context_pct]
  rightSegments: []
YAML
# Restore the transcript's model label without connecting to a provider.
cat > "$agent/models.yml" <<'YAML'
providers:
  example:
    api: openai-responses
    baseUrl: http://127.0.0.1:9/v1
    apiKey: offline
    models:
      - id: fixture
        contextWindow: 128000
YAML
exec unshare -Urn omp --model example/fixture --resume "$HOME/preview.jsonl" --no-extensions
