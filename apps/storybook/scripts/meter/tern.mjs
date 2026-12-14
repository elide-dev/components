import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import { builds, packet } from "../../../../packages/code-core/src/surfaces";
import { compilerFiles } from "../../../../packages/code-core/src/fixtures/reports";

// Preserve the table geometry from #77's experiment appendix.
function table() {
  const rows = compilerFiles.map(({ path, covered, total }) => ({ id: path, cells: {
    file: path, count: covered + " / " + total, pct: Math.round(100 * covered / total) + "%",
    bar: { meter: { value: covered / total } },
  } }));
  const cols = ["File", "Lines", "Coverage", ""].map((head, i) => ({
    head, id: ["file", "count", "pct", "bar"][i], priority: 3 - i,
    ...(i === 0 ? { grow: 1 } : i < 3 ? { align: "end" } : {}),
  }));
  const items = [["Coverage", "92%"], ["Covered lines", "184"], ["Missed lines", "16"]]
    .map(([label, value]) => ({ label, value }));
  return { id: "main", k: "col", c: [
    { id: "summary", k: "stats", p: { items } },
    { id: "files", k: "table", p: { cols, rows, selectable: true, selected: "resolve.ts" } },
  ] };
}

export function capture(images, { baseline = true, alt = "Coverage meters" } = {}) {
  assert.equal(execFileSync("tern", ["--version"], { encoding: "utf8" }).trim(), "tern " + builds.tern);
  const dir = mkdtempSync("/tmp/meter-");
  try {
    const scene = [];
    function shot(name, size, content) {
      writeFileSync(dir + "/" + name, content);
      scene.push("size " + size, "feed " + dir + "/" + name, "wait 500", "shot " + name);
    }
    const open = id => packet("o", { id, mode: "screen", font: "sans" });
    const add = (sf, node) => packet("f", { sf, s: 1, ops: [["add", "main", sf, null, node]] });
    if (baseline) {
      shot("table", "360 440 2", open("cov") + add("cov", table()));
      shot("next", "360 440 2", packet("f", { sf: "cov", s: 2, ops: [["set", "files", { selected: "parser.ts" }]] }));
      for (const r of [4, 0]) shot("r" + r, "360 440 2", packet("s", { sf: "cov", name: "pilot", css:
        `.sf-meter,.sf-mt-track,.sf-mt-fill{height:8px;border-radius:${r}px}` +
        ".sf-mt-fill{background-color:#5b21b6}.sf-mt-track{background-color:#f5f5f8}" }));
    }
    let last = baseline ? "cov" : null;
    for (const [id, image] of Object.entries(images)) {
      const bytes = PNG.sync.write(image);
      const blob = createHash("sha256").update(bytes).digest("hex");
      shot(id, `${image.width / 2 + 32} 580 2`, (last ? packet("x", { id: last }) : "") + open(id) +
        "\x1b_tsp;b;mime=image/png;" + bytes.toString("base64") + "\x1b\\" +
        add(id, { id: "main", k: "col", c: [{ id: "atlas", k: "image", p: { blob, w: image.width / 2, h: image.height / 2, alt } }] }));
      // The first paint schedules async image decode. Capture the next paint.
      scene.push("wait 1000", "shot " + id + "-ready");
      last = id;
    }
    writeFileSync(dir + "/shots", scene.join("\n") + "\n");
    execFileSync("tern", ["shot", "shots", "--out", dir, "--flat", "--theme", "light"], {
      cwd: dir, timeout: 60000, env: { ...process.env, STENCIL_GPU: "cpu", TERN_CONFIG_DIR: dir + "/config",
        TERN_DAEMON_SOCKET: dir + "/d.sock", STENCIL_LOG_DIR: dir + "/log", XDG_CACHE_HOME: dir + "/cache" },
    });
    const crop = (id, selector, index, scale, width, height) => {
      const { elements } = JSON.parse(readFileSync(dir + "/" + id + ".layout.json", "utf8"));
      const nodes = elements.filter(e => e.visible && (selector === ".sf-image" ? e.path.includes(selector) : e.path.endsWith(selector)));
      assert(nodes[index] && !nodes[index].path.includes(".missing"), id + " missing " + selector);
      const [x, y, w, h] = nodes[index].rect;
      assert(Number.isInteger(x * scale) && Number.isInteger(y * scale));
      assert.deepEqual([w * scale, h * scale], [width, height]);
      const capture = PNG.sync.read(readFileSync(dir + "/" + id + ".png"));
      const result = new PNG({ width, height });
      PNG.bitblt(capture, result, x * scale, y * scale, width, height, 0, 0);
      return result;
    };
    const result = {};
    if (baseline) for (const r of [0, 4]) result["r" + r] = crop("r" + r, ".sf-mt-track", 1, 2, 140, 16);
    for (const [id, image] of Object.entries(images)) result[id] = crop(id + "-ready", ".sf-image", 0, 2, image.width, image.height);
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
