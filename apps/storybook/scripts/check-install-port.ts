import assert from "node:assert/strict";
import { withRuntime } from "./model-runtime";
import { batch, batchJson, checkpoint, decode, json, reference } from "../../../packages/ui/scripts/install-port/reference";
import { invalidBatches, sustained, traces } from "../../../packages/ui/scripts/install-port/corpus";
import golden from "../../../experiments/install-port/diagnostics.json";

await withRuntime("install", async ({ native, guest, target: runtime }) => {
  const requests: Uint8Array[] = [];
  const expected: unknown[] = [];
  function add(input: Uint8Array, state: ReturnType<typeof checkpoint>) {
    requests.push(input);
    expected.push(json(state));
  }

  for (const [name, records] of Object.entries(traces)) {
    const states = reference(records);
    const end = states.at(-1)!;
    if (name === "diagnostics") {
      assert.deepEqual(batchJson(batch(states[0], records)), golden.input);
      assert.deepEqual(json(end), golden.expected);
    }
    // Every absolute cursor, including tied timestamps, must be restorable.
    for (const [i, state] of states.entries()) {
      add(batch(states[0], records.slice(0, i)), state);
      add(batch(state, records.slice(i)), end);
    }
  }

  const start = traces.coldInstall[0];
  for (const kind of ["loss", "truncated", "disconnect"] as const) {
    const events = [start, { ...start, sequence: 2, position: 2, payload: { kind } }];
    add(batch(checkpoint(start.sessionId), events), reference(events).at(-1)!);
  }

  const { records, window, head } = sustained();
  const final = checkpoint("stream", records.at(-1), head);
  add(batch(checkpoint("stream", records[window.position - 1], window.base), window.records), final);
  const invalid = invalidBatches();
  requests.push(...invalid, requests[0]);
  expected.push(...invalid.map(() => null), expected[0]);
  for (const [target, outputs] of [["native", requests.map(native)], [runtime, await guest(requests)]] as const) {
    outputs.forEach((bytes, i) => {
      assert.deepEqual(bytes === null ? null : json(decode(bytes)), expected[i], `${target} batch ${i}`);
    });
  }
  console.log(`Native Rust and ${runtime} passed ${requests.length} batches each, including ${invalid.length} rejections`);

  // Resume from the other runtime's actual output at every batch boundary.
  const states = reference(records);
  let left = states[0], right = states[0];
  for (let i = 0; i < records.length; i += 256) {
    const chunk = records.slice(i, i + 256);
    const a = native(batch(left, chunk));
    const [b] = await guest([batch(right, chunk)]);
    assert.ok(a && b);
    left = decode(b);
    right = decode(a);
    const expectedState = json(states[i + chunk.length]);
    assert.deepEqual(json(left), expectedState);
    assert.deepEqual(json(right), expectedState);
  }
  assert.deepEqual(json(left), json(final));
  console.log(`Replayed ${records.length} records across runtimes and restored the retained window at ${window.position}`);
});
