import { PNG } from "pngjs";
import { compilerFiles } from "../../../../packages/code-core/src/fixtures/reports";
import { lineCoverage } from "../../../../packages/code-core/src/coverage";

const file = compilerFiles.find(f => f.path === "resolve.ts");
const { fraction } = lineCoverage(file.covered, file.total);
export const part = { id: file.path + "/coverage", ...file, fraction };
export const themes = { light: [248, 248, 248], dark: [24, 24, 27] };
export const frames = [];
for (const [scale, offset] of [[1, 0], [1.25, 0], [2, 0], [2, 0.25]]) {
  for (const radius of [0, 4]) {
    const width = Math.ceil((70 + offset) * scale);
    const height = Math.ceil((8 + offset) * scale);
    const bytes = Buffer.alloc(40);
    bytes.write("MT01");
    bytes.writeUInt16LE(width, 4);
    bytes.writeUInt16LE(height, 6);
    function fill(at, length, color) {
      bytes[at] = 1;
      [offset, offset, length, 8, radius].forEach((n, i) => {
        bytes.writeUInt16LE(Math.round(n * scale * 256), at + 2 + i * 2);
      });
      bytes.set([...color, 255], at + 12);
    }
    fill(8, 70, [245, 245, 248]);
    fill(24, 70 * fraction, [91, 33, 182]);
    frames.push({ id: `r${radius}-${scale}x${offset ? "-offset" : ""}`, scale, radius, offset, width, height, bytes });
  }
}

// Compose the premultiplied sRGB bytes once at device resolution. Guard
// pixels keep the host's outer image decoration out of the measured region.
export function atlas(buffers) {
  const image = new PNG({ width: 352, height: 384 });
  const regions = [];
  for (const [t, [theme, bg]] of Object.entries(themes).entries()) {
    for (const [i, frame] of frames.entries()) {
      const { width, height, id } = frame;
      const x = i % 2 * 176 + 16;
      const y = t * 192 + Math.floor(i / 2) * 48 + 16;
      const pixels = buffers[i];
      regions.push({ id: id + "-" + theme, x, y, width, height });
      for (let row = -16; row < 32; row++) {
        for (let col = -16; col < 160; col++) {
          const j = ((row + y) * image.width + col + x) * 4;
          const k = (row * width + col) * 4;
          const inside = row >= 0 && col >= 0 && row < height && col < width;
          for (let c = 0; c < 3; c++) {
            image.data[j + c] = inside
              ? pixels[k + c] + Math.round((255 - pixels[k + 3]) * bg[c] / 255) : bg[c];
          }
          image.data[j + 3] = 255;
        }
      }
    }
  }
  return { image, regions };
}
