import { coverageReport } from "./coverage.js";
import { compilerFiles, compilerCases, modeCases } from "./fixtures/reports.js";
import { coldInstall, warmInstall } from "./fixtures/installs.js";
import { syntheticMaven } from "./fixtures/maven.js";
import { emptyInstall, reduceInstall } from "./install-journal.js";
import { testGroups, testPage, testViewer } from "./test-report.js";
import { createTerminal } from "./vt.js";

export const recordings = { maven: syntheticMaven(), cold: coldInstall, warm: warmInstall };
export const reports = ["coverage", "missing", "testing", "modes"] as const;
export type Fixture = typeof reports[number] | keyof typeof recordings;
export const fixtures: Fixture[] = [...reports, "maven", "cold", "warm"];
export const builds = { revision: 1, tern: "0.9.26 (6a1aeb9)", font: "tern-builtin-sans", scale: 1 };
export type Theme = "light" | "dark";

export interface Row {
  id: string;
  label: string;
  value: string;
  fraction?: number | undefined;
}
export interface Frame {
  fixture: Fixture;
  title: string;
  rows: Row[];
  selected?: string | undefined;
  detail?: string | undefined;
  position?: number;
  timeMs?: number;
}

export function reportFrame(fixture: typeof reports[number], selected?: string, source = false, failed = false): Frame {
  if (fixture === "missing") return { fixture, title: "Coverage unavailable", rows: [] };
  let rows: Row[];
  let title: string;
  if (fixture === "coverage") {
    const report = coverageReport(compilerFiles);
    const counts = (m: typeof report.summary) => m.kind === "value"
      ? `${m.covered}/${m.total} (${Math.round(m.fraction * 100)}%)` : m.kind;
    title = "Coverage · " + counts(report.summary);
    rows = report.rows.map(({ path, measurement }) => ({
      id: path, label: path, value: counts(measurement),
      fraction: measurement.kind === "value" ? measurement.fraction : undefined,
    }));
  } else {
    const groups = testGroups(fixture === "testing" ? compilerCases : modeCases);
    const page = testPage(groups, testViewer(groups, failed ? "failed" : undefined));
    title = (failed ? "Failed tests" : "All tests") + " · " + page.visible.length;
    rows = page.visible.map(({ id, label, outcome, detail }) => ({ id, label, value: outcome + " " + detail }));
  }
  if (selected !== undefined && !rows.some(row => row.id === selected)) throw new RangeError("Unknown row");
  const detail = source && selected ? (fixture === "coverage" ? selected + " L41" : "resolve.test.ts L31") + " @fixture-v1" : undefined;
  return { fixture, title, rows, selected, detail };
}

export function installFrame(fixture: keyof typeof recordings, position: number, timeMs?: number): Frame {
  const records = recordings[fixture];
  if (!Number.isSafeInteger(position) || position < 0 || position > records.length) throw new RangeError("Unknown position");
  const current = records[position - 1];
  const facts = records.slice(0, position).reduce(reduceInstall, emptyInstall());
  const rows = Array.from(facts.attempts, ([id, a]) => {
    const p = a.progress;
    const measure = p ? p.value + (p.total === undefined ? "" : "/" + p.total) + " " + p.unit : "";
    return { id, label: a.label, value: [measure, a.inconsistent ? "!" : "", a.outcome ?? "running"].filter(Boolean).join(" ") };
  });
  const elapsed = timeMs ?? current?.atMs ?? 0;
  return { fixture, position, timeMs: elapsed, rows, selected: current?.attemptId,
    title: `Install · ${position}/${records.length} · ${elapsed} ms`,
    detail: current ? `${current.payload.kind} · ${facts.packages.length} ${facts.packages.length === 1 ? "package" : "packages"}` : "No events" };
}

// Keep exact values reachable when a host drops a column or a decorative bar.
function details(frame: Frame) {
  const row = frame.rows.find(r => r.id === frame.selected);
  return [row && row.id + " " + row.value, frame.detail].filter((s): s is string => !!s);
}

export type Columns = 40 | 80 | 120;
export function terminalFrame(frame: Frame, cols: Columns) {
  const rows = cols === 120 ? 40 : 24;
  const lines = [frame.title];
  let cursor = 0;
  for (const row of frame.rows) {
    const selected = frame.selected === row.id;
    if (selected) cursor = lines.length;
    const bar = row.fraction === undefined || cols < 60 ? "" :
      " [" + "#".repeat(Math.round(row.fraction * 20)).padEnd(20, "-") + "]";
    const value = row.value + bar;
    const space = cols - value.length - 3;
    const label = row.label.length > space ? row.label.slice(0, space - 1) + "…" : row.label;
    lines.push((selected ? "> " : "  ") + label.padEnd(space) + " " + value);
  }
  for (const detail of details(frame)) {
    if (detail.length > cols) {
      const split = detail.lastIndexOf(" ", cols);
      lines.push(detail.slice(0, split), detail.slice(split + 1));
    } else lines.push(detail);
  }
  if (lines.length > rows || lines.some(line => line.length > cols)) throw new RangeError("Fixture exceeds grid");
  const ansi = "\x1b[2J\x1b[H" + lines.map((line, i) =>
    i === cursor ? "\x1b[7m" + line + "\x1b[0m" : line).join("\r\n") + `\x1b[${cursor + 1};1H`;
  const vt = createTerminal({ cols, rows });
  vt.write(ansi);
  const screen = vt.snapshot({ positioned: true, scrollback: false, cursor: false });
  return { ansi, lines, cursor, screen, cols, rows };
}

export const packet = (verb: string, payload: object) => "\x1b_tsp;" + verb + ";" + JSON.stringify(payload) + "\x1b\\";
export function ternDocument(frame: Frame) {
  const table = { id: "report", k: "table", p: {
    cols: [{ id: "label", head: "Item", grow: 1, priority: 3 }, { id: "value", head: "Result", priority: 2 },
      ...(frame.fixture === "coverage" ? [{ id: "bar", head: "", priority: 1 }] : [])],
    selectable: true, selected: frame.selected,
    rows: frame.rows.map(row => ({ id: row.id, cells: { label: row.label, value: row.value,
      ...(row.fraction === undefined ? {} : { bar: { meter: { value: row.fraction } } }) } })),
  } };
  return { id: "main", k: "col", c: [
    { id: "title", k: "text", p: { text: frame.title } },
    ...(frame.rows.length ? [table] : []),
    ...details(frame).map((text, i) => ({ id: "detail" + i, k: "text", p: { text } })),
  ] };
}
export function ternFrame(frame: Frame) {
  return packet("o", { id: "compare", mode: "screen", font: "sans" }) +
    packet("f", { sf: "compare", s: 1, ops: [["add", "main", "compare", null, ternDocument(frame)]] });
}

export function captureKey(frame: Frame, theme: Theme, width: number) {
  return JSON.stringify({ ...builds, theme, width, height: 580, frame });
}

export function scenarios() {
  return {
    coverage: reportFrame("coverage"), selected: reportFrame("coverage", "resolve.ts"),
    source: reportFrame("coverage", "resolve.ts", true), missing: reportFrame("missing"),
    tests: reportFrame("testing"), failure: reportFrame("testing", "local", false, true),
    inspect: reportFrame("testing", "local", true, true),
    filtered: reportFrame("testing", undefined, false, true),
    allModes: reportFrame("modes"), modes: reportFrame("modes", "local:default"),
    modeSource: reportFrame("modes", "local:default", true), strict: reportFrame("modes", "local:strict"),
    ...Object.fromEntries([10, 15, 16, 17, 18, 19, 23].map(position => ["maven-" + position, installFrame("maven", position)])),
    cold: installFrame("cold", 24), warm: installFrame("warm", 9),
  };
}
