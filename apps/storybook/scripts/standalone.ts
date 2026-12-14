import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

export const operations = { coverage: 0, install: 1, open: 2, push: 3, snapshot: 4, close: 5 };
export type Frame = [keyof typeof operations, Uint8Array?];

// One process and guest per sequence. A zero-length reply rejects one call.
export function frames(host: string, calls: Frame[]) {
  const input = Buffer.concat(calls.flatMap(([op, data = new Uint8Array()]) => {
    const header = Buffer.alloc(5);
    header[0] = operations[op];
    header.writeUInt32LE(data.length, 1);
    return [header, data];
  }));
  const { status, stdout, stderr, error } = spawnSync(host, ["frames"], { input, maxBuffer: 64 << 20 });
  if (error) throw error;
  assert.equal(status, 0, stderr.toString());
  let offset = 0;
  const outputs = calls.map(() => {
    const size = stdout.readUInt32LE(offset);
    offset += 4 + size;
    return size ? stdout.subarray(offset - size, offset) : null;
  });
  assert.equal(offset, stdout.length);
  return outputs;
}
