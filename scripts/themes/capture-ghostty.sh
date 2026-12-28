#!/usr/bin/env bash
# Run from the repository root after bun scripts/themes/build.ts.
# Optional second and third arguments select a screenshot name and an executable
# fixture accepting the mode (e.g. dark-protanopia) and path to dist/themes. Keep its terminal open.
set -euo pipefail
case ${THEME_VARIANT:-standard} in
  standard) suffix= ;;
  protanopia|deuteranopia|tritanopia|achromatopsia) suffix="-$THEME_VARIANT" ;;
  *) echo "Unknown THEME_VARIANT: $THEME_VARIANT" >&2; exit 1 ;;
esac
out=${1:-dist/theme-previews}
mkdir -p "$out"
out=$(realpath "$out")
themes="$PWD/dist/themes"
scratch=$(mktemp -d)
# Some clients flush their local settings just after Ghostty has exited.
trap 'sleep .3; rm -rf "$scratch"' EXIT

# Load the exact desktop faces that ship in the release without changing the user's font collection.
mkdir -p "$scratch/fonts"
unzip -qj "$themes/elide-fonts.zip" 'desktop/JetBrainsMono-*.ttf' 'desktop/SymbolsNerdFontMono-*.ttf' -d "$scratch/fonts"
cat > "$scratch/fonts.conf" <<XML
<?xml version="1.0"?>
<fontconfig><dir>$scratch/fonts</dir><include>/etc/fonts/fonts.conf</include></fontconfig>
XML

cat > "$scratch/demo" <<'ZSH'
#!/usr/bin/env zsh
source "$2/elide.zsh-theme"
print -Pn -- "$PROMPT"
print -r -- 'cat example.log'
print
print -P '%BElide Components%b  %F{8}·%f  sample build'
print -P '%F{8}────────────────────────────────────────────────────────────%f'
print -P '  %F{green}✓%f  TypeScript             0 errors'
print -P '  %F{green}✓%f  Component tests      892 passed'
print -P '  %F{green}✓%f  Storybook            386 stories'
print -P '  %F{yellow}!%f  Visual review          2 changes to review'
print
print -r -- '  dist/themes'
width=26
if [[ $1 == *-* ]]; then width=35; fi
printf '    %-*s' "$width" 'elide-themes.vsix'
print -P '%F{8}VS Code%f'
printf '    %-*s' "$width" "elide-$1.ghostty"
print -P '%F{8}Ghostty%f'
printf '    %-*s' "$width" 'elide.zsh-theme'
print -P '%F{8}Oh My Zsh%f'
print
print -Pn -- "$PROMPT"
print -r -- 'git diff --check'
print -P '%F{yellow}src/report.ts:42: trailing whitespace.%f'
print
(exit 2)
print -Pn -- "$PROMPT"
touch "$HOME/.ready"
sleep 20
ZSH
chmod +x "$scratch/demo"

cat > "$scratch/capture" <<'BASH'
#!/usr/bin/env bash
set -euo pipefail
mode=$1 themes=$2 fixture=$3 png=$4 columns=$5 rows=$6
cd "$HOME/elide/components"
config="$themes/elide-$mode.ghostty"
ghostty +validate-config --config-file="$config"
ghostty --config-default-files=false --config-file="$config" \
  --gtk-single-instance=false --shell-integration=none --window-decoration=false \
  --font-family='JetBrains Mono' --font-family='Symbols Nerd Font Mono' --font-size=14 --window-padding-x=20 --window-padding-y=16 \
  --resize-overlay=never --window-width="$columns" --window-height="$rows" --title='Elide preview' --cursor-style-blink=false \
  --working-directory="$PWD" \
  -e /usr/bin/env -i ELIDE_THEME_CAPTURE=1 HOME="$HOME" PATH="$PATH" LANG=C.UTF-8 TERM=xterm-256color COLORTERM=truecolor \
  "$fixture" "$mode" "$themes" > "$HOME/ghostty.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true' EXIT
for attempt in {1..120}; do
  kill -0 "$pid" 2>/dev/null || { cat "$HOME/ghostty.log" >&2; exit 1; }
  window=$(xwininfo -root -tree | awk '/"Elide preview"/ {print $1}')
  if [[ -n "$window" ]]; then break; fi
  sleep .1
done
[[ -n "$window" ]] || { cat "$HOME/ghostty.log" >&2; exit 1; }
for attempt in {1..50}; do
  if [[ -f "$HOME/.ready" ]]; then break; fi
  sleep .1
done
sleep .5
grep -q 'font regular: JetBrains Mono' "$HOME/ghostty.log" || { cat "$HOME/ghostty.log" >&2; exit 1; }
# Some TUIs clear the screen just before the first paint.
expected=$(awk '/^background = / {print $3}' "$config")
for attempt in {1..12}; do
  import -window "$window" -strip "$png"
  actual=$(magick "$png" -format '#%[hex:p{5,5}]' info:)
  if [[ "${actual,,}" == "$expected"* && $(magick identify -format '%k' "$png") -gt 32 ]]; then exit 0; fi
  sleep .5
done
echo "Unexpected background or empty terminal: $png ($actual, expected $expected)" >&2
exit 1
BASH

columns=68 rows=19
if [[ -n ${3:-} ]]; then columns=98 rows=22; fi
for mode in "light$suffix" "dark$suffix"; do
  home="$scratch/$mode"
  mkdir -p "$home/elide/components"
  env -i HOME="$home" PATH="$PATH" LANG=C.UTF-8 \
    XDG_CONFIG_HOME="$home/.config" XDG_CACHE_HOME="$home/.cache" XDG_DATA_HOME="$home/.local/share" \
    XDG_DATA_DIRS=/usr/local/share:/usr/share GDK_BACKEND=x11 LIBGL_ALWAYS_SOFTWARE=1 \
    FONTCONFIG_FILE="$scratch/fonts.conf" \
    xvfb-run -a -n "$((RANDOM % 1000 + 100))" -s '-screen 0 2100x1200x24' bash "$scratch/capture" \
    "$mode" "$themes" "${3:-$scratch/demo}" "$out/${2:-ghostty}-$mode.png" \
    "${PREVIEW_COLUMNS:-$columns}" "${PREVIEW_ROWS:-$rows}"
done
