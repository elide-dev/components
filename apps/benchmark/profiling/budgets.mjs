import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { scenarios } from "./browser.mjs";
import { rounds } from "./gate-metrics.mjs";
import interactions from "./interaction-limits.json" with { type: "json" };
import catalog from "./catalog-limits.json" with { type: "json" };

const pick = (values, percentile) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * percentile) - 1];

function check(name, values, limit, percentile = 0.75) {
  assert.ok(values.length && values.every(Number.isFinite), name + " missing counter");
  assert.ok(Number.isFinite(limit), name + " missing limit");
  const measured = pick(values, percentile);
  assert.ok(measured <= limit, name + " measured " + measured.toFixed(2) + " exceeds " + limit);
}

// CPU time on a shared runner stretches whenever something else holds the machine, while the instructions retired stay
// put. A scenario over its CPU budget still passes when the work it did fits the budget at the speed main measured on
// the same processor: a real regression retires more instructions and fails either way.
function checkCpu(name, samples, limit, reference) {
  const times = samples.map(s => s.cpuMs);
  const counts = samples.map(s => s.instructions);
  const base = reference?.samples;
  if (!counts.every(Number.isFinite) || !base?.every(s => Number.isFinite(s.instructions) && s.cpuMs > 0)) {
    return check(name + " cpuMs", times, limit);
  }
  assert.ok(times.every(Number.isFinite), name + " cpuMs missing counter");
  if (pick(times, 0.75) <= limit) return;
  const perMs = pick(base.map(s => s.instructions), 0.5) / pick(base.map(s => s.cpuMs), 0.5);
  const work = pick(counts, 0.75);
  assert.ok(work <= limit * perMs, name + " cpuMs measured " + pick(times, 0.75).toFixed(2) + " exceeds " + limit +
    ", and its " + (work / 1e6).toFixed(0) + "M instructions exceed the " + (limit * perMs / 1e6).toFixed(0) +
    "M that fit at main's speed");
  console.log("::notice::" + name + " took " + pick(times, 0.75).toFixed(2) + " ms CPU (limit " + limit + ") for " +
    (work / 1e6).toFixed(0) + "M instructions, within the " + (limit * perMs / 1e6).toFixed(0) + "M main's speed allows");
}

export function checkSSR(name, samples) {
  assert.equal(samples.length, rounds);
  check(name + " SSR bytes", samples, interactions[name]?.ssrBytes);
}

function cadence(name, samples, frames) {
  assert.equal(samples.length, rounds);
  const periods = samples.map(({ intervals }) => {
    assert.equal(intervals.length, frames, name + " incomplete updates");
    assert.ok(intervals.every(ms => Number.isFinite(ms) && ms > 0));
    return Math.max(...intervals);
  });
  // At 60 Hz these short sequences cannot afford even one missed refresh.
  check(name + " slowest frame (ms)", periods, 1000 / 60 / 0.99, 0.5);
}

export function checkInteractions(results, baseline = {}) {
  assert.deepEqual(Object.keys(results).sort(), Object.keys(scenarios).sort());
  for (const [name, { samples, renderMs, unmounted }] of Object.entries(results)) {
    const limits = interactions[name];
    assert.equal(samples.length, rounds);
    checkCpu(name, samples, limits?.cpuMs, baseline[name]);
    for (const key of ["heapBytes", "heapDelta"]) {
      check(name + " " + key, samples.map(s => s[key]), limits?.[key]);
    }
    check(name + " render p95", renderMs, 8, 0.95);
    if (scenarios[name].page !== "primitives") continue;
    cadence(name, samples, scenarios[name].frames);
    assert.equal(unmounted.length, rounds + 1);
    for (const key of ["heapBytes", "nodes", "listeners", "documents"]) {
      check(name + " retained " + key, [unmounted.at(-1)[key] - unmounted[0][key]], key === "heapBytes" ? 512 * 1024 : 0);
    }
  }
}

export function checkCatalog(manifest, results, limits = catalog) {
  const covered = new Set();
  assert.deepEqual(Object.keys(results).sort(), Object.keys(limits).sort(), "Catalog fixtures and budgets differ");
  for (const [name, { mounted, samples, retained, allocated }] of Object.entries(results)) {
    assert.ok(mounted.length, "No components exercised by " + name);
    for (const key of mounted) covered.add(key);
    const limit = limits[name];
    cadence(name, samples, 6);
    check(name + " CPU ms", samples.map(s => s.cpuMs), limit.cpuMs);
    check(name + " heap KiB", samples.map(s => s.heapBytes / 1024), limit.heapKiB);
    assert.ok(allocated > 0, name + " missing allocation sample");
    check(name + " allocated KiB", [allocated / 1024], limit.allocatedKiB);
    for (const key of ["Nodes", "JSEventListeners", "Documents"]) check(name + " retained " + key, [retained[key]], 0);
    check(name + " retained heap KiB", [retained.JSHeapUsedSize / 1024], 768);
  }
  const expected = [...manifest.components.map(c => c.name), ...Object.keys(manifest.elements)];
  assert.ok(expected.length);
  const missing = expected.filter(name => !covered.has(name));
  assert.equal(missing.length, 0, "Missing measured components: " + missing.join(", "));
  return expected.length;
}

if (import.meta.main) {
  const report = JSON.parse(await readFile(".profiles/report.json"));
  const main = process.env.PERF_BASELINE ? JSON.parse(await readFile(process.env.PERF_BASELINE)) : null;
  // Instruction throughput only carries over between runs on the same processor.
  checkInteractions(report.browser.results, main?.cpu === report.cpu ? main.browser.results : {});
}
