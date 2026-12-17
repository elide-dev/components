import { componentClasses } from "@elide-dev/components/styles";
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { preview } from "vite";

// Code surfaces in a production build: server-rendered content, clean
// hydration, OS-matched chrome without script-driven markup, zero layout
// shift while a recording autoplays, and no work while it is offscreen.
const server = await preview({ preview: { host: "127.0.0.1", port: 4180, strictPort: true } });
const url = "http://127.0.0.1:4180/code.html";

try {
  for (const engine of (process.env.BROWSERS ?? "chromium").split(",")) {
    const browser = await { chromium, firefox, webkit }[engine].launch({ headless: true });
    try {
      // Without JavaScript: the transcript, the recording's poster frame and the
      // session are all real text in the HTML (readable by agents and crawlers).
      const noJs = await browser.newPage({ javaScriptEnabled: false });
      await noJs.goto(url);
      const recording = noJs.getByTestId("code-recording");
      assert.equal(await recording.locator(`pre.${componentClasses.terminalRecording.transcript}`).evaluate(el => getComputedStyle(el).whiteSpace), "pre");
      assert.match(await recording.locator(`pre.${componentClasses.terminalRecording.transcript}`).textContent(), /elide run app\.ts\n✓ Hello from Elide!/);
      assert.equal(await noJs.locator("code.language-ts").count(), 1);
      assert.match(await noJs.getByTestId("code-session").locator("pre").textContent(), /elide test --update-snapshots/);
      await noJs.close();

      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (["error", "warning"].includes(message.type())) errors.push(message.text()); });
      await page.goto(url);
      // Web fonts swapping in is the page's concern (and Lighthouse's CLS); measure
      // the components from here on, recording what moved so failures are actionable.
      await page.evaluate(() => document.fonts.ready);
      const observesLayoutShift = await page.evaluate(() => {
        window.__cls = 0;
        window.__shifts = [];
        if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return false;
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue;
            window.__cls += entry.value;
            window.__shifts.push(...entry.sources.map(source => source.node?.parentElement?.className ?? source.node?.nodeName));
          }
        }).observe({ type: "layout-shift" });
        return true;
      });
      if (engine === "chromium") assert.ok(observesLayoutShift, "Chromium must support the CLS gate");
      const shifted = () => page.evaluate(() => `${window.__cls} from ${JSON.stringify(window.__shifts)}`);

      // Shiki loads lazily and upgrades the plain server-rendered source in place.
      await page.locator("code.language-ts .tk-keyword").first().waitFor();
      if (observesLayoutShift) assert.equal(await page.evaluate(() => window.__cls), 0, `Highlighting must not shift layout: ${await shifted()}`);

      // The inline platform script picked a chrome variant; CSS alone shows it.
      const os = await page.evaluate(() => document.documentElement.dataset.os);
      assert.ok(["mac", "windows", "linux"].includes(os), `data-os is set: ${os}`);
      const shown = await page.locator('[data-chrome="auto"]').first().evaluate(root =>
        ["mac", "windows", "linux"].filter(kind => getComputedStyle(root.querySelector(`.eld-chrome-${kind}`)).display !== "none"));
      assert.deepEqual(shown, [os]);

      // Autoplay (in view) types the session out with no layout shift at all.
      const recordingRoot = page.getByTestId("code-recording");
      await recordingRoot.scrollIntoViewIfNeeded();
      await recordingRoot.getByRole("button", { name: "Pause", exact: true }).waitFor();
      await recordingRoot.getByRole("button", { name: "Play", exact: true }).waitFor({ timeout: 15_000 });
      assert.match(await recordingRoot.locator('pre[aria-hidden="true"]').textContent(), /Hello from Elide!/);
      if (observesLayoutShift) assert.equal(await page.evaluate(() => window.__cls), 0, `Recording playback must not shift layout: ${await shifted()}`);

      // Copying a session yields commands and output, never prompts or gutter glyphs.
      const selected = await page.getByTestId("code-session").locator("pre").evaluate(pre => {
        const range = document.createRange(); range.selectNodeContents(pre);
        const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
        const text = selection.toString(); selection.removeAllRanges(); return text;
      });
      assert.ok(!/❯|~\/app|●/.test(selected), `Selection excludes prompt and status: ${selected}`);
      assert.match(selected, /elide install --frozen-lockfile 2>&1 \| tee install\.log/);

      // The timeline advances offscreen. The DOM stays still until a single
      // current sample is presented, with no catch-up animation.
      await page.setViewportSize({ width: 1280, height: 500 });
      await recordingRoot.getByRole("button", { name: "Restart", exact: true }).click();
      await recordingRoot.getByRole("button", { name: "Pause", exact: true }).waitFor();
      const parked = await recordingRoot.locator('[data-slot="terminal-recording"]').evaluate(async player => {
        document.body.style.setProperty("padding-block-end", "300vh");
        await new Promise(resolve => {
          const observer = new IntersectionObserver(entries => {
            if (entries.at(-1).isIntersecting) return;
            observer.disconnect();
            requestAnimationFrame(resolve);
          });
          observer.observe(player);
          scrollTo(0, document.documentElement.scrollHeight);
        });
        const slider = player.querySelector("input[type=range]");
        const before = slider.valueAsNumber;
        let writes = 0;
        const monitor = new MutationObserver(records => { writes += records.length; });
        monitor.observe(player, { subtree: true, attributes: true, characterData: true, childList: true });
        await new Promise(resolve => setTimeout(resolve, 400));
        monitor.disconnect();
        const after = slider.valueAsNumber;
        const start = performance.now();
        player.scrollIntoView({ block: "center", behavior: "instant" });
        while (slider.valueAsNumber === before && performance.now() - start < 2000) {
          await new Promise(requestAnimationFrame);
        }
        return { before, after, writes, first: slider.valueAsNumber, duration: Number(slider.max) };
      });
      assert.equal(parked.writes, 0, "An offscreen recording must not write to the DOM");
      assert.equal(parked.before, parked.after, "The offscreen scrubber must stay still");
      assert.ok(parked.first >= Math.min(parked.before + 0.35, parked.duration),
        `First visible sample must include time spent offscreen: ${JSON.stringify(parked)}`);

      // CSS selects the platform chrome. Measure actual children as they can overflow a flex cell.
      const bars = page.getByTestId("long-titles").locator('[data-slot="code-surface-title"]');
      assert.equal(await bars.count(), 2);
      for (const width of [390, 320, 480, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        for (const platform of ["windows", "mac", "linux"]) {
          await page.evaluate(os => { document.documentElement.dataset.os = os; }, platform);
          const rects = await bars.evaluateAll(nodes => nodes.map(bar => {
            const [start, title, end] = bar.children;
            const bounds = bar.getBoundingClientRect();
            const label = title.getBoundingClientRect();
            const boxes = cell => Array.from(cell.children, el => el.getBoundingClientRect()).filter(b => b.width);
            return {
              // Actions sit after the title on macOS and Linux and before it on Windows, opposite the window controls.
              gap: Math.min(...[start, end].flatMap(boxes).map(b => b.left >= label.left ? b.left - label.right : label.left - b.right)),
              controls: Array.from(bar.querySelectorAll('[class*="eld-chrome-"]')).filter(el => el.getBoundingClientRect().width).length,
              centered: Math.abs(label.left + label.right - bounds.left - bounds.right) < 2,
              fits: [start, end].flatMap(boxes).every(b => b.left >= bounds.left && b.right <= bounds.right) && label.width > 0,
              truncated: title.scrollWidth > title.clientWidth,
              labelInside: label.left >= bounds.left && label.right <= bounds.right,
            };
          }));
          for (const rect of rects) {
            const detail = JSON.stringify({ engine, platform, width, ...rect });
            assert.ok(rect.gap > 0 && rect.fits, detail);
            assert.equal(rect.controls, width < 480 ? 0 : 1, detail);
            if (width === 1280) assert.ok(rect.centered && !rect.truncated, detail);
            // At 320px the title either fits or truncates inside its cell; it never runs under the controls.
            if (width === 320) assert.ok(rect.labelInside, detail);
          }
        }
      }
      assert.deepEqual(errors, [], "No console errors or warnings (including hydration)");
      console.log(`${engine}: SSR, hydration, highlighting, selection and offscreen suspension passed; ${observesLayoutShift ? "zero layout shift observed" : "Layout Shift API unavailable (not certified)"}.`);
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.httpServer.close(resolve)); }
