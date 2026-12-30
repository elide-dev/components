# /// script
# dependencies = ["fonttools==4.69.1", "regex==2026.12.32"]
# ///
"""Build Elide Mono r2 from the four r1 faces. Run with uv run emoji.py <r1> <r2>."""
from pathlib import Path
import sys

import regex
from fontTools.ttLib import TTFont

source, output = map(Path, sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)
emoji = regex.compile(r"\p{Emoji_Presentation}")
for style in ("Regular", "Italic", "Bold", "BoldItalic"):
    name = f"ElideMono-{style}.ttf"
    font = TTFont(source / name, recalcTimestamp=False)
    # A terminal can use its color font only if the primary face doesn't
    # claim the character. Keep text symbols, keycap bases and private icons.
    for table in font["cmap"].tables:
        if table.isUnicode():
            for code in list(table.cmap):
                if emoji.fullmatch(chr(code)):
                    del table.cmap[code]

    font["head"].fontRevision = 34.102
    for record in font["name"].names:
        if record.nameID == 3:
            record.string = f"Elide Mono {style} r2"
        elif record.nameID == 5:
            record.string = record.toUnicode() + ";Elide Mono r2"
    font.save(output / name)

    with TTFont(output / name) as result:
        for table in result["cmap"].tables:
            if table.isUnicode() and table.format != 14:
                assert not any(emoji.fullmatch(chr(code)) for code in table.cmap), name
                assert all(ord(c) in table.cmap for c in "0#*✓✔✕❯→─⚠☑\ue0a0\uf00c"), name
