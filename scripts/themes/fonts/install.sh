#!/usr/bin/env bash
# Install desktop faces only. Both the archive and the script can be used offline.
set -euo pipefail
cd "$(dirname "$0")/desktop"
case $(uname -s) in
  Darwin) dest="$HOME/Library/Fonts"; verify=(shasum -a 256 -c) ;;
  Linux)  dest="${XDG_DATA_HOME:-$HOME/.local/share}/fonts/elide"; verify=(sha256sum -c) ;;
  *) echo "Use install.ps1 on Windows or install the TTFs manually." >&2; exit 1 ;;
esac

"${verify[@]}" SHA256SUMS
fonts=()
while read -r digest name; do
  [[ $digest =~ ^[a-f0-9]{64}$ && $name =~ ^[A-Za-z0-9-]+\.ttf$ ]] || exit 1
  if [[ -L "$dest/$name" ]] || { [[ -e "$dest/$name" ]] && ! cmp -s "$name" "$dest/$name"; }; then
    echo "Conflict at $dest/$name. Resolve the existing font before installing." >&2
    exit 1
  fi
  fonts+=("$name")
done < SHA256SUMS

mkdir -p "$dest"
for name in "${fonts[@]}"; do
  if [[ ! -e "$dest/$name" ]]; then (set -o noclobber; cat "$name" > "$dest/$name"); fi
done
if [[ $(uname -s) == Linux ]] && command -v fc-cache >/dev/null; then fc-cache -f "$dest"; fi
echo "Fonts ready in $dest. Restart your editor and terminal."
