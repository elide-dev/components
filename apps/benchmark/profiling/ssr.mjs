import assert from "node:assert/strict";
import { withCodSpeed } from "@codspeed/tinybench-plugin";
import { renderToString } from "react-dom/server";
import { Bench } from "tinybench";
import { fixtures } from "../.profiles/primitive-fixtures.mjs";
import { primitives } from "../src/primitive-names.ts";

assert.equal(process.env.NODE_ENV, "production");
const bench = withCodSpeed(new Bench({ iterations: 1, time: 0, warmup: false, throws: true }));
const renders = 32;
for (const name of primitives) {
  const render = () => renderToString(fixtures[name](false));
  assert.ok(render().length > 0, name + " produced no initial markup");
  bench.add(name + " SSR × " + renders, () => {
    for (let i = 0; i < renders; i++) render();
  });
}
bench.runSync();
