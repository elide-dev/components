# /// script
# dependencies = ["fonttools==4.69.1", "skia-pathops==0.9.2"]
# ///
"""Build Elide Mono r3. Run with uv run logos.py <r2> <SVG directory> <output>."""
from pathlib import Path
import sys
from xml.etree import ElementTree

import pathops
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont

source, marks, output = map(Path, sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)
CELL = 550


def outline(size):
    element = ElementTree.parse(marks / f"Elide-{size}.svg").getroot()[0]
    shape = pathops.Path()
    parse_path(element.attrib["d"], shape.getPen())
    # Uniform scale. Leave room for the small sizes' stroke on both sides.
    left, top, right, bottom = shape.bounds
    scale = (CELL - 12) / (right - left)
    shape = shape.transform(scale, 0, 0, -scale, 6 - left * scale, 340 + (top + bottom) * scale / 2)
    shape.simplify(clockwise=True)
    if "stroke-width" in element.attrib:
        stroke = pathops.Path()
        stroke.addPath(shape)
        stroke.stroke(float(element.attrib["stroke-width"]) * scale,
                      pathops.LineCap.BUTT_CAP, pathops.LineJoin.MITER_JOIN, 4)
        shape = pathops.op(shape, stroke, pathops.PathOp.UNION, clockwise=True)

    pen = TTGlyphPen(None)
    shape.draw(Cu2QuPen(pen, max_err=0.3))
    glyph = pen.glyph()
    glyph.recalcBounds(None)
    assert glyph.numberOfContours == 6 and 0 <= glyph.xMin < glyph.xMax <= CELL
    return glyph


# Each pair shares one foreground-colored outline. The 16 and 24 px
# SVGs differ only in viewport padding, which the cell replaces.
sizes = {0xE106: 16, 0xE108: 12, 0xE10A: 10, 0xE10C: 8}
aliases = {code + offset: f"elide{size}" for code, size in sizes.items() for offset in (0, 1)}
for style in ("Regular", "Italic", "Bold", "BoldItalic"):
    name = f"ElideMono-{style}.ttf"
    font = TTFont(source / name, recalcTimestamp=False)
    assert font["head"].unitsPerEm == 1000 and font["hmtx"][font.getBestCmap()[32]][0] == CELL
    tables = [t for t in font["cmap"].tables if t.isUnicode() and t.format != 14]
    assert all(aliases.keys().isdisjoint(t.cmap) for t in tables)
    before = font.getBestCmap().copy()
    for code, size in sizes.items():
        key = aliases[code]
        assert key not in font["glyf"]
        glyph = outline(size)
        font["glyf"][key] = glyph
        font["hmtx"][key] = (CELL, glyph.xMin)
    for table in tables:
        table.cmap.update(aliases)

    font["head"].fontRevision = 34.103
    for record in font["name"].names:
        if record.nameID in (3, 5):
            assert record.toUnicode().endswith(" r2")
            record.string = record.toUnicode()[:-1] + "3"
    font.save(output / name)
    with TTFont(output / name) as result:
        assert result.getBestCmap() == before | aliases
        for key in aliases.values():
            assert result["hmtx"][key][0] == CELL and result["glyf"][key].numberOfContours == 6
    print(name, "verified", flush=True)
