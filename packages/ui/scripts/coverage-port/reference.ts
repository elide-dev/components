import { create, fromBinary, toBinary } from "@bufbuild/protobuf";
import { activateCoverage, coverageReport, lineCoverage, type CoverageViewer } from "../../../code-core/src/coverage";
import {
  CoverageRequestSchema, CoverageResponseSchema, Measurement_Kind as Kind, type View,
} from "../../src/contracts/gen/elide/surfaces/v1/coverage_pb";

function measure(m: ReturnType<typeof lineCoverage>) {
  if (m.kind !== "value") return { kind: m.kind === "empty" ? Kind.EMPTY : Kind.MISSING };
  return {
    kind: Kind.VALUE, covered: BigInt(m.covered), total: BigInt(m.total),
    missed: BigInt(m.missed), fraction: m.fraction,
  };
}

/** Reference adapter only. A trace is one bounded batch, with no callback execution. */
export function reference(bytes: Uint8Array): Uint8Array {
  if (bytes.length > 65536) throw new RangeError("Request too large");
  const request = fromBinary(CoverageRequestSchema, bytes);
  const { reportId, directory, actions, controlled, selectedPath } = request;
  if (request.version !== 1 || !reportId || actions.length > 32 || request.files.length > 256
    || (directory && !directory.endsWith("/"))) throw new RangeError("Unsupported coverage request");
  const paths = new Set<string>();
  const files = request.files.map(({ path, covered, total }) => {
    if (!path || path.endsWith("/") || paths.has(path)) throw new RangeError("Invalid file path");
    paths.add(path);
    return { path, covered: covered ?? null, total: total ?? null };
  });
  let viewer: CoverageViewer = { directory, localPath: selectedPath ?? null };
  function snapshot(effect?: View["effect"]) {
    const report = coverageReport(files, viewer.directory);
    if (!Number.isSafeInteger(report.total)) throw new RangeError("Unsafe aggregate");
    return {
      prefix: report.prefix, selectedPath: viewer.localPath ?? undefined, effect,
      rows: report.rows.map(row => ({ path: row.path, measurement: measure(row.measurement) })),
      groups: report.groups.map(g => ({ path: g.path, measurement: measure(lineCoverage(g.covered, g.total)) })),
      summary: measure(report.summary), missing: report.missing, partial: report.partial,
    };
  }
  const views = [snapshot()];
  for (const action of actions) {
    if (action.path === undefined || !action.reportId) throw new RangeError("Incomplete activation");
    const change = action.reportId === reportId
      ? activateCoverage(coverageReport(files, viewer.directory), viewer, action.path, controlled) : undefined;
    if (change) viewer = change.viewer;
    views.push(snapshot(change?.focus ? { case: "focusTrail", value: true }
      : change?.select !== undefined ? { case: "selectPath", value: change.select } : undefined));
  }
  return toBinary(CoverageResponseSchema, create(CoverageResponseSchema, { views }));
}
