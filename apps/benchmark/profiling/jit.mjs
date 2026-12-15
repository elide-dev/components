import { fileURLToPath } from "node:url";

// Load only the shipped code-core modules and a synchronous driver into a
// fresh renderer. V8.DeoptimizeCode has no script or function attribution.
export const engines = ["playback", "catalog-search", "terminal", "reports", "journal"];

export async function prepareJit(page, engine) {
  for (const file of ["frame-clock.js", "playback.js", "doclet-search.js", "doclet.js",
    "vt.js", "terminal-glyphs.js", "test-report.js", "coverage.js", "journal.js"]) {
    await page.route("http://timing.test/" + file, route => route.fulfill({
      path: fileURLToPath(new URL("../../../packages/code-core/dist/" + file, import.meta.url)),
      contentType: "text/javascript",
    }));
  }
  await page.route("http://timing.test/", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto("http://timing.test/");
  await page.evaluate(async engine => {
    if (engine === "catalog-search") {
      const { search } = await import("/doclet-search.js");
      const { kindGlyph } = await import("/doclet.js");
      const entries = Array.from({ length: 256 }, (_, i) => [
        "PlanCatalog.find" + i + "(String)", "method", "api/" + i, "runtime", "Find a plan",
      ]);
      window.batch = () => {
        for (let i = 0; i < 128; i++) {
          const hits = search(entries, i % 2 ? "find" : "catalog");
          if (hits.length !== 40 || !kindGlyph(hits[0][1]).glyph) throw Error("Missing API results");
        }
      };
      return;
    }
    if (engine === "terminal") {
      const { createTerminal } = await import("/vt.js");
      const terminal = createTerminal({ cols: 80, rows: 24 });
      window.batch = () => {
        for (let i = 0; i < 1024; i++) {
          terminal.write("\r\x1b[32mready\x1b[0m " + (i % 10));
          const line = terminal.snapshot().lines[0];
          if (!line.tokens[0].text.startsWith("ready")) throw Error("Missing terminal update");
        }
      };
      return;
    }
    if (engine === "reports") {
      const { testGroups, testViewer, testPage } = await import("/test-report.js");
      const { coverageReport } = await import("/coverage.js");
      const files = Array.from({ length: 64 }, (_, i) => ({ path: "src/" + i, covered: i, total: 64 }));
      const results = files.map(file => ({ id: file.path, outcome: file.covered % 2 ? "passed" : "failed" }));
      window.batch = () => {
        for (let i = 0; i < 256; i++) {
          const groups = testGroups(results);
          const viewer = testViewer(groups, i % 2 ? "passed" : "failed");
          if (testPage(groups, viewer).visible.length !== 32 || coverageReport(files).rows.length !== 64)
            throw Error("Incomplete report");
        }
      };
      return;
    }
    if (engine === "journal") {
      const { createJournalReader, throughTime } = await import("/journal.js");
      const records = Array.from({ length: 1024 }, (_, i) => ({ sessionId: "install", position: i + 1, atMs: i }));
      const reader = createJournalReader(records, 0, n => n + 1);
      window.batch = () => {
        for (let i = 0; i < 12000; i++) {
          const index = i % records.length;
          if (reader.at(throughTime(records, index / 1000)) !== index + 1) throw Error("Missing record");
        }
      };
      return;
    }
    if (engine !== "playback") throw Error("Unknown engine");
    const { createFrameClock, createFrameChannel } = await import("/frame-clock.js");
    const { createPlayback } = await import("/playback.js");
    let now = 0.5, next, draws = 0, last = 0;
    const clock = createFrameClock({
      now: () => now,
      requestFrame(callback) { next = callback; return 1; },
      cancelFrame() { next = undefined; },
    });
    const channel = createFrameChannel(time => {
      draws++;
      last = time;
    }, "write", clock);
    const player = createPlayback({ duration: 10, loop: true, clock });
    player.subscribe(state => channel.push(state.time));
    player.play();

    window.batch = () => {
      const start = draws;
      for (let i = 0; i < 12000; i++) {
        now += 1000 / 60;
        next(now);
      }
      if (draws - start !== 12000 || last !== player.getState().time) throw Error("Missing playback updates");
    };
  }, engine);
}

export async function runJit(rounds) {
  performance.mark("eld:warmup:start");
  for (let i = 0; i < 24; i++) {
    window.batch();
    await new Promise(requestAnimationFrame);
  }
  performance.mark("eld:warmup:end");
  for (let i = 0; i < rounds; i++) {
    performance.mark("eld:jit" + i + ":start");
    window.batch();
    performance.mark("eld:jit" + i + ":end");
  }
  // Positive control. Change the receiver shape after monomorphic warmup
  // so a Chromium revision that silently stops logging deopts fails closed.
  function read(object) { return object.value + 1; }
  for (let i = 0; i < 100000; i++) window.sink = read({ value: i });
  await new Promise(requestAnimationFrame);
  performance.mark("eld:control:start");
  window.sink = read({ other: 0, value: "changed" });
  performance.mark("eld:control:end");
}
