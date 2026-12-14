import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { create } from "fontkit";
import { absolutize, normalize, parsePath } from "path-data-parser";
import { paths } from "../../../../packages/brand/src/paths";
import { comparisonScale } from "../../../../packages/ui/src/lib/comparison-scale";
import { buildPhases } from "../../../../packages/code-core/src/fixtures/build-phases";
import { labels, height, width, hitRegions } from "../../stories/plot-data";

export const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const assets = {};
function font(name, subset) {
  const file = name + "-" + subset + "-wght-normal.woff2";
  const bytes = readFileSync(`packages/tokens/node_modules/@fontsource-variable/${name}/files/${file}`);
  assets[file] = { sha256: hash(bytes), bytes: bytes.length };
  return create(bytes);
}
const fonts = { en: font("instrument-sans", "latin"), ar: font("noto-sans-arabic", "arabic") };
export { assets };

function serialize(fills) {
  const bytes = Buffer.alloc(256 * 1024);
  let at = bytes.write("PL01");
  for (const n of [width, height, fills.length]) at = bytes.writeUInt16LE(n, at);
  for (const { color, commands } of fills) {
    at = bytes.writeUInt32BE(parseInt(color + "ff", 16), at);
    at = bytes.writeUInt16LE(commands.length, at);
    for (const [op, ...coords] of commands) {
      assert.equal(coords.length, { M: 2, L: 2, Q: 4, C: 6, Z: 0 }[op]);
      at = bytes.writeUInt8(op.charCodeAt(0), at);
      for (const v of coords) {
        assert(Number.isFinite(v));
        at = bytes.writeInt32LE(Math.round(v * 256), at);
      }
    }
  }
  return bytes.subarray(0, at);
}

export function scene({ lang, theme, selected, time = 1, reduced = false }, faces = fonts) {
  const rtl = lang === "ar";
  const dark = theme === "dark";
  const ink = dark ? "f6f5ff" : "181b30";
  const accent = dark ? "bca3ff" : "6036c9";
  const base = dark ? "90a6bb" : "637b92";
  const fills = [], runs = [];
  const left = (x, w) => rtl ? width - x - w : x;
  function box(x, y, w, h, r, color) {
    x = left(x, w);
    const b = y + h, e = x + w;
    fills.push({ color, commands: [
      ["M", x+r, y], ["L", e-r, y], ["Q", e, y, e, y+r], ["L", e, b-r], ["Q", e, b, e-r, b],
      ["L", x+r, b], ["Q", x, b, x, b-r], ["L", x, y+r], ["Q", x, y, x+r, y], ["Z"],
    ] });
  }
  function text(id, value, x, y, size, color, locale = lang) {
    const face = faces[locale];
    assert(face, id + ": missing " + locale + " font");
    const arabic = locale === "ar";
    const run = face.layout(value, [], arabic ? "arab" : "latn", arabic ? "ARA" : "ENG", arabic ? "rtl" : "ltr");
    const scale = size / face.unitsPerEm;
    let pen = left(x, run.advanceWidth * scale);
    const commands = [], glyphs = [];
    run.glyphs.forEach((glyph, i) => {
      assert(glyph.id, id + ": missing glyph");
      const { xAdvance, xOffset, yOffset } = run.positions[i];
      const gx = pen + xOffset * scale, gy = y - yOffset * scale;
      glyphs.push([glyph.id, Math.round(gx * 256), Math.round(gy * 256)]);
      for (const { command, args } of glyph.path.commands) {
        const op = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" }[command];
        commands.push([op, ...args.map((v, i) => i % 2 ? gy - v * scale : gx + v * scale)]);
      }
      pen += xAdvance * scale;
    });
    runs.push({ id, locale, value, glyphs });
    fills.push({ color, commands });
  }

  box(0, 0, width, height, 0, dark ? "121622" : "ffffff");
  for (const d of [paths.fullGlyph, paths.fullWordmark]) {
    const commands = normalize(absolutize(parsePath(d))).map(({ key, data }) =>
      [key, ...data.map((n, i) => n * 0.36 + (i % 2 ? 23 : left(30, 98)))]);
    fills.push({ color: accent, commands });
  }
  const strings = labels[lang];
  box(166, 25, 1, 28, 0, base);
  text("title", strings.title, 188, 47, 22, ink);
  for (const [i, color] of [base, accent].entries()) {
    const x = 385 + 110 * i;
    box(x, 34, 11, 11, 3, color);
    text("legend-" + i, strings.legend[i], x + 18, 45, 15, ink);
  }
  const scale = comparisonScale(Math.max(...buildPhases.flatMap(r => [r.baseline, r.candidate])));
  for (const [i, row] of buildPhases.entries()) {
    const { y, h } = hitRegions[i];
    if (row.id === selected) {
      box(18, y, width-36, h, 12, dark ? "292442" : "f1ecff");
      box(18, y + 16, 4, h - 32, 2, accent);
    }
    text(row.id, strings.rows[i], 34, y + 43, 17, ink);
    for (const [j, value] of [row.baseline, row.candidate].entries()) {
      const w = scale(value) * 3.5 * (reduced ? 1 : time);
      const top = y + 17 + j * 25;
      if (w) box(193, top, w, 13, Math.min(4, w / 2), j ? accent : base);
      text(row.id + "-" + j, value + " ms", 558, top + 12, 15, ink, "en");
    }
  }
  return { bytes: serialize(fills), runs };
}
