import type { JournalRecord } from "./journal.js";

type Progress = { readonly value: number; readonly total?: number | undefined; readonly unit: "bytes" | "percent" | "packages" | "tasks" | "units" };
type Payload =
  | { kind: "start"; parentId?: string; label: string }
  | ({ kind: "progress" } & Progress)
  | { kind: "finish"; outcome: "passed" | "failed" | "skipped" | "ended" }
  | { kind: "dependency"; targetId: string }
  | { kind: "activity" }
  | { kind: "inconsistent"; value: number; total: number; unit: Progress["unit"] }
  | { kind: "cache"; state: "cold" | "warm" }
  | { kind: "transfersComplete" }
  | { kind: "summary"; packages: number }
  | { kind: "package"; coordinate: string }
  | { kind: "disconnect" | "loss" | "truncated" };

export interface InstallObservation {
  readonly sessionId: string;
  readonly producerId: string;
  /** Starts at one for each producer instance. */
  readonly sequence: number;
  readonly operationId: string;
  readonly attemptId: string;
  readonly sourceMs?: number;
  readonly payload: Readonly<Payload>;
}

export interface InstallRecord extends JournalRecord, InstallObservation {
  readonly diagnostic?: "gap" | "conflict" | "late" | undefined;
}

function sameFields(a: object, b: object) {
  return Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) && Reflect.get(b, key) === value);
}

/** Positions stay absolute as the retained window moves. The base is the
 * checkpoint immediately before the first retained record. */
export function createInstallJournal(sessionId: string, capacity = 4096) {
  if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError("Invalid retention limit");
  let base = emptyInstall();
  let head = base;
  let position = 0;
  const producers = new Map<string, Map<number, InstallObservation>>();
  const latest = new Map<string, number>();
  const records: InstallRecord[] = [];

  function append(input: InstallObservation, atMs: number) {
    const { producerId, sequence, payload } = input;
    if (!sessionId || input.sessionId !== sessionId || !producerId || !input.operationId || !input.attemptId
      || !Number.isSafeInteger(sequence) || sequence < 1 || !Number.isFinite(atMs)
      || atMs < (records.at(-1)?.atMs ?? 0)) throw new RangeError("Invalid observation or ingestion time");
    if (payload.kind === "progress" && (!Number.isFinite(payload.value) || payload.value < 0
      || (payload.total !== undefined && (!Number.isFinite(payload.total) || payload.total < payload.value)))) {
      throw new RangeError("Invalid progress");
    }
    const seen = producers.get(producerId) ?? new Map<number, InstallObservation>();
    const previous = seen.get(sequence);
    const last = latest.get(producerId) ?? 0;
    const { payload: data, ...identity } = input;
    const observation = Object.freeze({ ...identity, payload: Object.freeze({ ...data }) });
    let diagnostic: InstallRecord["diagnostic"];
    if (previous) {
      const { payload: old, ...prior } = previous;
      if (sameFields(prior, identity) && sameFields(old, data)) return;
      diagnostic = "conflict";
    } else {
      if (sequence <= last) diagnostic = "late";
      else if (sequence > last + 1) diagnostic = "gap";
      seen.set(sequence, observation);
      producers.set(producerId, seen);
      latest.set(producerId, Math.max(last, sequence));
    }
    const record = Object.freeze({ ...observation, atMs, position: ++position, diagnostic });
    records.push(record);
    head = reduceInstall(head, record);
    if (records.length > capacity) {
      const expired = records.shift()!;
      base = reduceInstall(base, expired);
      if (expired.diagnostic !== "conflict") producers.get(expired.producerId)?.delete(expired.sequence);
    }
    return record;
  }

  function viewer() {
    let pinned: number | undefined;
    function seek(target: number) {
      if (!Number.isSafeInteger(target) || target < 0 || target > position) throw new RangeError("Invalid position");
      pinned = target;
    }
    function snapshot() {
      const oldest = position - records.length;
      const target = pinned ?? position;
      const facts = target < oldest ? undefined : target === position ? head
        : records.slice(0, target - oldest).reduce(reduceInstall, base);
      return { position: target, oldest, latest: position, live: pinned === undefined, expired: !facts, facts };
    }
    return { snapshot, seek, pause: () => seek(position), live: () => { pinned = undefined; } };
  }

  return {
    append, viewer,
    window: () => ({ base, position: position - records.length, records: records.slice() }),
    recording(): readonly InstallRecord[] {
      if (position > records.length) throw new RangeError("History expired, use window() with its checkpoint");
      return records.slice();
    },
  };
}

interface Attempt {
  readonly operationId: string;
  readonly label: string;
  readonly parentId?: string | undefined;
  readonly progress?: Progress;
  readonly inconsistent?: boolean;
  readonly transfersComplete?: boolean;
  readonly resolvedPackages?: number;
  readonly outcome?: "passed" | "failed" | "skipped" | "ended";
}

export interface InstallFacts {
  /** Attempt IDs are unique within a session. Dependencies reference logical operations. */
  readonly attempts: ReadonlyMap<string, Attempt>;
  readonly dependencies: readonly { from: string; to: string }[];
  readonly packages: readonly string[];
  readonly cache?: "cold" | "warm";
  readonly incomplete: boolean;
}

export function emptyInstall(): InstallFacts {
  return { attempts: new Map(), dependencies: [], packages: [], incomplete: false };
}

export function reduceInstall(facts: InstallFacts, record: InstallRecord): InstallFacts {
  const { operationId, attemptId, payload, diagnostic } = record;
  if (diagnostic === "conflict" || diagnostic === "late") return { ...facts, incomplete: true };
  if (diagnostic === "gap") facts = { ...facts, incomplete: true };
  const current = facts.attempts.get(attemptId);
  const invalid = () => ({ ...facts, incomplete: true });
  const save = (attempt: Attempt) => ({ ...facts, attempts: new Map(facts.attempts).set(attemptId, attempt) });

  if (payload.kind === "start") {
    return current ? invalid() : save({ operationId, parentId: payload.parentId, label: payload.label });
  }
  if (!current || current.operationId !== operationId || current.outcome) return invalid();
  switch (payload.kind) {
    case "activity":
      return facts;
    case "inconsistent":
    case "progress": {
      const { value, total, unit } = payload;
      return save({ ...current, inconsistent: payload.kind === "inconsistent", progress: { value, total, unit } });
    }
    case "finish":
      return save({ ...current, outcome: payload.outcome });
    case "dependency":
      return { ...facts, dependencies: [...facts.dependencies, { from: operationId, to: payload.targetId }] };
    case "cache":
      return { ...facts, cache: payload.state };
    case "transfersComplete":
      return save({ ...current, transfersComplete: true });
    case "summary":
      return save({ ...current, resolvedPackages: payload.packages });
    case "package":
      return { ...facts, packages: [...facts.packages, payload.coordinate] };
    case "loss":
    case "disconnect":
    case "truncated":
      return invalid();
  }
}
