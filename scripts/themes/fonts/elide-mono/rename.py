# Rename a patched build to the Elide Mono family and print what it checked.
# Usage: rename.py <patched directory> <output directory>
import sys, os
from fontTools.ttLib import TTFont
src, dst = sys.argv[1], sys.argv[2]
styles = {"Regular": ("Regular", 400, False), "Italic": ("Italic", 400, True), "Bold": ("Bold", 700, False), "BoldItalic": ("Bold Italic", 700, True)}
for key, (sub, weight, italic) in styles.items():
    f = TTFont(os.path.join(src, f"ElideMonoNerdFontMono-{key}.ttf"))
    ps = "ElideMono-" + key
    names = {1: "Elide Mono", 2: sub, 3: f"Elide Mono {sub} 0.1", 4: f"Elide Mono {sub}" if key != "Regular" else "Elide Mono", 6: ps, 16: None, 17: None, 18: None, 21: None, 22: None}
    table = f["name"]
    for rec in list(table.names):
        if rec.nameID in names:
            if names[rec.nameID] is None: table.removeNames(nameID=rec.nameID)
            else: rec.string = names[rec.nameID]
    cmap = f.getBestCmap(); hmtx = f["hmtx"]
    widths = {hmtx[cmap[c]][0] for c in range(0x20, 0x7f)}
    icons = [hex(c) for c in (0xE0A0, 0xE0B0, 0xF418, 0xF07B, 0xF023, 0xF017, 0xF00C, 0x276F, 0x2715) if c not in cmap]
    feats = sorted({r.FeatureTag for r in f["GSUB"].table.FeatureList.FeatureRecord})
    print(key, "upm", f["head"].unitsPerEm, "ascii widths", widths, "icon width", hmtx[cmap[0xF418]][0], "missing", icons,
          "calt" in feats, "fixedPitch", f["post"].isFixedPitch, "glyphs", len(f.getGlyphOrder()))
    f.save(os.path.join(dst, f"ElideMono-{key}.ttf"))
