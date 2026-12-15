import { syntheticMaven } from "@elide-dev/code-core/fixtures/maven";
import type { RunTimelineProps } from "../../components/run-timeline";
import type { SessionRecord, SessionReplayProps } from "../../components/session-replay";
import type { WorkflowDiagramProps } from "../../components/workflow-diagram";
import type { RunStep } from "../../lib/run";

const status = { passed: "Passed", failed: "Failed", blocked: "Blocked", missing: "No telemetry", blockedBy: "Blocked by" };
const steps: RunStep[] = [
  { id: "build", label: "Build", status: "passed", attempts: [{
    id: "build-1", label: "Compile", status: "passed", intervals: [
      { phase: "queue", startMs: 0, endMs: 50 }, { phase: "work", startMs: 50, endMs: 300 },
      { phase: "approval", startMs: 300, endMs: 400 },
    ],
  }] },
  { id: "a", label: "Shard A", status: "passed", attempts: [{
    id: "a-1", label: "Parser tests", status: "passed", intervals: [{ phase: "work", startMs: 400, endMs: 1400 }],
  }] },
  { id: "b", label: "Shard B", status: "failed", attempts: [
    { id: "b-1", label: "Runtime tests", status: "failed", detail: "namespace.js · expected false, received true",
      log: "FAIL namespace.js (strict)\nAssertionError at line 31\nExpected false, received true.",
      link: { label: "Original result", href: "./examples/build-813.html#b-1" },
      intervals: [{ phase: "queue", startMs: 400, endMs: 450 }, { phase: "work", startMs: 450, endMs: 800 }] },
    { id: "b-2", label: "Retry 1", status: "failed", detail: "Same assertion failed on retry",
      log: "RETRY namespace.js (strict)\nAssertionError at line 31",
      link: { label: "Retry result", href: "./examples/build-813.html#b-2" },
      intervals: [{ phase: "queue", startMs: 800, endMs: 820 }, { phase: "work", startMs: 820, endMs: 1400 }] },
  ] },
  { id: "join", label: "Join", status: "blocked", attempts: [], blockedBy: "b" },
  { id: "gate", label: "Publish", status: "blocked", attempts: [], blockedBy: "join" },
];

export const timeline: RunTimelineProps = {
  durationMs: 1400, steps,
  labels: { status, queue: "Queued", work: "Work", approval: "Approval", elapsed: "Elapsed", workers: "Worker time",
    cursor: "Cursor", inspect: "Open log", back: "Back to attempt", empty: "No recorded steps" },
  metric: { label: "Shard B · checks passed", sample: { value: 998, at: 1797098401400 }, limit: 1000, unit: "checks",
    now: 1797098401400, staleAfter: 60000, state: "idle",
    labels: { active: "Running", idle: "Stopped", delayed: "Delayed", disconnected: "Disconnected", missing: "Missing",
      stale: "Stale", lastKnown: "Last known" } },
};

export const workflow: WorkflowDiagramProps = {
  nodes: [
    { step: steps[0]!, column: 0, row: 1 },
    { step: steps[1]!, column: 1, row: 0 },
    { step: steps[2]!, column: 1, row: 2 },
    { step: steps[3]!, column: 2, row: 1 },
    { step: steps[4]!, column: 3, row: 1 },
  ],
  edges: [
    { id: "a-start", from: "build", to: "a", relation: "handoff" },
    { id: "b-start", from: "build", to: "b", relation: "handoff" },
    { id: "a-out", from: "a", to: "join", relation: "flow", rate: "12 MiB/s" },
    { id: "b-out", from: "b", to: "join", relation: "dependency" },
    { id: "release", from: "join", to: "gate", relation: "dependency" },
  ],
  events: [
    { id: "1", edgeId: "a-start", text: "Parser tests assigned" },
    { id: "2", edgeId: "b-start", text: "Runtime tests assigned" },
    { id: "3", edgeId: "b-out", text: "Runtime assertion failed" },
    { id: "4", edgeId: "b-start", text: "Retry assigned" },
    { id: "5", edgeId: "a-out", text: "Parser results received" },
    { id: "6", edgeId: "b-out", text: "Retry failed" },
    { id: "7", edgeId: "release", text: "Publication blocked" },
  ],
  labels: { status, steps: "Run steps", dependency: "Dependency", handoff: "Handoff", flow: "Flow",
    events: "Events", path: "Blocking path", empty: "No steps" },
};

export const incomplete: WorkflowDiagramProps = {
  ...workflow,
  nodes: [...workflow.nodes, { column: 1, row: 1, step: { id: "c", label: "Shard C", status: "missing", attempts: [] } }],
  edges: [...workflow.edges, { id: "c-out", from: "c", to: "join", relation: "flow" }],
};

const manifest = { path: "elide.pkl", revision: "7a2e6c", startLine: 12, code: 'maven("com.google.guava:guava:33.4.0-jre")' };

// Project the synthetic #79 recording into the existing transcript API.
// Captions and source excerpts belong to this story, never to the reducer.
const results: Record<string, string> = {
  gson: "Gson received", guava: "Guava received", maven: "Resolution complete", verify: "Checksums match",
};
const count = new Intl.NumberFormat("en-US");
const journal = syntheticMaven().map<SessionRecord>(({ position, atMs, operationId, payload }) => {
  const event = { id: String(position).padStart(2, "0"), atMs };
  const call = { ...event, callId: operationId };
  switch (payload.kind) {
    case "start":
      if (operationId === "install") return { ...event, kind: "message", text: "elide install" };
      return { ...call, kind: "call", text: payload.label, ...(operationId === "guava" && { source: manifest }) };
    case "cache":
      return { ...event, kind: "message", text: payload.state === "cold" ? "Cold cache" : "Warm cache" };
    case "progress": {
      const { value, total, unit } = payload;
      if (unit === "percent") return { ...call, kind: "progress", text: `${value}%` };
      const amount = total === undefined ? count.format(value) : `${count.format(value)} / ${count.format(total)}`;
      const percent = total ? value * 100 / total : undefined;
      const detail = percent !== undefined && percent < 100 && Number.isInteger(percent) ? ` · ${percent}%` : "";
      return { ...call, kind: "progress", text: `${amount} ${unit}${detail}` };
    }
    case "finish":
      if (payload.outcome === "failed") return { ...call, kind: "error", text: `${operationId} failed` };
      if (operationId === "install") return { ...event, kind: "message", text: "Install complete" };
      return { ...call, kind: "result", text: results[operationId] ?? operationId };
    case "transfersComplete":
      return { ...call, kind: "progress", text: "Transfers complete" };
    case "package":
      return { ...event, kind: "message", text: `Package · ${payload.coordinate}` };
    case "summary":
      return { ...event, kind: "message", text: `${payload.packages} packages resolved` };
    default:
      throw new Error(`Unexpected Maven fixture event ${payload.kind}`);
  }
});

export const session: SessionReplayProps = {
  sessionId: "cold-cache", records: journal,
  labels: { call: "Call", partial: "Partial call", progress: "Progress", result: "Result", error: "Error", message: "Event",
    missingCall: "Call unavailable", missingResult: "No result recorded", previous: "Previous event", next: "Next event",
    failure: "First failure", empty: "No events", transcript: "Recorded transcript" },
};

export const interrupted: SessionReplayProps = {
  ...session, sessionId: "interrupted", records: [
    { id: "01", atMs: 0, kind: "call", callId: "a", text: "Resolve guava", source: manifest },
    { id: "02", atMs: 200, kind: "call", callId: "b", text: "Resolve gson" },
    { id: "03", atMs: 800, kind: "result", callId: "b", text: "Gson resolved" },
    { id: "04", atMs: 1200, kind: "error", callId: "a", text: "Checksum mismatch" },
    { id: "05", atMs: 1200, kind: "partial", callId: "retry", text: "Retry download…" },
    { id: "06", atMs: 1300, kind: "message", text: "Worker disconnected" },
  ],
};
