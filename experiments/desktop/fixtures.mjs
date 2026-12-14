import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { hash, scene } from "../../apps/storybook/scripts/plot/scene.mjs";
import { frames } from "../../apps/storybook/scripts/meter/frames.mjs";
import { width, height, hitRegions } from "../../apps/storybook/stories/plot-data";

const out = process.argv[2];
const manifest = JSON.parse(readFileSync("experiments/meter/plot.json", "utf8"));
assert.deepEqual(hitRegions, manifest.hitRegions);
const plots = [];
for (const lang of ["en", "ar"]) {
  for (const theme of ["light", "dark"]) {
    for (const { id: selected } of hitRegions) {
      const key = [lang, theme, selected].join("-");
      const { bytes } = scene({ lang, theme, selected });
      assert.equal(hash(bytes), manifest.frames[key].list, key);
      writeFileSync(out + "/" + key, bytes);
      plots.push(`include_bytes!("${key}")`);
    }
  }
}
const meter = frames.find(f => f.id === "r4-2x");
writeFileSync(out + "/meter", meter.bytes);
writeFileSync(out + "/fixtures.rs", `
pub const SIZE: (u32, u32) = (${width}, ${height});
const REGIONS: &[[u32; 4]] = &${JSON.stringify(hitRegions.map(({x,y,w,h}) => [x,y,w,h]))};
const PLOTS: &[&[u8]] = &[${plots.join(",")}];
const METER: &[u8] = include_bytes!("meter");
`);
