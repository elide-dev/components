import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { preview } from "vite";
import { scenarios, trace } from "./browser.mjs";
import { jitMetrics, motionMetrics, passes, renderMetrics, rounds } from "./gate-metrics.mjs";
import { engines, prepareJit, runJit } from "./jit.mjs";

const mode = process.argv[2];
assert.ok(["rendering", "animation", "jit"].includes(mode), "Expected rendering, animation or jit");
const dir = ".profiles/" + mode;
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
const report = {
  commit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  dirty: Boolean(execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" })),
  chromium: browser.version(), cpu: cpus()[0].model,
  platform: process.platform + "-" + process.arch, mode, rounds, results: {},
};

async function capture(page, categories, name, run, analyze) {
  const session = await page.context().newCDPSession(page);
  try {
    const events = await trace(page, session, categories, run);
    let result;
    try {
      result = analyze(events);
      return result;
    } finally {
      if (!result?.pass) await writeFile(dir + "/" + name + ".json.gz", gzipSync(JSON.stringify({ traceEvents: events })));
    }
  } finally {
    await session.detach();
  }
}

async function terminal() {
  const root = document.querySelector('[data-testid="code-recording"]');
  root.querySelector('[aria-label="Restart"]').click();
  const slider = root.querySelector("input[type=range]");
  const frame = () => new Promise(requestAnimationFrame);
  const intervals = [];
  await frame();
  performance.mark("eld:terminal:start");
  let last = await frame();
  const start = slider.valueAsNumber;
  for (let i = 0; i < 60; i++) {
    const now = await frame();
    intervals.push(now - last);
    last = now;
  }
  performance.mark("eld:terminal:end");
  if (slider.valueAsNumber - start < 0.8) throw Error("Terminal did not advance");
  root.querySelector('[aria-label="Pause"]')?.click();
  return { intervals };
}

const workloads = {
  chart: { ...scenarios.chart, draws: 119 },
  scroll: { ...scenarios.scroll, draws: 180 },
  commands: scenarios.commands,
  terminal: { page: "code", frames: 60 },
  ...Object.fromEntries(["dialog", "sheet", "popover", "anchored-popover", "dropdown-menu", "tooltip", "navigation-menu"]
    .map(name => [name, { page: "primitives", frames: 48 }])),
};

async function measure(base, name, spec) {
  const popup = spec.page === "primitives";
  const viewport = popup ? { width: 390, height: 640 } : { width: 1440, height: 1000 };
  const page = await browser.newPage({ viewport, reducedMotion: "no-preference", locale: "en-US" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(base + spec.page + ".html");
  await page.evaluate(() => document.fonts.ready);
  if (name === "terminal") {
    await page.getByTestId("code-recording").scrollIntoViewIfNeeded();
    await page.locator("code.language-ts .tk-keyword").first().waitFor();
  }
  const driver = popup ? key => window.primitive.transition(key) : name === "terminal" ? terminal :
    (await readFile(new URL(name + ".js", import.meta.url), "utf8")).trim() + (name === "commands" ? "(true)" : "()");
  async function run() {
    if (popup) await page.evaluate(() => window.primitive.reset());
    const result = popup ? await page.evaluate(driver, name) : await page.evaluate(driver);
    spec.check?.(result);
    assert.equal(result.intervals.length, spec.frames);
    assert.deepEqual(errors, []);
    return result.intervals;
  }
  await run();
  const samples = [];
  const categories = "blink.user_timing,devtools.timeline,disabled-by-default-devtools.timeline.frame";
  for (let i = 0; i < rounds; i++) {
    let intervals, longFrames;
    if (mode === "animation") {
      // Collect long frames and callback gaps without tracing overhead.
      await page.evaluate(() => {
        performance.clearMarks();
        if (!PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")) throw Error("LoAF unavailable");
        window.longFrames = [];
        window.observer = new PerformanceObserver(list => window.longFrames.push(...list.getEntries()));
        window.observer.observe({ type: "long-animation-frame" });
      });
      intervals = await run();
      longFrames = await page.evaluate(async name => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        window.longFrames.push(...window.observer.takeRecords());
        window.observer.disconnect();
        const mark = suffix => performance.getEntriesByName("eld:" + name + suffix)[0].startTime;
        return window.longFrames.filter(e => e.startTime < mark(":end") && e.startTime + e.duration > mark(":start"))
          .map(e => e.duration);
      }, name);
    }
    const sample = await capture(page, categories, name + "-" + i, async () => {
      await run();
      if (mode === "animation") await page.evaluate(async () => {
        await new Promise(resolve => setTimeout(resolve, 350));
        performance.mark("eld:idle:start");
        await new Promise(resolve => setTimeout(resolve, 250));
        performance.mark("eld:idle:end");
      });
    }, events => mode === "animation" ? motionMetrics(events, name, intervals, longFrames, spec.draws)
      : renderMetrics(events, name, spec.renderFrames ?? spec.frames));
    samples.push(sample);
    const { renderMs, intervals: gaps, ...summary } = sample;
    console.log(name, i + 1, JSON.stringify(summary));
  }
  assert.deepEqual(errors, []);
  await page.close();
  // Render time and frame delivery stretch on a busy runner, so they only warn. An animation still requesting frames
  // once the page is idle is a bug at any speed, and fails.
  return { viewport, samples, pass: mode !== "animation" || passes(samples.map(s => ({ pass: !s.idle }))), timely: passes(samples) };
}

let server;
try {
  if (mode === "jit") {
    for (const engine of engines) {
      const page = await browser.newPage();
      await prepareJit(page, engine);
      report.results[engine] = await capture(page, "blink.user_timing,v8,disabled-by-default-v8.compile",
        engine, () => page.evaluate(runJit, rounds), jitMetrics);
      console.log(engine, report.results[engine]);
      await page.close();
    }
  } else {
    server = await preview({ configFile: false, preview: { host: "127.0.0.1", port: 0 } });
    for (const [name, spec] of Object.entries(workloads)) {
      report.results[name] = await measure(server.resolvedUrls.local[0], name, spec);
    }
  }
  const slow = Object.keys(report.results).filter(name => report.results[name].timely === false);
  if (slow.length) console.log("::warning title=Timing budget::" + mode + " timing exceeded by " + slow.join(", "));
  const failures = Object.keys(report.results).filter(name => !report.results[name].pass);
  assert.ok(!failures.length, mode + " budget exceeded by " + failures.join(", "));
} finally {
  await writeFile(dir + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
  server?.httpServer.close();
}
