import { createInstallJournal, type InstallObservation } from "./install-journal.js";

type Payload = InstallObservation["payload"];
const numeric = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

/** One connection per CLI invocation. Do not persist free text, paths, project
 * names or private coordinates. Sequence numbers belong to the adapter since
 * the CLI stream does not supply them. */
export function createProgressProducer(sessionId: string, producerId: string,
  send: (observation: InstallObservation) => void) {
  let sequence = 0;
  let started = false;
  let starts = 0;
  let ended = false;
  let closed = false;
  let tasks: number | undefined;
  const operations = new Map<string, { id: string; attempt: string; total?: number | undefined; bytes: boolean }>();
  const root = { id: producerId + "/install", attempt: producerId + "/install:1" };
  const attempts = new Map<string, { id: string; count: number }>();
  function emit(payload: Payload, op = root, sourceMs?: number) {
    if (closed) throw new Error("Producer closed");
    send({ sessionId, producerId, sequence: ++sequence, operationId: op.id, attemptId: op.attempt,
      ...(sourceMs === undefined ? {} : { sourceMs }), payload });
  }

  /** Non-progress stderr belongs to the caller. */
  function line(input: string): boolean {
    let raw: unknown;
    try { raw = JSON.parse(input); } catch { return false; }
    if (!raw || typeof raw !== "object" || !("type" in raw) || typeof raw.type !== "string") return false;
    const event = raw as Record<string, unknown>;
    const time = event["time"];
    const type = raw.type;
    if (!/^(build|task|step)-/.test(type) || !numeric(time)) return false;
    const loss = () => { emit({ kind: "loss" }, root, time); return true; };
    if (ended) return loss();
    if (type === "build-started") {
      if (started) return loss();
      started = true;
      emit({ kind: "start", label: "Install" }, root, time);
    } else if (!started) return loss();
    else if (type === "build-configured" || type === "build-progress") {
      if (type === "build-configured") {
        if (!numeric(event["totalTasks"])) return loss();
        tasks = event["totalTasks"];
      }
      const value = type === "build-configured" ? 0 : event["completedTasks"];
      if (!numeric(value) || (tasks !== undefined && value > tasks)) return loss();
      emit({ kind: "progress", unit: "tasks", value, total: tasks }, root, time);
    } else if (type === "build-finished") {
      if (event["outcome"] !== "success" && event["outcome"] !== "failure") return loss();
      if (operations.size) emit({ kind: "truncated" }, root, time);
      emit({ kind: "finish", outcome: event["outcome"] === "success" ? "passed" : "failed" }, root, time);
      ended = true;
    } else {
      const step = type.startsWith("step-");
      if (typeof event["task"] !== "string" || (step && typeof event["step"] !== "string")
        || (event["project"] !== undefined && typeof event["project"] !== "string")) return loss();
      if ([event["task"], event["project"], event["step"]].some(field => typeof field === "string" && field.length > 1024)) return loss();
      if (event["total"] !== undefined && !numeric(event["total"])) return loss();
      const taskKey = JSON.stringify([event["project"], event["task"]]);
      const key = step ? JSON.stringify([event["project"], event["task"], event["step"]]) : taskKey;
      const current = operations.get(key);
      if (type === "task-started" || type === "step-started") {
        const parent = step ? operations.get(taskKey) : root;
        // Bound the checkpoint as well as the record window for large builds.
        if (current || !parent || starts >= 4096) return loss();
        starts++;
        const attempt = attempts.get(key) ?? { id: producerId + "/" + (attempts.size + 1), count: 0 };
        attempts.set(key, attempt);
        attempt.count++;
        const id = attempt.id;
        const maven = event["task"] === "maven-dependencies";
        const bytes = step && maven && typeof event["message"] === "string" && event["message"].startsWith("Fetch ");
        const label = step ? (bytes ? "Maven transfer" : maven ? "Resolver step" : "Step")
          : maven ? "Maven dependencies" : event["task"] === "write-classpath-files" ? "Write classpath" : "Task";
        const op = { id, attempt: id + ":" + attempt.count, bytes, total: numeric(event["total"]) ? event["total"] : undefined };
        operations.set(key, op);
        emit({ kind: "start", label, parentId: parent.id }, op, time);
      } else if (!current) return loss();
      else if (type === "step-progress" || type === "task-progress") {
        const value = event["progress"];
        const total = numeric(event["total"]) ? event["total"] : current.total;
        const unit = current.bytes ? "bytes" : "units";
        current.total = total;
        if (value === undefined) emit({ kind: "activity" }, current, time);
        else if (!numeric(value)) return loss();
        else if (total !== undefined && value > total) emit({ kind: "inconsistent", unit, value, total }, current, time);
        else emit({ kind: "progress", value, total, unit }, current, time);
      } else if (type === "step-finished" || type === "task-finished") {
        const outcome = step ? "ended" : event["outcome"] === "success" ? "passed"
          : event["outcome"] === "failure" ? "failed" : event["outcome"] === "skipped" ? "skipped" : undefined;
        if (!outcome) return loss();
        emit({ kind: "finish", outcome }, current, time);
        operations.delete(key);
      } else return loss();
    }
    return true;
  }
  return {
    line,
    loss: () => emit({ kind: "loss" }),
    close() {
      if (!closed && !ended) emit({ kind: "disconnect" });
      closed = true;
    },
  };
}

/** Consume a dedicated JSON progress pipe. Pulling the next chunk only after
 * admission provides backpressure. Drop oversized frames through the next LF. */
export async function consumeProgress(
  chunks: AsyncIterable<Uint8Array>,
  producer: ReturnType<typeof createProgressProducer>,
  limit = 64 * 1024,
) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError("Invalid frame size");
  const frame = new Uint8Array(limit);
  const decoder = new TextDecoder();
  let size = 0;
  let dropping = false;
  function flush() {
    if (!dropping && size) {
      const text = decoder.decode(frame.subarray(0, size));
      if (!producer.line(text) && /^\s*\{.*"type"\s*:\s*"(build|task|step)-/.test(text)) producer.loss();
    }
    size = 0;
    dropping = false;
  }
  try {
    for await (const chunk of chunks) {
      for (const byte of chunk) {
        if (byte === 10) flush();
        else if (!dropping && size === limit) {
          producer.loss();
          dropping = true;
        } else if (!dropping) frame[size++] = byte;
      }
    }
    flush();
  } finally {
    producer.close();
  }
}

/** The coordinator allocates fresh scopes, including on reconnect. Observers
 * pull from independent viewers so paint speed never controls capture. */
export function createInstallSession(sessionId: string, now = () => performance.now(), capacity = 4096) {
  const journal = createInstallJournal(sessionId, capacity);
  const origin = now();
  let next = 0;
  function connect() {
    return createProgressProducer(sessionId, "cli-" + ++next, observation =>
      journal.append(observation, Math.floor(now() - origin)));
  }
  return { connect, viewer: journal.viewer, window: journal.window, recording: journal.recording };
}
