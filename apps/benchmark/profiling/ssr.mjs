import assert from "node:assert/strict";
import { cpus } from "node:os";
import { withCodSpeed } from "@codspeed/tinybench-plugin";
import { renderToString } from "react-dom/server";
import { Bench } from "tinybench";
import { fixtures } from "../.profiles/primitive-fixtures.mjs";
import { primitives } from "../src/primitive-names.ts";

assert.equal(process.env.NODE_ENV, "production");
const bench = withCodSpeed(new Bench({ iterations: 1, time: 0, warmup: false, throws: true }));
// Short batches amplify allocator variation. Keep the batch size in the
// series name so a new workload never compares against the old 32 renders.
const renders = 512;
const cpu = cpus()[0].model.trim().replace(/\s+/g, " ");
const environment = [process.platform + "-" + process.arch, cpu, "Node " + process.version].join(", ");
for (const name of primitives) {
  const render = () => renderToString(fixtures[name](false));
  assert.ok(render().length > 0, name + " produced no initial markup");
  bench.add(name + " SSR × " + renders + " [" + environment + "]", () => {
    for (let i = 0; i < renders; i++) render();
  });
}
bench.runSync();
