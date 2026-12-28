#!/usr/bin/env bash
# Run after bun scripts/themes/build.ts. VSCODE_BIN points to Linux Code's Electron binary, not bin/code.
set -euo pipefail
code=${VSCODE_BIN:-/usr/share/code/code}
cli=$(dirname "$code")/bin/code
if [[ ! -x "$code" || ! -x "$cli" ]]; then
  echo 'Set VSCODE_BIN to the Linux VS Code executable, e.g. /opt/VSCode-linux-x64/code' >&2
  exit 1
fi
out=${1:-dist/theme-previews}
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

# Test the same four desktop faces that ship in the archive without changing the user's font collection.
mkdir -p "$scratch/.local/share/fonts" "$scratch/Build report" "$out"
unzip -qj dist/themes/elide-fonts.zip 'desktop/JetBrainsMono-*.ttf' -d "$scratch/.local/share/fonts"
# The sample deliberately includes one TypeScript diagnostic to show the theme's error color.
cp scripts/themes/vscode/summary.ts.fixture "$scratch/Build report/summary.ts"
isolated=(env -i PATH="$PATH" HOME="$scratch" LANG=C.UTF-8 DONT_PROMPT_WSL_INSTALL=1)
"${isolated[@]}" "$cli" --user-data-dir "$scratch/install" --extensions-dir "$scratch/extensions" \
  --disable-telemetry --install-extension "$PWD/dist/themes/elide-themes.vsix"
"${isolated[@]}" THEME_VARIANT="${THEME_VARIANT:-standard}" xvfb-run -a -s '-screen 0 1440x900x24' \
  node scripts/themes/vscode/capture.mjs "$code" "$out"
