import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { builds, captureKey, packet, scenarios, terminalFrame, ternDocument, ternFrame, type Frame } from "../../packages/code-core/src/surfaces";

const directory = resolve(import.meta.dir, "../../apps/storybook/public/surfaces");
const artifacts = resolve(import.meta.dir, "../../apps/storybook/test-results/surfaces");
const golden = resolve(import.meta.dir, "cells.json");
const [mode = "check", name] = process.argv.slice(2);
const frames = scenarios();
const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const cells: Record<string, unknown> = {};
const manifest: Record<string, { file: string; rows: number[][]; sha256: string }> = {};

function checkFrame(frame: Frame) {
  const doc = ternDocument(frame);
  const table = doc.c.find(node => node.k === "table");
  if (table && "rows" in table.p) {
    assert.deepEqual(table.p.rows.map(r => [r.id, r.cells.value]), frame.rows.map(r => [r.id, r.value]));
    assert.equal(table.p.selected, frame.selected);
  } else assert.equal(frame.rows.length, 0);
  for (const width of [40, 80, 120] as const) {
    const { lines, screen, cursor } = terminalFrame(frame, width);
    assert.equal(screen.cursor.row, cursor);
    assert.equal(screen.cursor.col, 0);
    assert.deepEqual(screen.lines.slice(0, lines.length).map(line => line.tokens.map(t => t.text).join("").trimEnd()), lines.map(s => s.trimEnd()));
    for (const [i, row] of frame.rows.entries()) assert.ok(lines[i + 1].includes(row.value));
  }
}

function widths(frame: Frame) {
  return frame.fixture === "coverage" || frame.fixture === "missing" ? [480, 320] : [480];
}

function capture(verify?: typeof manifest) {
  const differences: string[] = [];
  const version = execFileSync("tern", ["--version"], { encoding: "utf8" }).trim();
  assert.equal(version, "tern " + builds.tern);
  const dir = mkdtempSync("/tmp/elide-surfaces-");
  try {
    const commands: string[] = [];
    for (const [id, frame] of Object.entries(frames)) {
      const path = dir + "/" + id;
      writeFileSync(path, (commands.length ? packet("x", { id: "compare" }) : "") + ternFrame(frame));
      commands.push("size 480 580 1", "feed " + path, "wait 500", "shot " + id);
      if (frame.fixture === "coverage" || frame.fixture === "missing") {
        commands.push("size 320 580 1", "wait 500", "shot " + id + "-narrow");
      }
    }
    writeFileSync(dir + "/compare.txt", commands.join("\n") + "\n");
    execFileSync("tern", ["shot", dir + "/compare.txt", "--out", dir, "--flat", "--theme", "both"], {
      cwd: dir, timeout: 120000, stdio: "inherit",
      env: { ...process.env, STENCIL_GPU: "cpu", TERN_CONFIG_DIR: dir + "/config", TERN_DAEMON_SOCKET: dir + "/daemon", STENCIL_LOG_DIR: dir + "/log" },
    });
    for (const [id, frame] of Object.entries(frames)) {
      for (const theme of ["light", "dark"] as const) {
        for (const width of widths(frame)) {
          const shot = id + (width === 320 ? "-narrow" : "") + (theme === "dark" ? "-dark" : "");
          const layout = JSON.parse(readFileSync(dir + "/" + shot + ".layout.json", "utf8"));
          assert.equal(layout.viewport.width, width);
          assert.equal(layout.theme, theme);
          const rows = layout.elements.filter((e: { visible: boolean; path: string }) =>
            e.visible && /sf-tbl-body>div\.sf-tbl-row[^>]*$/.test(e.path));
          assert.equal(rows.length, frame.rows.length, shot + " row count");
          if (frame.selected) assert.equal(rows.findIndex((e: { path: string }) => e.path.endsWith(".sel") || e.path.includes(".sel.")),
            frame.rows.findIndex(row => row.id === frame.selected), shot + " selection");
          const png = readFileSync(dir + "/" + shot + ".png");
          const sha256 = hash(png);
          const file = shot + "-" + sha256.slice(0, 10) + ".png";
          const key = captureKey(frame, theme, width);
          const bounds = rows.map((e: { rect: number[] }) => e.rect);
          if (verify) {
            const reference = verify[key];
            if (sha256 !== reference.sha256 || JSON.stringify(bounds) !== JSON.stringify(reference.rows)) {
              differences.push(shot);
              const prefix = artifacts + "/" + shot;
              writeFileSync(prefix + ".png", png);
              writeFileSync(prefix + ".layout.json", JSON.stringify({ expected: reference.rows, actual: bounds }));
              spawnSync("magick", ["compare", directory + "/" + reference.file, prefix + ".png", prefix + ".diff.png"]);
            }
          } else {
            manifest[key] = { file, rows: bounds, sha256 };
            writeFileSync(directory + "/" + file, png);
          }
        }
      }
    }
    if (verify) {
      assert.deepEqual(differences, [], "Tern output changed. Inspect apps/storybook/test-results/surfaces");
      return;
    }
    const path = directory + "/manifest.json";
    const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as typeof manifest : {};
    writeFileSync(path, JSON.stringify(manifest, null, 1) + "\n");
    const keep = new Set(Object.values(manifest).map(item => item.file));
    for (const { file, sha256 } of Object.values(previous)) {
      if (!keep.has(file) && /^[a-z0-9-]+-[a-f0-9]{10}\.png$/.test(file) && existsSync(directory + "/" + file)
        && hash(readFileSync(directory + "/" + file)) === sha256) rmSync(directory + "/" + file);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (mode === "show") {
  if (!Object.hasOwn(frames, name)) throw new Error("Choose " + Object.keys(frames).join(", "));
  const frame = frames[name];
  checkFrame(frame);
  console.log(JSON.stringify({ frame, tsp: ternDocument(frame), cells: terminalFrame(frame, 80).lines }, null, 2));
} else {
  if (!["check", "record", "verify"].includes(mode) || name) throw new Error("Usage: compare.ts [check|record|verify|show NAME]");
  mkdirSync(artifacts, { recursive: true });
  for (const [id, frame] of Object.entries(frames)) {
    const { screen, lines, cursor } = terminalFrame(frame, 40);
    cells[id] = { lines, cursor, style: screen.lines[cursor].tokens[0].style };
    writeFileSync(artifacts + "/" + id + ".json", JSON.stringify({ frame, tsp: ternDocument(frame), screen }, null, 2));
    checkFrame(frame);
  }
  if (mode === "record") {
    capture();
    writeFileSync(golden, JSON.stringify(cells, null, 2) + "\n");
  } else {
    assert.deepEqual(JSON.parse(JSON.stringify(cells)), JSON.parse(readFileSync(golden, "utf8")));
    const captures = JSON.parse(readFileSync(directory + "/manifest.json", "utf8")) as typeof manifest;
    for (const frame of Object.values(frames)) {
      for (const theme of ["light", "dark"] as const) {
        for (const width of widths(frame)) {
          const entry = captures[captureKey(frame, theme, width)];
          assert.ok(entry, "Missing capture for " + frame.title);
          assert.equal(entry.rows.length, frame.rows.length);
          assert.equal(hash(readFileSync(directory + "/" + entry.file)), entry.sha256);
        }
      }
    }
    if (mode === "verify") capture(captures);
  }
  console.log(Object.keys(frames).length + " surface scenarios checked");
}
