#!/usr/bin/env bash
# Exercise the actual download, with no network, system installation, or existing user profile.
set -euo pipefail
archive=${1:-dist/themes/elide-fonts.zip}
scratch=$(mktemp -d)
trap 'rm -r "$scratch"' EXIT
unzip -q "$archive" -d "$scratch/download"
export HOME="$scratch/home" XDG_DATA_HOME="$scratch/data" XDG_CACHE_HOME="$scratch/cache"
case $(uname -s) in
  Linux) dest="$XDG_DATA_HOME/fonts/elide" ;;
  Darwin) dest="$HOME/Library/Fonts" ;;
  *) echo "Run this check on Linux or macOS." >&2; exit 1 ;;
esac

cd "$scratch/download"
test -s install.ps1
test -s sources.json
test -s web/fonts.css
for face in {JetBrainsMono,ElideMono}-{Regular,Bold,Italic,BoldItalic} \
    {Inter,Geist,InstrumentSans}{,-Italic}-Variable {GoogleSansFlex,NotoSansArabic}-Variable; do
  test -s "desktop/$face.ttf"
done
for family in inter geist googlesansflex jetbrains-mono instrumentsans notosansarabic; do
  test -s "licenses/$family/OFL.txt"
done
test -s licenses/iosevka/LICENSE.md
test -s licenses/nerd-fonts/license-audit.md
for family in inter geist google-sans-flex jetbrains-mono instrument-sans noto-sans-arabic; do
  test -s "web/licenses/$family.txt"
  test -s "web/files/$family-latin-wght-normal.woff2"
done

bash install.sh
for file in desktop/*.ttf; do cmp "$file" "$dest/${file##*/}"; done

# A second install must leave existing files in place, even their modification times.
touch -t 200001010000 "$dest"/*.ttf
touch -t 200101010000 "$scratch/after"
bash install.sh
for file in "$dest"/*.ttf; do
  [[ "$file" -ot "$scratch/after" ]]
  cmp "$file" "desktop/${file##*/}"
done

# A conflict late in the manifest must prevent even an earlier missing face from being copied.
rm "$dest/JetBrainsMono-Regular.ttf"
printf 'existing font\n' > "$dest/GoogleSansFlex-Variable.ttf"
if bash install.sh > "$scratch/conflict.log" 2>&1; then
  echo "Installer did not reject a conflicting font." >&2
  exit 1
fi
grep -q 'Conflict at' "$scratch/conflict.log"
test ! -e "$dest/JetBrainsMono-Regular.ttf"
grep -qx 'existing font' "$dest/GoogleSansFlex-Variable.ttf"
echo "Verified offline font installation, repeat install and conflict handling."
