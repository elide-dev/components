import { join } from "node:path";
import { paths } from "../../../packages/brand/src/paths";

// Keep the left edge on a pixel boundary. The extra viewport width is
// transparent padding on the right, never a horizontal stretch.
const sizes = [
  [24, 22, "0 0 82.85339 90.385516", 0],
  [16, 15, "0 0 84.736421 90.385516", 0],
  [12, 11, "-0.555 -0.555 83.87089 91.495516", 1.11],
  [10, 9, "-0.6 -0.6 82.426964 91.585516", 1.2],
  [8, 8, "-0.65 -0.65 91.685516 91.685516", 1.3],
] as const;

export function* marks() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"';
  const path = (stroke: number) => {
    const weight = stroke ? ` stroke="currentColor" stroke-width="${stroke}" stroke-linejoin="miter" stroke-miterlimit="4"` : "";
    return `<path fill="currentColor"${weight} d="${paths.fullGlyph}"/></svg>`;
  };
  yield ["Elide-Master.svg", `${svg} viewBox="0 0 80.720574 90.385516">${path(0)}`] as const;
  for (const [height, width, box, stroke] of sizes) {
    const attrs = `width="${width}" height="${height}" viewBox="${box}" preserveAspectRatio="xMinYMid meet"`;
    yield [`Elide-${height}.svg`, `${svg} ${attrs}>${path(stroke)}`] as const;
  }
}

if (import.meta.main) {
  const out = Bun.argv[2];
  if (!out) throw new Error("Usage: bun marks.ts <output directory>");
  for (const [name, source] of marks()) await Bun.write(join(out, name), source);
}
