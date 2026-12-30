#!/usr/bin/env bash
# Rebuild Elide Mono. The release bundle does not run this: it downloads the published
# files that sources.json pins by checksum. Run it to make the next revision.
#
# Needs git, Bun, Node.js, npm, ttfautohint 1.8.4, Docker and uv. Takes a few minutes.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=${1:?Usage: build.sh <output directory>}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Iosevka 34.10.0. The plan sets the cell width, the four styles and the ligature set.
git clone --quiet --depth 1 --branch v34.10.0 https://github.com/be5invis/Iosevka.git "$work/iosevka"
[[ $(git -C "$work/iosevka" rev-parse HEAD) == 4595c245ef9920be395831573e848cc36ec47b6a ]]
cp "$here/private-build-plans.toml" "$work/iosevka/"
(cd "$work/iosevka" && npm ci --no-audit --no-fund && npm run build -- ttf::ElideMono)

# Add the Nerd Fonts icons at single-cell width, keeping the glyphs Iosevka already draws.
mkdir -p "$work/in" "$work/patched" "$work/r1" "$out"
cp "$work/iosevka/dist/ElideMono/TTF/"*.ttf "$work/in/"
docker run --rm --user "$(id -u):$(id -g)" -v "$work/in:/in" -v "$work/patched:/out" \
  nerdfonts/patcher@sha256:5afde49c2b29eb5628bcae0b5e814acc32d39335631228d6532455f9dbe02d3a \
  --complete --mono --careful --quiet

# The patcher renames the family. Restore one name so a terminal needs one setting.
uv run --isolated --with fonttools==4.69.1 python -I "$here/rename.py" "$work/patched" "$work/r1"
uv run "$here/emoji.py" "$work/r1" "$work/r2"
bun "$here/../marks.ts" "$work/marks"
uv run "$here/logos.py" "$work/r2" "$work/marks" "$out"
(cd "$out" && sha256sum ElideMono-*.ttf > SHA256SUMS)
echo "Elide Mono written to $out. Publish the files, then pin their checksums in ../sources.json."
