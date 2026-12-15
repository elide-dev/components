import { expect, test } from "bun:test";
import { activateCoverage, coverageReport, lineCoverage } from "../src/coverage.js";
import { compilerCases, compilerFiles, modeCases } from "../src/fixtures/reports.js";
import { updateInspection } from "../src/investigation.js";
import { testGroups, testPage, testViewer, updateTestViewer } from "../src/test-report.js";

test("coverage sums line counts, ranks misses and retains exact ranges through serialization", () => {
  const report = coverageReport(compilerFiles);
  expect(report.summary).toEqual({
    kind: "value", role: "meter", unit: "lines", covered: 184, total: 200, fraction: 0.92, missed: 16,
  });
  expect(report.rows.map(row => row.path)).toEqual(["resolve.ts", "parser.ts", "cache.ts"]);
  expect(report.rows[0]!.measurement).toMatchObject({ covered: 63, total: 75, fraction: 0.84 });
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  expect(compilerFiles[0]!.path).toBe("parser.ts");
});

test("missing, empty, partial and measured zero stay distinct", () => {
  const empty = { path: "types.d.ts", covered: 0, total: 0 };
  const absent = { path: "generated", covered: null, total: null };
  expect(coverageReport([]).summary.kind).toBe("missing");
  expect(coverageReport([empty]).summary.kind).toBe("empty");
  expect(coverageReport([empty, absent]).summary.kind).toBe("missing");
  for (const n of [-1, 12.2, Infinity, NaN, 51]) expect(lineCoverage(n, 50).kind).toBe("missing");
  const report = coverageReport([empty, absent, { path: "a", covered: 0, total: 12 }]);
  expect(report.partial).toBe(true);
  expect(report.summary).toMatchObject({ kind: "value", fraction: 0, missed: 12 });
  expect(report.groups).toEqual([{ path: "a", covered: 0, total: 12 }]);
  expect(report.rows).toHaveLength(3);
});

test("drill, select and return preserve logical paths and reject stale rows", () => {
  const path = "مشروع/" + "long/".repeat(40) + "resolve.ts";
  const files = [{ path, covered: 2, total: 3 }, ...compilerFiles];
  const viewer = { directory: "", localPath: null };
  const root = coverageReport(files);
  const drill = activateCoverage(root, viewer, "مشروع/", false)!;
  expect(drill.focus).toBe("trail");
  expect(drill.select).toBeUndefined();
  const folder = coverageReport(files, drill.viewer.directory);
  expect(folder.groups[0]!.path).toBe("مشروع/long/");
  expect(activateCoverage(folder, drill.viewer, "resolve.ts", false)).toBeUndefined();
  const controlled = activateCoverage(folder, drill.viewer, path, true)!;
  expect(controlled.viewer.localPath).toBeNull();
  expect(controlled.select).toBe(path);
  const local = activateCoverage(folder, drill.viewer, path, false)!;
  expect(activateCoverage(folder, local.viewer, "", false)?.viewer).toEqual({ directory: "", localPath: path });
  expect(coverageReport(compilerFiles, drill.viewer.directory).prefix).toBe("");
});

test("filter four results to one failure and back without losing the selected ID", () => {
  const groups = testGroups(compilerCases);
  const initial = testViewer(groups, "errored");
  expect(testPage(groups, initial).visible).toHaveLength(4);
  const failed = updateTestViewer(initial, testPage(groups, initial), { kind: "filter", filter: "failed" }).viewer;
  const page = testPage(groups, failed);
  expect(page.visible.map(row => row.id)).toEqual(["local"]);
  expect(updateTestViewer(failed, page, { kind: "select", id: "cached" }).select).toBeUndefined();
  const selected = updateTestViewer(failed, page, { kind: "select", id: "local" });
  expect(selected.select).toBe("local");
  const all = updateTestViewer(selected.viewer, page, { kind: "filter", filter: "all" }).viewer;
  expect(testPage(groups, all).selected).toBe("local");
  expect(testPage(groups, all).visible).toHaveLength(4);
});

test("cursor movement, selection and reveal stay independent across pages", () => {
  const groups = testGroups([...Array.from({ length: 64 }, (_, i) => ({ ...compilerCases[0]!, id: String(i) })), ...modeCases]);
  const viewer = testViewer(groups, "failed");
  const page = testPage(groups, viewer, null);
  const preview = updateTestViewer(viewer, page, { kind: "move", from: "local:strict", to: -1 });
  expect(preview.focus).toBe("local:default");
  expect(preview.select).toBeUndefined();
  const change = updateTestViewer(preview.viewer, page, { kind: "select", id: "local:default" });
  expect(change.select).toBe("local:default");
  expect(change.viewer.localId).toBeNull();
  const hidden = updateTestViewer(change.viewer, page, { kind: "filter", filter: "passed" }).viewer;
  const reveal = updateTestViewer(hidden, testPage(groups, hidden, change.select), { kind: "reveal" });
  const all = testPage(groups, reveal.viewer, change.select);
  expect(all.current).toBe(1);
  expect(all.active?.id).toBe("local:default");
  expect(all.hiddenIndex).toBe(-1);
});

test("opening source pins one revision and returning restores the exact origin once", () => {
  for (const id of ["resolve.ts", "local:strict", "local:default"]) {
    const path = id === "resolve.ts" ? id : "resolve.test.ts";
    const source = { path, revision: "fixture-v1", marks: [{ id: "a" }, { id: "b" }] };
    const origin = { reportId: "run-1", id };
    const report = { reportId: origin.reportId, sources: new Map([[id, source]]) };
    const open = { kind: "open", origin } as const;
    const first = updateInspection(report, null, open);
    expect(first.effect).toEqual({ kind: "reveal", target: { ...origin, path, revision: "fixture-v1", activeId: "a" } });
    expect(updateInspection(report, first.inspection, open).effect).toBeUndefined();
    const second = updateInspection(report, first.inspection, { kind: "mark", origin, markId: "b" });
    expect(second.inspection?.activeId).toBe("b");
    expect(second.effect).toBeUndefined();
    expect(updateInspection(report, second.inspection, { kind: "mark", origin, markId: "stale" })).toEqual(second);
    const back = { kind: "back", origin } as const;
    expect(updateInspection(report, second.inspection, back)).toEqual({
      inspection: null, effect: { kind: "restore", origin },
    });
    expect(updateInspection(report, null, back).effect).toBeUndefined();
    const next = { ...report, reportId: "run-2" };
    expect(updateInspection(next, first.inspection, back)).toEqual({ inspection: null });
    expect(updateInspection(next, null, open)).toEqual({ inspection: null });
    expect(updateInspection({ ...report, sources: new Map() }, null, open)).toEqual({ inspection: null });
  }
});
