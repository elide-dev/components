import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { builds } from "../../../../packages/code-core/src/surfaces";
import { frames, atlas, part } from "./frames.mjs";
import { web } from "./web.mjs";
import { capture } from "./tern.mjs";

const record = process.argv.includes("--record");
const live = process.argv.includes("--tern");
const arm = process.argv.includes("--arm");
const target = process.env.CARGO_TARGET_DIR;
const golden = "experiments/meter/reference";
const gallery = "apps/storybook/public/meter";
const out = "apps/storybook/test-results/meter";
mkdirSync(out, { recursive: true });
const save = (name, image) => writeFileSync(name + ".png", PNG.sync.write(image));
const load = name => PNG.sync.read(readFileSync(name + ".png"));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const failures = [];
const comparisons = [];
function compare(stage, id, expected, actual, width, height, wanted = 0) {
  assert.equal(actual.length, width * height * 4);
  assert.equal(expected.length, actual.length);
  const diff = new PNG({ width, height });
  let count = 0, left = width, top = height, right = -1, bottom = -1;
  for (let i = 0; i < width * height; i++) {
    if (actual.readUInt32LE(i * 4) === expected.readUInt32LE(i * 4)) continue;
    const x = i % width, y = Math.floor(i / width);
    count++;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    diff.data.set([255, 0, 100, 255], i * 4);
  }
  const bounds = count ? [left, top, right, bottom] : null;
  const result = { stage, id, pixels: width * height, count, bounds };
  comparisons.push(result);
  if (count || stage === "independent") save(out + "/" + stage + "-" + id + "-diff", diff);
  if (wanted !== null && count !== wanted) failures.push(result);
  return count;
}
function crop(image, { x, y, width, height }) {
  const dst = new PNG({ width, height });
  PNG.bitblt(image, dst, x, y, width, height, 0, 0);
  return dst.data;
}

const browser = await chromium.launch();
try {
  const binary = readFileSync(target + "/wasm32-unknown-unknown/release/meter_raster.wasm");
  const chromiumHost = await web(browser, binary);
  const native = frames.map(({ bytes }) => execFileSync(target + "/release/meter-raster", [], { input: bytes }));
  const targets = { native, chromium: chromiumHost.buffers };
  if (arm) targets.arm64 = frames.map(({ bytes }) =>
    execFileSync("qemu-aarch64", [target + "/aarch64-unknown-linux-musl/release/meter-raster"], { input: bytes }));
  const layout = frames.map(({ bytes, ...frame }) => ({ ...frame, commands: bytes.toString("hex") }));
  const manifest = { part, layout };
  const reference = record ? native : frames.map(f => readFileSync(golden + "/" + f.id + ".rgba"));
  if (!record) assert.deepEqual(manifest, JSON.parse(readFileSync(golden + "/layout.json", "utf8")), "Resolved layout changed");
  for (const [targetName, buffers] of Object.entries(targets)) {
    frames.forEach(({ id, width, height }, i) =>
      compare("raster-" + targetName, id, reference[i], buffers[i], width, height));
  }
  const { image, regions } = atlas(reference);
  const approved = record ? image : load(gallery + "/meters");
  const webImages = { pixels: image, commands: atlas(targets.chromium).image };
  const ternImages = { pixels: image, commands: atlas(native).image };
  const tern = live ? capture(ternImages) : { r0: load(gallery + "/tern-r0"), r4: load(gallery + "/tern-r4") };
  for (const [key, wanted] of [["r0", 0], ["r4", 76]]) {
    save(out + "/tern-" + key, tern[key]);
    save(out + "/web-" + key, chromiumHost.crops[key]);
    const n = compare("independent", key, tern[key].data, chromiumHost.crops[key].data, 140, 16, wanted);
    console.log(key, n, "/ 2240 independent pixels differ");
  }
  const galleryImages = { meters: image };
  for (const key of ["r0", "r4"]) {
    galleryImages["tern-" + key] = tern[key];
    galleryImages["web-" + key] = chromiumHost.crops[key];
    galleryImages["diff-" + key] = load(out + "/independent-" + key + "-diff");
  }
  const presentations = {
    composite: image,
    "web-pixels": await chromiumHost.present(webImages.pixels),
    "web-commands": await chromiumHost.present(webImages.commands),
    ...(live ? { "tern-pixels": tern.pixels, "tern-commands": tern.commands } : {}),
    shifted: await chromiumHost.present(image, 0.25),
  };
  for (const [stage, actual] of Object.entries(presentations)) {
    save(out + "/" + stage, actual);
    let total = 0;
    for (const region of regions) {
      total += compare(stage, region.id, crop(approved, region), crop(actual, region),
        region.width, region.height, stage === "shifted" ? null : 0);
    }
    console.log(stage, total, "changed pixels");
    if (stage === "shifted") assert(total > 0, "Expected the half-device-pixel shift to be visible");
  }
  const report = { ...manifest, regions, builds: { chromium: browser.version(), tern: builds.tern,
    ternSource: live ? "live" : "recorded baseline only", arm: arm ? "qemu-aarch64" : "unverified",
    wasm: sha(binary), wasmBytes: binary.length }, firstFailure: failures[0] ?? null, comparisons };
  writeFileSync(out + "/report.json", JSON.stringify(report, null, 2) + "\n");
  assert.deepEqual(failures, [], "Pixel mismatch. Inspect " + out + "/report.json");
  if (record) {
    assert(live && arm, "Recording requires live Tern and ARM64 replay");
    const stages = {};
    for (const { stage, pixels, id, count, bounds } of comparisons) {
      const row = stages[stage] ??= { regions: 0, pixels: 0, changed: 0, differences: [] };
      row.regions++;
      row.pixels += pixels;
      row.changed += count;
      if (count) row.differences.push([id, count, bounds]);
    }
    writeFileSync("experiments/meter/results.json", JSON.stringify({ builds: report.builds, stages }, null, 2) + "\n");
    mkdirSync(golden, { recursive: true });
    writeFileSync(golden + "/layout.json", JSON.stringify(manifest, null, 2) + "\n");
    frames.forEach(({ id }, i) => writeFileSync(golden + "/" + id + ".rgba", native[i]));
    mkdirSync(gallery, { recursive: true });
    for (const [name, png] of Object.entries(galleryImages)) save(gallery + "/" + name, png);
  } else {
    for (const [name, png] of Object.entries(galleryImages)) {
      assert.deepEqual(png.data, load(gallery + "/" + name).data, "Recorded crop changed: " + name);
    }
  }
} finally {
  await browser.close();
}
