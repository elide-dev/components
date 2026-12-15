import { checkSSR } from "./budgets.mjs";
import { rounds } from "./gate-metrics.mjs";
import assert from "node:assert/strict";
import { getHeapStatistics } from "node:v8";
import { renderToString } from "react-dom/server";
import { fixtures } from "../.profiles/primitive-fixtures.mjs";
import { primitives } from "../src/primitive-names.ts";

assert.equal(process.env.NODE_ENV, "production");
const renders = 512;
const allocated = () => getHeapStatistics().total_allocated_bytes;

console.log("### SSR allocations on Node " + process.version + "\n");
console.log("V8 bytes per render over " + rounds + " batches of " + renders + " renders.\n");
console.log("| Primitive | Median | Min | Max |");
console.log("| --- | ---: | ---: | ---: |");
for (const name of primitives) {
  const batch = () => {
    global.gc();
    const before = allocated();
    for (let i = 0; i < renders; i++) renderToString(fixtures[name](false));
    return (allocated() - before) / renders;
  };
  batch(); // Warm up the same fixture before sampling.
  const samples = Array.from({ length: rounds }, batch).sort((a, b) => a - b);
  assert.ok(samples.every(n => Number.isFinite(n) && n > 0), name + " missing V8 allocations");
  checkSSR(name, samples);
  const values = [samples[Math.floor(rounds / 2)], samples[0], samples.at(-1)];
  console.log("| " + [name, ...values.map(Math.round)].join(" | ") + " |");
}
