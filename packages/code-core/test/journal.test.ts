import { expect, test } from "bun:test";
import { createJournalReader } from "../src/journal.js";
import { createInstallJournal, emptyInstall, reduceInstall, type InstallObservation } from "../src/install-journal.js";
import { syntheticMaven } from "../src/fixtures/maven.js";

const records = syntheticMaven();

test("every checkpoint spacing agrees with full replay at all 24 boundaries in reverse", () => {
  expect(records).toHaveLength(23);
  const expected = Array.from({ length: 24 }, (_, i) => records.slice(0, i).reduce(reduceInstall, emptyInstall()));
  for (let interval = 1; interval <= 24; interval++) {
    const reader = createJournalReader(records, emptyInstall(), reduceInstall, interval);
    for (let i = 23; i >= 0; i--) expect(reader.at(i)).toEqual(expected[i]!);
  }
});

test("seeking reduces only the suffix of the closest checkpoint", () => {
  const visits: number[] = [];
  const reader = createJournalReader(records, 0, (n, r) => {
    visits.push(r.position);
    return n + 1;
  }, 5);
  visits.length = 0;
  expect(reader.at(12)).toBe(12);
  expect(visits).toEqual([11, 12]);
  expect(() => reader.at(24)).toThrow();
  expect(() => reader.at(-1)).toThrow();
});

test("110 → 70 → 110 restores concurrent transfers without future facts", () => {
  const cursor = createJournalReader(records, emptyInstall(), reduceInstall, 5).cursor();
  expect(cursor.snapshot().position).toBe(0);
  cursor.seekMs(0);
  expect(cursor.snapshot().position).toBe(1);
  cursor.step(-1);
  expect(cursor.snapshot().facts).toEqual(emptyInstall());
  cursor.seekMs(110);
  const final = cursor.snapshot();
  expect(final.facts.incomplete).toBe(false);
  expect(final.facts.attempts.get("install-1")?.outcome).toBe("passed");
  expect(final.facts.packages).toHaveLength(3);
  cursor.seekMs(70);
  const { facts } = cursor.snapshot();
  expect(facts.attempts.get("guava-1")?.progress).toEqual({ value: 1_500_000, total: 3_000_000, unit: "bytes" });
  expect(facts.attempts.get("maven-1")?.progress).toEqual({ value: 60, total: 100, unit: "percent" });
  expect(facts.attempts.has("verify-1")).toBe(false);
  const active = () => [...cursor.snapshot().facts.attempts.values()]
    .filter(a => !a.outcome && a.parentId === "maven").map(a => a.operationId);
  expect(active()).toEqual(["guava", "gson"]);
  expect(facts.packages).toEqual([]);
  cursor.seekMs(90);
  expect(active()).toEqual([]);
  expect(cursor.snapshot().facts.packages).toEqual([]);
  cursor.seekMs(110);
  expect(cursor.snapshot()).toEqual(final);
});

test("time seek includes all four ties, record stepping crosses them individually", () => {
  const cursor = createJournalReader(records, emptyInstall(), reduceInstall, 4).cursor();
  cursor.seekMs(94.99);
  expect(cursor.snapshot().position).toBe(15);
  for (let i = 1; i <= 4; i++) {
    cursor.step(1);
    const { facts, time, position } = cursor.snapshot();
    expect(time).toBe(0.095);
    expect(position).toBe(15 + i);
    expect(facts.packages).toHaveLength(Math.min(i, 3));
    expect(facts.attempts.get("maven-1")?.resolvedPackages).toBe(i === 4 ? 3 : undefined);
  }
  cursor.step(-1);
  expect(cursor.snapshot().position).toBe(18);
  cursor.seekMs(95);
  expect(cursor.snapshot().position).toBe(19);
});

test("pause, speed, resume within a tie and teardown use only the injected clock", () => {
  let now = 0;
  let frame: (() => void) | undefined;
  const cursor = createJournalReader(records, emptyInstall(), reduceInstall).cursor({
    now: () => now,
    requestFrame: callback => { frame = callback; return 1; },
    cancelFrame: () => { frame = undefined; },
  });
  cursor.play();
  now = 70;
  frame!();
  cursor.pause();
  expect(frame).toBeUndefined();
  now = 700;
  expect(cursor.snapshot().position).toBe(10);
  cursor.seekMs(95);
  cursor.step(-1);
  cursor.setSpeed(2);
  expect(cursor.snapshot().position).toBe(18);
  cursor.play();
  expect(cursor.snapshot().position).toBe(19);
  now += 5;
  frame!();
  expect(cursor.snapshot().position).toBe(22);
  cursor.dispose();
  expect(frame).toBeUndefined();
});

test("empty sessions and ties at the end never restart prematurely", () => {
  for (const length of [0, 1, 19]) {
    const cursor = createJournalReader(records.slice(0, length), emptyInstall(), reduceInstall).cursor();
    cursor.seekMs(110);
    cursor.step(-1);
    cursor.play();
    expect(cursor.snapshot().position).toBe(length);
    expect(cursor.snapshot().playing).toBe(false);
  }
});

test("reject invalid order, mixed sessions and invalid intervals", () => {
  for (const change of [{ position: 4 }, { sessionId: "other" }, { atMs: -1 }, { atMs: NaN }]) {
    expect(() => createJournalReader([records[0]!, { ...records[1]!, ...change }], emptyInstall(), reduceInstall)).toThrow();
  }
  expect(() => createJournalReader(records, emptyInstall(), reduceInstall, 0)).toThrow();
});

const start: InstallObservation = {
  sessionId: "run", producerId: "worker", operationId: "download", attemptId: "first",
  sequence: 1, payload: { kind: "start", label: "Transfer" },
};

test("duplicate delivery is idempotent, conflicting and late events cannot rewrite progress", () => {
  const journal = createInstallJournal("run");
  journal.append(start, 1);
  journal.append(structuredClone(start), 2);
  expect(journal.recording()).toHaveLength(1);
  journal.append({ ...start, sequence: 3, payload: { kind: "progress", value: 5, unit: "bytes" } }, 3);
  journal.append({ ...start, sequence: 2, payload: { kind: "progress", value: 2, unit: "bytes" } }, 4);
  journal.append({ ...start, sequence: 3, payload: { kind: "finish", outcome: "passed" } }, 5);
  expect(journal.recording().map(r => r.diagnostic)).toEqual([undefined, "gap", "late", "conflict"]);
  const facts = journal.recording().reduce(reduceInstall, emptyInstall());
  expect(facts.incomplete).toBe(true);
  expect(facts.attempts.get("first")?.progress).toEqual({ value: 5, unit: "bytes", total: undefined });
  expect(facts.attempts.get("first")?.outcome).toBeUndefined();
});

test("retry identity survives disconnection and old readers remain isolated", () => {
  const journal = createInstallJournal("run");
  journal.append(start, 0);
  journal.append({ ...start, sequence: 2, payload: { kind: "finish", outcome: "failed" } }, 1);
  const old = createJournalReader(journal.recording(), emptyInstall(), reduceInstall);
  const retry = { ...start, producerId: "worker-2", attemptId: "retry" };
  journal.append(retry, 2);
  journal.append({ ...retry, sequence: 2, payload: { kind: "disconnect" } }, 3);
  const facts = journal.recording().reduce(reduceInstall, emptyInstall());
  expect(facts.attempts.get("first")?.outcome).toBe("failed");
  expect(facts.attempts.get("retry")?.outcome).toBeUndefined();
  expect(facts.incomplete).toBe(true);
  expect(old.at(2).incomplete).toBe(false);
  expect(() => old.at(3)).toThrow();
  expect(() => journal.append(start, 1)).toThrow();
  expect(() => journal.append({ ...start, sessionId: "other" }, 4)).toThrow();
});

test("two consumers link to a single physical transfer independently of ownership", () => {
  const journal = createInstallJournal("run");
  journal.append(start, 0);
  let sequence = 1;
  for (const id of ["app", "lib"]) {
    const consumer = { ...start, operationId: id, attemptId: id };
    journal.append({ ...consumer, sequence: ++sequence }, sequence);
    journal.append({ ...consumer, sequence: ++sequence, payload: { kind: "dependency", targetId: "download" } }, sequence);
  }
  const facts = journal.recording().reduce(reduceInstall, emptyInstall());
  expect(facts.dependencies).toEqual([{ from: "app", to: "download" }, { from: "lib", to: "download" }]);
  expect([...facts.attempts.values()].filter(a => a.operationId === "download")).toHaveLength(1);
});

test("capture owns its payload and rejects invalid measurements before assigning a position", () => {
  const journal = createInstallJournal("run");
  journal.append(start, 0);
  const payload = { kind: "progress" as const, unit: "bytes" as const, value: 11, total: 10 };
  const observation = { ...start, sequence: 2, payload };
  expect(() => journal.append(observation, 1)).toThrow();
  payload.value = 5;
  journal.append(observation, 1);
  payload.value = 9;
  const reader = createJournalReader(journal.recording(), emptyInstall(), reduceInstall);
  expect(reader.at(2).attempts.get("first")?.progress?.value).toBe(5);
  expect(reader.at(2).incomplete).toBe(false);
});
