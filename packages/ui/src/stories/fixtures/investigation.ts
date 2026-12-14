import type { DependencyPathViewerProps } from "../../components/dependency-path-viewer";
import type { SchemaFieldInspectorProps } from "../../components/schema-field-inspector";
import type { EvidenceHandoffProps } from "../../components/evidence-handoff";
import type { PatchViewerProps } from "../../components/patch-viewer";
import type { ProfileFlameGraphProps } from "../../components/profile-flame-graph";
import type { ReviewObservation, ReviewProposal } from "../../lib/review";
import { gson } from "./engineering";
import { digest, suite } from "./test262";

const href = (id: string) => "./examples/review.html#" + id;

export const dependencies: DependencyPathViewerProps = {
  initialId: "gson",
  nodes: [
    { id: "gson", label: "gson", version: "2.13.1", coordinate: gson },
    { id: "codec", label: "report-codec", version: "3.2" },
    { id: "tools", label: "build-tools", version: "1.4" },
    { id: "root", label: "console", version: "2.0", root: true },
  ],
  edges: [
    { id: "codec-gson", from: "codec", to: "gson", requested: "[2.13,2.14)", reason: "Pinned by the platform",
      manifest: { label: "Manifest", href: href("codec-L8") }, lock: { label: "Lock entry", href: href("gson-lock") } },
    { id: "tools-gson", from: "tools", to: "gson", requested: "2.12.1",
      manifest: { label: "Manifest", href: href("tools-L4") }, lock: { label: "Lock entry", href: href("gson-lock") } },
    { id: "application", from: "root", to: "codec", requested: "3.2", reason: "Exact request" },
    { id: "tools", from: "root", to: "tools", requested: "1.4", reason: "Exact request" },
    { id: "plugin", from: "gson", to: "tools", requested: "1.4", reason: "Illustrative plugin cycle" },
  ],
  labels: { search: "Search packages", paths: "Dependents", direct: "Direct", transitive: "Transitive", root: "Root",
    cycle: "Cycle", unknown: "Reason unknown", back: "Back", empty: "No results", requested: "Requested", selected: "Selected" },
};

// SparklineProps from trend.proto, followed by a hypothetical breaking revision.
const values = { number: 1, name: "values", type: "ChartValue[]", reference: "ChartValue", valueJson: '[{"value":0},{}]' };
const label = { number: 2, name: "label", type: "string", valueJson: '"Startup"' };
const reference = { number: 3, name: "reference", type: "double", defaultJson: "0" };
const variant = { number: 4, name: "variant", type: "SparklineVariant", choices: ["line", "area", "bar"] };
const point = { id: "ChartValue", example: "First reading", fields: [{ number: 1, name: "value", type: "double", valueJson: "0", defaultJson: "0" }] };
export const schemas: SchemaFieldInspectorProps = {
  before: { revision: "v1", messages: [
    { id: "SparklineProps", example: "Startup", fields: [values, label, reference, variant, { number: 5, name: "className", type: "string", valueJson: '"w-32"' }] },
    point,
  ] },
  after: { revision: "v2", messages: [
    { id: "SparklineProps", example: "Startup · migrated", fields: [
      values, { ...label, type: "string[]", valueJson: '["Startup"]' }, { ...reference, valueJson: "0" }, variant,
    ] }, point,
  ] },
  labels: { message: "Message", field: "Field", present: "Explicit", absent: "Absent", defaultValue: "Default",
    changed: "Changed", removed: "Removed", added: "Added", preview: "Serialized example", missing: "Unavailable", choices: "Choices" },
};

// Recorded Test262 failure from #94. All candidate revisions, hunks and reruns below are illustrative.
const caseId = "test/language/expressions/dynamic-import/namespace/default-property-not-set-own.js";
export const proposal: ReviewProposal = {
  id: "review-31", base: "base-81", artifact: "image-82",
  origin: { run: digest + "/" + suite, artifact: digest, caseId, mode: "strict", environment: "linux-x64", parameters: "{}",
    source: { repository: "tc39/test262", revision: suite, path: caseId, start: 31, end: 31 } },
  candidate: { repository: "elide-dev/elide", revision: "head-82", path: "runtime/namespace.ts", start: 18, end: 19 },
};
const review = { proposed: "Proposed fix", failed: "Failed", verified: "Verified", unverified: "Unverified" };
const excerpt = "if (hasDefault) {\n  exposeDefault(ns); }";
export const patch: PatchViewerProps = {
  proposal, labels: { ...review, unified: "Unified", split: "Split", context: "Context", base: "Base", head: "Head",
    previous: "Previous", next: "Next", missing: "Range unavailable" },
  files: [
    { path: proposal.candidate.path, previousPath: "runtime/exports.ts", hunks: [
      { id: "exports", label: "@@ -17,3 +17,4 @@ linkModule", rows: [
        { context: true, base: { start: 17, end: 17, text: "const ns = createNamespace();" }, head: { start: 17, end: 17, text: "const ns = createNamespace();" } },
        { base: { start: 18, end: 18, text: "exposeDefault(ns);", href: href("base-81-L18") },
          head: { start: 18, end: 19, text: excerpt, href: href("head-82-L18-L19") } },
        { context: true, base: { start: 19, end: 19, text: "return ns;" }, head: { start: 20, end: 20, text: "return ns;" } },
      ] },
    ] },
    { path: "runtime/loader.ts", hunks: [{ id: "loader", label: "@@ -41 +40,0 @@ load", rows: [
      { base: { start: 41, end: 41, text: "installFallback(ns);", href: href("base-81-L41") } },
    ] }] },
  ],
};

export const matching: ReviewObservation = {
  proposalId: proposal.id, run: "rerun-03", artifact: proposal.artifact, builtFrom: proposal.candidate.revision,
  caseId, mode: "strict", suiteRevision: suite, environment: "linux-x64", parameters: "{}", outcome: "passed",
};
export const handoff: EvidenceHandoffProps = {
  request: { proposal, question: "Does the proposed fix pass the strict Test262 case?",
    constraints: ["Keep the suite revision and Linux x64 environment pinned.", "Verify the candidate image before running."], excerpt },
  observations: [
    { ...matching, mode: "default", run: "rerun-01" },
    { ...matching, artifact: "image-81", builtFrom: proposal.base, run: "rerun-02" },
    matching,
  ],
  labels: { ...review, include: "Include reviewed excerpt", preview: "Preview JSON", approve: "Open approved copy",
    constraints: "Constraints", reruns: "Reruns", expired: "Reference expired", denied: "Access denied", mismatch: "Different request or run",
    wrongBuild: "Different build", wrongCase: "Different case or environment", missing: "Incomplete evidence" },
};

export const profile: ProfileFlameGraphProps = {
  unit: "ms",
  frames: [
    { id: "main", name: "main" }, { id: "load", name: "load" },
    { id: "parse", name: "parse", source: { label: "Parser source", href: href("parser-L12") } },
    { id: "token", name: "tokenize" },
    { id: "read", name: "read", span: { label: "Read span", href: href("span-b2") } },
    { id: "link", name: "link" }, { id: "emit", name: "emit" },
  ],
  samples: [
    { stack: ["main", "load", "parse", "parse", "token"], weight: 21 },
    { stack: ["main", "load", "parse", "parse"], weight: 11 },
    { stack: ["main", "load", "parse"], weight: 13 },
    { stack: ["main", "load", "read"], weight: 15 },
    { stack: ["main", "link", "emit"], weight: 17 },
    { stack: ["main", "link"], weight: 8 },
    { stack: ["main", "0xff"], weight: 10 },
    { stack: [], weight: 5 },
  ],
  labels: { total: "Total CPU", frame: "Call path", self: "Self", inclusive: "Inclusive", unknown: "Unknown",
    callers: "Callers", callees: "Callees", zoom: "Zoom to frame", reset: "Reset", empty: "No samples" },
};
