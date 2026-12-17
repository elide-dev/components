import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCatalog, checkSSR, checkInteractions, warnings } from "./budgets.mjs";
import { rounds } from "./gate-metrics.mjs";
import { scenarios } from "./browser.mjs";
import interactions from "./interaction-limits.json" with { type: "json" };

const manifest = { components: [{ name: "Foo" }], elements: { "eld-foo": "Props" } };
const limits = { fixture: { cpuMs: 10, allocatedKiB: 1, heapKiB: 1 } };
function fixture() {
  return {
    mounted: ["Foo", "eld-foo"], allocated: 1024,
    retained: { Nodes: 0, JSEventListeners: 0, Documents: 0, JSHeapUsedSize: 0 },
    samples: Array.from({ length: rounds }, () => ({ cpuMs: 10, heapBytes: 1024, intervals: Array(6).fill(1000 / 60) })),
  };
}
const verify = result => checkCatalog(manifest, { fixture: result }, limits);

test("every shipped React export and element needs a measured fixture and limits", () => {
  assert.equal(verify(fixture()), 2);
  for (const name of ["Foo", "eld-foo"]) assert.throws(() => verify({ ...fixture(), mounted: [name] }), /Missing measured/);
  assert.throws(() => checkCatalog(manifest, {}, limits));
  assert.throws(() => checkInteractions({}));
  assert.throws(() => checkSSR("absent", Array(rounds).fill(1)));
  assert.throws(() => checkSSR("button", Array(rounds).fill(1e9)));
});

test("catalog fails on missing counters, retained objects, heap or allocation beyond sampling spread", () => {
  for (const key of ["Nodes", "Documents", "JSEventListeners", "JSHeapUsedSize"]) {
    const result = fixture();
    result.retained[key] = key === "JSHeapUsedSize" ? 1e6 : 1;
    assert.throws(() => verify(result), /retained/);
  }
  for (const allocated of [0, NaN, 66 * 1024]) assert.throws(() => verify({ ...fixture(), allocated }));
  for (const bad of [{ cpuMs: NaN }, { intervals: [] }, { heapBytes: 1025 }]) {
    const result = fixture();
    result.samples.forEach(s => Object.assign(s, bad));
    assert.throws(() => verify(result));
  }
});

test("catalog time and allocation inside sampling spread only warn", () => {
  warnings.length = 0;
  const result = { ...fixture(), allocated: 32 * 1024 };
  result.samples.forEach(s => Object.assign(s, { cpuMs: 1e3, intervals: Array(6).fill(33) }));
  verify(result);
  assert.deepEqual(warnings.map(w => w.split(" ").slice(0, 3).join(" ")),
    ["fixture slowest frame", "fixture CPU ms", "fixture allocated KiB"]);
});

test("interaction CPU over budget fails only when its instructions grew past main's", () => {
  const scenario = (cpuMs, instructions) => Array.from({ length: rounds }, () => ({
    cpuMs, instructions, heapBytes: 0, heapDelta: 0, intervals: [16],
  }));
  const results = Object.fromEntries(Object.keys(scenarios).map(name => [name, {
    samples: scenario(1, 1e6), renderMs: [1], unmounted: Array(rounds + 1).fill({ heapBytes: 0, nodes: 0, listeners: 0, documents: 0 }),
  }]));
  for (const name of Object.keys(scenarios)) if (scenarios[name].page === "primitives") {
    results[name].samples.forEach(s => s.intervals = Array(scenarios[name].frames).fill(16));
  }
  checkInteractions(results);
  warnings.length = 0;
  const limit = interactions.button.cpuMs;
  const main = { button: { samples: scenario(limit / 2, 50e6) } };
  // Twice the budget for main's work: a busy runner warns.
  results.button.samples.forEach(s => Object.assign(s, { cpuMs: limit * 2, instructions: 50e6 }));
  checkInteractions(results, main);
  // So does going over without counters or a baseline to tell why.
  checkInteractions(results);
  results.button.samples.forEach(s => s.instructions = null);
  checkInteractions(results, main);
  assert.equal(warnings.filter(w => w.startsWith("button cpuMs")).length, 3);
  // Over budget with 10% more work than main stays a warning; more than that fails.
  results.button.samples.forEach(s => s.instructions = 55e6);
  checkInteractions(results, main);
  results.button.samples.forEach(s => s.instructions = 56e6);
  assert.throws(() => checkInteractions(results, main), /grew 12% over main/);
  // Under budget, more work alone is fine.
  results.button.samples.forEach(s => Object.assign(s, { cpuMs: 1, instructions: 500e6 }));
  checkInteractions(results, main);
  // Counts and post-GC heap still fail outright.
  results.button.samples.forEach(s => s.heapBytes = 1e9);
  assert.throws(() => checkInteractions(results, main), /button heapBytes/);
});
