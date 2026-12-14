import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { buildPhases } from "../../../../packages/code-core/src/fixtures/build-phases";
import { width, height, hitRegions, labels } from "../../stories/plot-data";
import { assets, hash, scene } from "./scene.mjs";
import { capture } from "../meter/tern.mjs";

const record = process.argv.includes("--record");
const arm = process.argv.includes("--arm");
const tern = process.argv.includes("--tern");
assert(!record || (arm && tern), "Use --arm --tern to record references");
const out = "apps/storybook/test-results/plot";
const gallery = "apps/storybook/public/plot";
const target = process.env.CARGO_TARGET_DIR;
const executable = target + "/release/meter-raster";
const binary = readFileSync(target + "/wasm32-unknown-unknown/release/meter_raster.wasm");
mkdirSync(out, { recursive: true });
const lists = {}, images = {}, layout = { assets, hitRegions, frames: {} };
const comparisons = [];
const save = (path, image) => writeFileSync(path + ".png", PNG.sync.write(image));
function compare(key, stage, actual) {
  const expected = images[key].data;
  const stem = out + "/" + key + "-" + stage;
  for (const suffix of [".png", "-diff.png"]) rmSync(stem + suffix, { force: true });
  assert.equal(actual.length, expected.length);
  let count = 0, left = width, top = height, right = -1, bottom = -1;
  const diff = new PNG({ width, height });
  for (let i = 0; i < actual.length; i += 4) {
    if (actual.readUInt32LE(i) === expected.readUInt32LE(i)) continue;
    const x = i / 4 % width, y = Math.floor(i / 4 / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    count++;
    diff.data.set([255, 0, 100, 255], i);
  }
  comparisons.push({ key, stage, count, bounds: count ? [left, top, right, bottom] : null });
  if (count) {
    save(stem, { width, height, data: actual });
    save(stem + "-diff", diff);
  }
}

assert.throws(() => scene({ lang: "ar" }, {}), /title: missing ar font/);
for (const lang of ["en", "ar"]) {
  for (const theme of ["light", "dark"]) {
    for (const { id: selected } of buildPhases) {
      const state = { lang, theme, selected };
      const key = [lang, theme, selected].join("-");
      const { bytes, runs } = scene(state);
      assert.deepEqual(scene({ ...state, time: 0.5, reduced: true }).bytes, bytes);
      const data = execFileSync(executable, [], { input: bytes });
      assert.equal(data.length, width * height * 4);
      images[key] = record ? { width, height, data } : PNG.sync.read(readFileSync(gallery + "/" + key + ".png"));
      lists[key] = bytes.toString("base64");
      layout.frames[key] = { list: hash(bytes), glyphs: hash(JSON.stringify(runs)) };
      writeFileSync(out + "/" + key + ".json", JSON.stringify(runs));
      compare(key, "native", data);
      if (arm) compare(key, "arm64", execFileSync("qemu-aarch64", [
        target + "/aarch64-unknown-linux-musl/release/meter-raster",
      ], { input: bytes }));
    }
  }
}
const halfway = scene({ lang: "en", theme: "light", selected: "parse", time: 0.5 }).bytes;
const mid = () => execFileSync(executable, [], { input: halfway });
assert.deepEqual(mid(), mid());
assert(!mid().equals(images["en-light-parse"].data));
for (const malformed of [halfway.subarray(0, -1), Buffer.concat([halfway, Buffer.of(0)]), Buffer.alloc(262145)]) {
  assert.equal(spawnSync(executable, { input: malformed }).status, 2);
}

const build = await Bun.build({
  entrypoints: ["apps/storybook/scripts/plot/live.tsx"], target: "browser", format: "iife",
  minify: true, define: { "process.env.NODE_ENV": '"production"' },
});
const script = (await build.outputs[0].text()).replaceAll("</script", "<\\/script");
const html = `<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width">
<title>Build phases · local Wasm replay</title>
<style>body{background:#f4f5f9;color:#181b30;font:16px system-ui;margin:4vh auto;padding:8px;max-width:680px}
main{padding:16px;background:white;border-radius:16px}h1{margin:0;font-size:21px}select,input{accent-color:#6036c9;font:inherit}*{box-sizing:content-box}</style>
<main><h1>Build benchmark · local Wasm replay</h1><p>Choose a bar or use the arrow keys in the list to compare build phases.</p>
<div id="plot"></div></main><script id="data" type="application/json">${JSON.stringify({ module: binary.toString("base64"), lists })}</script>
<script>${script}</script></html>`;
writeFileSync(out + "/plot.html", html);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => console.error(e));
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(out + "/plot.html").href);
  await page.evaluate(() => {
    window.selections = [];
    document.addEventListener("plot-select", event => window.selections.push(event.detail));
  });
  const radio = id => page.getByRole("radio").nth(id);
  const selections = () => page.evaluate(() => window.selections);
  await page.locator('[data-mark="resolve"]').click();
  assert.deepEqual(await selections(), ["resolve"]);
  assert(await radio(1).evaluate(input => input === document.activeElement));
  await page.keyboard.press("ArrowDown");
  assert.deepEqual(await selections(), ["resolve", "emit"]);
  await page.getByRole("radio", { name: "Parse sources" }).check();
  assert.deepEqual(await selections(), ["resolve", "emit", "parse"]);
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const radios = nodes.filter(n => n.role.value === "radio");
  assert.deepEqual(radios.map(r => r.name.value), labels.en.rows);
  assert.equal(radios[1].description.value, "Baseline 20 ms · Candidate 22 ms");
  assert.equal(await page.getByRole("img").count(), 0);
  assert.equal(await page.getByRole("radio").count(), 3);
  for (const lang of ["en", "ar"]) {
    await page.getByRole("combobox").selectOption(lang);
    for (const theme of ["light", "dark"]) {
      await page.getByRole("checkbox").setChecked(theme === "dark");
      for (const [i, row] of buildPhases.entries()) {
        const key = [lang, theme, row.id].join("-");
        await page.getByRole("radio", { name: labels[lang].rows[i] }).check();
        const img = page.locator(`img[data-frame="${key}"]`);
        const url = await img.evaluate(async image => { await image.decode(); return image.src; });
        compare(key, "wasm", PNG.sync.read(Buffer.from(url.split(",")[1], "base64")).data);
        const rect = await img.boundingBox();
        assert.deepEqual([rect.width, rect.height], [width, height]);
        compare(key, "chromium", PNG.sync.read(await page.screenshot({ clip: { ...rect, y: Math.round(rect.y) } })).data);
      }
    }
  }
  const clipped = page.locator("img[data-frame]");
  await clipped.evaluate(image => { image.style.borderRadius = "12px 12px 0 0"; });
  const clip = await clipped.boundingBox();
  const control = PNG.sync.read(await page.screenshot({ clip: { ...clip, y: Math.round(clip.y) } }));
  assert(!control.data.equals(images["ar-dark-emit"].data), "Rounded clipping must break parity");
  await clipped.evaluate(image => { image.style.borderRadius = ""; });
  await page.setViewportSize({ width: 360, height: 900 });
  await page.locator('[data-mark="parse"]').click();
  assert(await radio(0).isChecked());
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  if (tern) {
    const samples = { english: "en-light-parse", arabic: "ar-dark-resolve" };
    const padded = {};
    for (const [id, key] of Object.entries(samples)) {
      padded[id] = new PNG({ width: width + 32, height: height + 32 });
      PNG.bitblt(images[key], padded[id], 0, 0, width, height, 16, 16);
    }
    const results = capture(padded, { baseline: false, alt: "Build phases" });
    for (const [id, key] of Object.entries(samples)) {
      const crop = new PNG({ width, height });
      PNG.bitblt(results[id], crop, 16, 16, width, height, 0, 0);
      compare(key, "tern", crop.data);
    }
  }
  const report = { arm64: arm ? "qemu-aarch64" : "not run", tern, chromium: browser.version(), wasmBytes: binary.length, htmlBytes: Buffer.byteLength(html),
    firstDifference: comparisons.find(c => c.count) ?? null, comparisons };
  writeFileSync(out + "/report.json", JSON.stringify(report, null, 2));
  assert.deepEqual(comparisons.filter(c => c.count), []);
  const ref = "experiments/meter/plot.json";
  if (record) {
    mkdirSync(gallery, { recursive: true });
    for (const [key, image] of Object.entries(images)) save(gallery + "/" + key, image);
    writeFileSync(ref, JSON.stringify(layout, null, 2) + "\n");
  } else assert.deepEqual(layout, JSON.parse(readFileSync(ref, "utf8")));
  console.log(`${comparisons.length} plot comparisons passed, plus selection, RTL, narrow layout and motion checks`);
} finally {
  await browser.close();
}
