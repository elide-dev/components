import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCatalog, checkSSR, checkInteractions } from "./budgets.mjs";
import { rounds } from "./gate-metrics.mjs";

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

test("catalog fails on missing counters, retained objects, allocation or CPU and frame regressions", () => {
  for (const key of ["Nodes", "Documents", "JSEventListeners", "JSHeapUsedSize"]) {
    const result = fixture();
    result.retained[key] = key === "JSHeapUsedSize" ? 1e6 : 1;
    assert.throws(() => verify(result), /retained/);
  }
  for (const allocated of [0, NaN, 1025]) assert.throws(() => verify({ ...fixture(), allocated }));
  const result = fixture();
  result.samples[0].cpuMs++;
  verify(result);
  result.samples[1].cpuMs++;
  assert.throws(() => verify(result), /CPU/);
  for (const bad of [{ cpuMs: NaN }, { intervals: [] }, { heapBytes: 1025 }, { intervals: Array(6).fill(33) }]) {
    const result = fixture();
    result.samples.forEach(s => Object.assign(s, bad));
    assert.throws(() => verify(result));
  }
});
