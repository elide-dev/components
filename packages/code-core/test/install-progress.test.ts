import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createJournalReader } from "../src/journal.js";
import { consumeProgress, createInstallSession } from "../src/install-progress.js";
import { emptyInstall, reduceInstall } from "../src/install-journal.js";
import { coldInstall, warmInstall } from "../src/fixtures/installs.js";

const task = "maven-dependencies";
const step = "private:artifact:jar:1";
const lines = [
  { type: "build-started" },
  { type: "build-configured", totalTasks: 1 },
  { type: "task-started", task, project: "/private/repo" },
  { type: "step-started", task, project: "/private/repo", step, message: "Fetch private", total: 20 },
  { type: "step-progress", task, project: "/private/repo", step, progress: 15, detail: "private" },
  { type: "step-finished", task, project: "/private/repo", step },
  { type: "task-finished", task, project: "/private/repo", outcome: "success" },
  { type: "build-finished", outcome: "success" },
].map((event, time) => JSON.stringify({ ...event, time }));
const stream = lines.join("\n");

test("child stderr, direct calls and offline replay agree with a paused observer", async () => {
  const memory = createInstallSession("example", () => 0);
  const direct = memory.connect();
  for (const line of lines) direct.line(line);
  direct.close();

  const ipc = createInstallSession("example", () => 0);
  const child = spawn(process.execPath, ["-e", 'process.stderr.write(process.argv[1]);process.stdout.write("product")', stream]);
  const done = once(child, "close");
  const viewer = ipc.viewer();
  viewer.pause();
  let stdout = "";
  child.stdout.on("data", chunk => { stdout += chunk; });
  await consumeProgress(child.stderr, ipc.connect());
  expect((await done)[0]).toBe(0);
  expect(stdout).toBe("product");
  expect(ipc.recording()).toEqual(memory.recording());
  expect(JSON.stringify(ipc.recording())).not.toContain("private");
  expect(viewer.snapshot().position).toBe(0);
  const reader = createJournalReader(ipc.recording(), emptyInstall(), reduceInstall, 3);
  for (let i = 0; i <= lines.length; i++) {
    viewer.seek(i);
    expect(viewer.snapshot().facts).toEqual(reader.at(i));
  }
  viewer.live();
  expect(viewer.snapshot().facts?.incomplete).toBe(false);
  expect(viewer.snapshot().facts).toEqual(memory.viewer().snapshot().facts);
});

test("slow viewers see expiry, the oldest retained checkpoint and return to live", () => {
  const session = createInstallSession("example", () => 0, 3);
  const source = session.connect();
  const a = session.viewer();
  const b = session.viewer();
  source.line(lines[0]!);
  a.pause();
  for (const line of lines.slice(1)) source.line(line);
  expect(a.snapshot()).toMatchObject({ expired: true, oldest: 5, facts: undefined });
  expect(() => session.recording()).toThrow();
  a.seek(5);
  expect(a.snapshot().facts?.attempts.get("cli-1/2:1")?.progress?.value).toBe(15);
  const { records, base } = session.window();
  expect(records).toHaveLength(3);
  expect(records.reduce(reduceInstall, base)).toEqual(b.snapshot().facts!);
  a.live();
  expect(a.snapshot()).toEqual(b.snapshot());
});

test("oversized and malformed frames mark loss and resynchronize across chunk boundaries", async () => {
  const session = createInstallSession("example");
  async function* bytes() {
    const text = [lines[0], "ordinary diagnostic", "x".repeat(500), '{"type":"step-progress",', lines.at(-1)].join("\r\n");
    for (const byte of new TextEncoder().encode(text)) yield Uint8Array.of(byte);
  }
  await consumeProgress(bytes(), session.connect(), 128);
  expect(session.recording().map(record => record.payload.kind)).toEqual(["start", "loss", "loss", "finish"]);
  expect(session.viewer().snapshot().facts?.incomplete).toBe(true);
});

test("independent producer scopes survive disconnect, reconnect and skipped tasks", () => {
  const session = createInstallSession("example");
  const a = session.connect();
  const b = session.connect();
  a.line(lines[0]!);
  b.line(lines[0]!);
  a.close();
  a.close();
  b.line(lines[2]!);
  b.line(JSON.stringify({ type: "task-finished", task, project: "/private/repo", outcome: "skipped", time: 7 }));
  b.line(lines[7]!);
  b.close();
  const c = session.connect();
  c.line(lines[0]!);
  const facts = session.viewer().snapshot().facts!;
  expect(facts.incomplete).toBe(true);
  expect(facts.attempts.get("cli-1/install:1")?.outcome).toBeUndefined();
  expect(facts.attempts.get("cli-2/1:1")?.outcome).toBe("skipped");
  expect(facts.attempts.get("cli-3/install:1")?.outcome).toBeUndefined();
});

test("real cold and warm fixtures retain observed values and skip status", () => {
  const cold = createJournalReader(coldInstall, emptyInstall(), reduceInstall, 8);
  const warm = createJournalReader(warmInstall, emptyInstall(), reduceInstall, 4);
  const concurrent = [...cold.at(24).attempts.values()].filter(a => !a.outcome && a.progress?.unit === "bytes");
  expect(concurrent).toHaveLength(2);
  expect(concurrent[1]).toMatchObject({ inconsistent: true, progress: { value: 26657, total: 6761 } });
  expect(cold.at(50).incomplete).toBe(false);
  expect(warm.at(9).attempts.get("cli-1/1:1")?.outcome).toBe("skipped");
  expect(warm.at(9).attempts.size).toBe(3);
});

test("invalid telemetry before a valid start cannot hide the rest of the install", () => {
  const session = createInstallSession("example");
  const producer = session.connect();
  producer.loss();
  for (const line of lines) producer.line(line);
  producer.close();
  const facts = session.viewer().snapshot().facts!;
  expect(facts.incomplete).toBe(true);
  expect(facts.attempts.get("cli-1/install:1")?.outcome).toBe("passed");
});

test("disconnect and unfinished operations remain explicit even on a successful build", () => {
  const session = createInstallSession("example");
  const producer = session.connect();
  producer.line(lines[0]!);
  producer.line(lines[2]!);
  producer.line(lines[7]!);
  producer.close();
  expect(session.recording().map(event => event.payload.kind)).toEqual(["start", "start", "truncated", "finish"]);
  expect(session.viewer().snapshot().facts?.incomplete).toBe(true);
});
