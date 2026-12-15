import { expect, test } from "bun:test";
import { createTerminal } from "../src/vt.js";
import { captureKey, installFrame, recordings, reportFrame, scenarios, terminalFrame, ternDocument } from "../src/surfaces.js";
import { supportsTable } from "../src/tern-session.js";

test("the same terminal resizes and keeps the selected row, inversion and exact values", () => {
  const terminal = createTerminal({ cols: 80, rows: 24 });
  for (const [cols, selected] of [[80, "resolve.ts"], [40, "resolve.ts"], [40, "parser.ts"], [80, "parser.ts"]] as const) {
    const frame = reportFrame("coverage", selected);
    const grid = terminalFrame(frame, cols);
    terminal.resize(cols, 24);
    terminal.write(grid.ansi);
    const screen = terminal.snapshot({ positioned: true, scrollback: false, cursor: false });
    expect(screen.cursor.row).toBe(selected === "resolve.ts" ? 1 : 2);
    expect(screen.lines[screen.cursor.row]!.tokens[0]!.style?.background).toBeTruthy();
    const lines = screen.lines.map(line => line.tokens.map(t => t.text).join(""));
    expect(lines[1]).toContain("63/75 (84%)");
    expect(lines[1]!.includes("#")).toBe(cols === 80);
    expect(lines[screen.cursor.row]!.startsWith("> " + selected)).toBe(true);
  }
});

test("captures vary with projection, viewport, preference, source and tied positions", () => {
  const key = (frame: ReturnType<typeof reportFrame>) => captureKey(frame, "light", 480);
  const { selected, coverage, missing, source } = scenarios();
  expect(new Set([key(selected), key(coverage), key(missing), key(source),
    captureKey(selected, "dark", 480), captureKey(selected, "light", 320)]).size).toBe(6);
  expect(JSON.stringify(ternDocument(missing))).not.toContain("92%");
  expect(terminalFrame(missing, 40).lines).toEqual(["Coverage unavailable"]);
  const ties = [16, 17, 18, 19].map(n => installFrame("maven", n));
  expect(new Set(ties.map(key)).size).toBe(4);
  expect(ties.map(t => t.timeMs)).toEqual([95, 95, 95, 95]);
  expect(ties.map(t => t.detail)).toEqual(["package · 1 package", "package · 2 packages", "package · 3 packages", "summary · 3 packages"]);
});

test("all retained prefixes fit narrow cells without hiding the current observation", () => {
  for (const name of ["maven", "cold", "warm"] as const) {
    for (let i = 0; i <= recordings[name].length; i++) {
      const frame = installFrame(name, i);
      const { cursor, lines } = terminalFrame(frame, 40);
      expect(lines.every(line => line.length <= 40)).toBe(true);
      if (i) expect(frame.rows[cursor - 1]!.id).toBe(frame.selected!);
    }
  }
  expect(() => installFrame("maven", 24)).toThrow();
});

test("require a compatible hello and every required Tern kind on each connection", () => {
  const hello = { r: "hello", v: 1, kinds: ["col", "table", "text", "meter"] };
  expect(supportsTable(undefined)).toBe(false);
  expect(supportsTable({ ...hello, v: 2 })).toBe(false);
  expect(supportsTable({ ...hello, kinds: ["col", "text"] })).toBe(false);
  expect(supportsTable(hello)).toBe(true);
});
