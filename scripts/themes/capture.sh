#!/usr/bin/env bash
# Run captures serially so the apps can finish writing their temporary profiles.
set -euo pipefail
out=${PREVIEW_DIR:-dist/theme-previews}
if (( $# == 0 )); then set -- vscode ghostty shell mermaid pi omp agy claude codex; fi

terminal_preview() {
  PREVIEW_COLUMNS=${PREVIEW_COLUMNS:-$2} PREVIEW_ROWS=${PREVIEW_ROWS:-$3} \
    bash scripts/themes/capture-ghostty.sh "$out" "$1" "$PWD/scripts/themes/fixtures/$1.sh"
}

for app in "$@"; do
  echo "Capturing $app in light and dark modes"
  case "$app" in
    numbers) node scripts/themes/capture-numbers.mjs "$out" ;;
    vscode) bash scripts/themes/capture-vscode.sh "$out" ;;
    ghostty) bash scripts/themes/capture-ghostty.sh "$out" ;;
    mermaid) node scripts/themes/capture-mermaid.mjs "$out" ;;
    shell) terminal_preview shell 92 44 ;;
    pi) terminal_preview pi 85 25 ;;
    omp) terminal_preview omp 85 22 ;;
    agy) terminal_preview agy 72 15 ;;
    claude) terminal_preview claude 77 41 ;;
    codex) terminal_preview codex 168 20 ;;
    *) echo "Unknown preview target: $app" >&2; exit 1 ;;
  esac
done

bun scripts/themes/gallery.ts "$out"
echo "Preview gallery at $out/index.html"
