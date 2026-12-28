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
unzip -qj dist/themes/elide-fonts.zip 'desktop/JetBrainsMono-*.ttf' 'desktop/SymbolsNerdFontMono-*.ttf' -d "$scratch/.local/share/fonts"
# Try a candidate face before it ships: THEME_FONT_DIR holds its TTFs and THEME_FONT names the family.
if [[ -n "${THEME_FONT_DIR:-}" ]]; then cp "$THEME_FONT_DIR"/*.ttf "$scratch/.local/share/fonts/"; fi
# The sample deliberately includes one TypeScript diagnostic to show the theme's error color.
cp scripts/themes/vscode/summary.ts.fixture "$scratch/Build report/summary.ts"
# Show source control states too: commit an earlier version, so the sample has an
# added line, a changed line, a deleted line, one more edited file and one new file.
(
  cd "$scratch/Build report"
  git=(git -c user.name=Elide -c user.email=themes@example.invalid -c init.defaultBranch=main -c commit.gpgsign=false)
  "${git[@]}" init -q
  sed -e '1d' -e 's/passRate: run.passed/rate: run.passed/' -e '/^console.table/i // Print the table.' summary.ts > base.ts
  cp summary.ts kept.ts && mv base.ts summary.ts
  printf 'Suites run nightly.\n' > README.md
  "${git[@]}" add -A && "${git[@]}" commit -qm 'Sample'
  mv kept.ts summary.ts
  printf 'Suites run nightly and on each push.\n' > README.md
  printf '{ "retries": 2 }\n' > retries.json
)
isolated=(env -i PATH="$PATH" HOME="$scratch" LANG=C.UTF-8 DONT_PROMPT_WSL_INSTALL=1)
"${isolated[@]}" "$cli" --user-data-dir "$scratch/install" --extensions-dir "$scratch/extensions" \
  --disable-telemetry --install-extension "$PWD/dist/themes/elide-themes.vsix"
"${isolated[@]}" THEME_VARIANT="${THEME_VARIANT:-standard}" THEME_FONT="${THEME_FONT:-}" xvfb-run -a -s '-screen 0 1440x900x24' \
  node scripts/themes/vscode/capture.mjs "$code" "$out"
