import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { batch, decode, json, reference } from "../../../packages/ui/scripts/install-port/reference";
import { merge, serialize, split } from "../../../packages/ui/scripts/install-port/session";
import { sustained, traces } from "../../../packages/ui/scripts/install-port/corpus";
import { frames, type Frame } from "./standalone";

const host = process.env.STANDALONE_HOST!;
const terminal = execFileSync(host, { input: "1\n1\n/\nq\n", encoding: "utf8", env: { PATH: "" } });
assert.match(terminal, /COVERAGE   \/compiler\/.*184 \/ 200 lines/);
assert.match(terminal, /\* +1 +compiler\/resolve.ts +63 \/ 75 lines +84%/);
assert.match(terminal, /\* +2 +compiler\/resolve.ts/);

for (const [name, records] of Object.entries({ ...traces, stream: sustained().records })) {
  const states = reference(records);
  const events = split(batch(states[0], records));
  const base = serialize(states[0]);
  const middle = Math.floor(records.length / 2);
  const calls: Frame[] = [["push", events[0]], ["open", base]];
  for (const [i, event] of events.entries()) {
    if (i === middle) {
      calls.push(["push", events[0]], ["open", new Uint8Array([1])], ["snapshot"], ["close"],
        ["snapshot"], ["open", serialize(states[i])]);
    }
    calls.push(["push", event]);
  }
  calls.push(["snapshot"], ["close"], ["push", events[0]]);
  const results = frames(host, calls);
  let next = 0;
  assert.equal(results[next++], null);
  const mirror = decode(results[next++]!);
  for (let i = 0; i < events.length; i++) {
    if (i === middle) {
      assert.equal(results[next++], null);
      assert.equal(results[next++], null);
      assert.deepEqual(json(decode(results[next++]!)), json(states[i]));
      assert.ok(results[next++]);
      assert.equal(results[next++], null);
      assert.deepEqual(json(decode(results[next++]!)), json(states[i]));
    }
    merge(mirror, results[next++]!);
    assert.deepEqual(json(mirror), json(states[i + 1]), `${name} update ${i + 1}`);
  }
  assert.deepEqual(json(decode(results[next++]!)), json(mirror));
  assert.ok(results[next++]);
  assert.equal(results[next++], null);
  console.log(`Wasmtime session: ${name} matched at all ${events.length} positions`);
}
