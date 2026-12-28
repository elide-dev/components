// Render the static stories entirely from disk, with no running Storybook server.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { existsSync } from "node:fs";

const { chromium } = createRequire(resolve("apps/storybook/package.json"))("playwright");
const root = resolve("apps/storybook/storybook-static");
assert(existsSync(join(root, "iframe.html")), "Run bun run build-storybook first");
const out = process.argv[2] ?? "dist/theme-previews";
const stories = [["inline", "summary-number--inline"], ["card", "number-card--headline"]];
const browser = await chromium.launch();
try {
  for (const mode of ["light", "dark"]) {
    const page = await browser.newPage({
      viewport: { width: 385, height: 210 }, deviceScaleFactor: 2, colorScheme: mode, reducedMotion: "reduce",
      offline: true, serviceWorkers: "block",
    });
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://localhost") return route.abort();
      const path = join(root, url.pathname);
      return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
    });
    for (const [name, story] of stories) {
      await page.goto(`http://localhost/iframe.html?viewMode=story&id=data-visualization-${story}&globals=theme:${mode};environment:control-room&playing=false`);
      const value = page.locator('#storybook-root data[value="24101"]');
      await value.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await value.locator('[aria-hidden="true"]').innerText(), "24k");
      await value.hover();
      const tooltip = page.getByRole("tooltip");
      await tooltip.waitFor();
      assert.match(await tooltip.innerText(), /24,101/);
      await page.screenshot({ path: join(out, `${name}-${mode}.png`), animations: "disabled" });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
