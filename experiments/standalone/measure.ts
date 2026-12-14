import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpus, arch, platform } from "node:os";
import { workloads, wire } from "../../packages/ui/scripts/model-port/workloads";

const directory = process.env.CARGO_TARGET_DIR + "/release";
const system = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { encoding: "utf8" }).trim();
const environment = {
  commit: system("git", "rev-parse", "HEAD"), dirty: !!system("git", "status", "--porcelain"),
  cpu: cpus()[0].model, arch: arch(), os: platform(), rust: system("rustc", "+stable", "--version"),
  hostBytes: Bun.file(directory + "/elide-standalone").size, guestBytes: Bun.file(process.env.MODEL_WASM!).size,
};
const samples = [];
for (const [name, work] of Object.entries(workloads)) {
  const { input } = wire(work);
  for (let round = 0; round < 7; round++) {
    const raw = execFileSync(directory + "/examples/compare", [name, String(round % 2)], { input, encoding: "utf8" });
    const values = raw.trim().split(/\s+/).map(Number);
    assert.equal(values.length, name === "burst" ? 8 : 4);
    assert(values.every(n => n > 0 && Number.isFinite(n)));
    const [initMs, nativeUs, wasmtimeUs, capacity, fullUs, deltaUs, fullBytes, deltaBytes] = values;
    samples.push({ name, round, initMs, nativeUs, wasmtimeUs, capacity, fullUs, deltaUs, fullBytes, deltaBytes });
  }
}
const output = process.env.MODEL_REPORT ?? "apps/benchmark/.profiles/standalone.json";
await Bun.write(output, JSON.stringify({ environment, samples }, null, 2) + "\n");
console.log(output);
