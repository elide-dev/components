import { checkSurfaces } from "./check-surfaces.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

// Exercise the production iframe, including the Chromatic-only preview hooks.
const browser = await chromium.launch();
try {
  const server = await preview({
    root: import.meta.dirname, configFile: false, preview: { host: "127.0.0.1", port: 0 },
    build: { outDir: "storybook-static" },
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    // A play assertion can be logged even when the capture SDK reports success.
    page.on("console", message => {
      if (message.type() === "error" && message.text().includes("AssertionError")) errors.push(message.text());
    });
    const base = "http://127.0.0.1:" + server.httpServer.address().port;
    // Explicit URLs override the OS for the entire catalog.
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(base + "/?path=/story/primitives-button--primary&globals=theme:dark");
    assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"), "./brand/svg/elide-square-gradient.svg");
    const canvas = page.frameLocator("#storybook-preview-iframe");
    await canvas.getByRole("button", { name: "Get started" }).waitFor();
    assert.equal(await page.getByRole("tab", { name: /Performance/ }).count(), 0);
    async function checkTheme(colorScheme) {
      await page.waitForFunction(scheme => {
        const logo = document.querySelector('img[alt="Elide Components"]');
        return logo?.currentSrc.endsWith(`/brand/svg/elide-full-blend-${scheme}.svg`) && logo.naturalWidth > 0;
      }, colorScheme, { timeout: 10000 });
      const logo = page.getByRole("img", { name: "Elide Components" });
      const bounds = await logo.boundingBox();
      assert.equal(bounds.width, 112.5);
      assert.equal(Math.round(bounds.height), 37);
      assert.ok(Math.abs(bounds.y - bounds.x) < 2, "Match the wordmark’s top and left insets");
      assert.ok(await logo.evaluate(img => img.closest("a").getBoundingClientRect().height >= 44));
      assert.equal(await logo.evaluate(img => img.closest("a").href), "https://components.elide.help/");
      await canvas.locator(colorScheme === "dark" ? "html.dark" : "html:not(.dark)").waitFor();
    }
    await checkTheme("dark");
    await page.locator('button[aria-label="Settings"]').click();
    await page.getByText("Toggle light/dark theme", { exact: true }).click();
    await page.keyboard.press("Escape");
    await checkTheme("light");
    await page.emulateMedia({ colorScheme: "dark" });
    await checkTheme("light");
    await page.locator('button[aria-label="Color theme Light"]').click();
    await page.getByText("System", { exact: true }).click();
    await checkTheme("dark");
    await page.emulateMedia({ colorScheme: "light" });
    await checkTheme("light");

    await page.getByRole("button", { name: "Open source file" }).click();
    for (const file of ["components/button.tsx", "stories/Button.stories.tsx"]) {
      await page.locator(`a[href^="https://github.com/elide-dev/components/blob/"][href$="/packages/ui/src/${file}"]`).waitFor();
    }

    await page.goto(base + "/?path=/docs/primitives-button--docs");
    await canvas.getByRole("heading", { name: "Button", exact: true }).first().waitFor();
    await canvas.getByRole("button", { name: "Get started" }).first().waitFor();
    await checkTheme("light");
    const docs = canvas.locator(".sbdocs-wrapper");
    const background = () => docs.evaluate(el => getComputedStyle(el).backgroundColor);
    const light = await background();
    await page.keyboard.press("Alt+Shift+t");
    await checkTheme("dark");
    assert.notEqual(await background(), light);
    assert.deepEqual(errors, []);

    // Simulate the toolbar's hover override, then make sure a fresh capture is neutral.
    for (const hover of [true, false]) {
      const globals = hover ? "&globals=pseudo.hover:!true" : "";
      await page.goto(base + "/iframe.html?viewMode=story&id=primitives-button--primary&chromatic=true" + globals);
      await page.waitForFunction(expected => {
        const button = document.querySelector("#storybook-root button");
        return button && getComputedStyle(button, "::before").opacity === expected;
      }, hover ? "1" : "0", { timeout: 10000 });
    }

    async function story(id, theme, snapshot = true) {
      const query = new URLSearchParams({ id, globals: "theme:" + theme, viewMode: "story" });
      if (snapshot) query.set("chromatic", "true");
      await page.goto(base + "/iframe.html?" + query);
      const result = await page.waitForFunction(() =>
        window.__STORYBOOK_ADDONS_CHANNEL__?.last("storyFinished")?.[0],
        undefined, { timeout: 10000 });
      assert.equal((await result.jsonValue()).status, "success", id);
      assert.deepEqual(errors, []);
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), theme === "dark", id);
    }

    for (const theme of ["light", "dark"]) {
      for (const suffix of [
        "anchoredpopover--default", "anchoredpopover--floating-fallback", "anchoredpopover--viewport-edge",
        "popover--default", "dialog--default", "dropdownmenu--default", "tooltip--default", "sheet--left",
      ]) {
        await story("primitives-" + suffix, theme);
        const overlays = await page.locator("[data-eld-motion], [data-slot=sheet-content], [data-slot=sheet-overlay]")
          .evaluateAll(nodes => nodes.map(node => {
            const style = getComputedStyle(node);
            return [style.opacity, style.transitionDuration, node.getAnimations().length, node.getBoundingClientRect().width > 0];
          }));
        assert.ok(overlays.length, suffix);
        for (const state of overlays) assert.deepEqual(state, ["1", "0s", 0, true], suffix);
      }
      await story("website-demos-mediadialog--default", theme);
      const media = page.getByRole("dialog", { name: "Runtime walkthrough" });
      await media.waitFor();
      await page.waitForFunction(() => document.activeElement?.closest('[role="dialog"]') != null);
      await page.keyboard.press("Escape");
      await media.waitFor({ state: "detached" });
      const trigger = page.getByRole("button", { name: "Watch demo" });
      await trigger.and(page.locator(":focus")).waitFor({ timeout: 5000 });
      await story("composites-tableofcontents--release-timeline", theme);
      assert.equal(await page.locator("nav a[aria-current=location]").count(), 1);
      await story("foundations-design-tokens--semantic-colors", theme);
      await story("docs-codeblock--excerpt", theme);
      const tokens = async kind => page.locator(`#storybook-root .tk-${kind}`).allTextContents();
      assert.deepEqual(await tokens("type"), ["number", "string"]);
      assert.deepEqual(await tokens("function"), ["prepare", "get", "log"]);

      await story("primitives-anchoredpopover--interaction", theme);
      assert.equal(await page.locator("[data-slot=anchored-popover-content]").count(), 0);

      for (const saved of ["light", "dark"]) {
        await page.evaluate(value => localStorage.setItem("eld-theme", value), saved);
        await story("composites-themeprovider--toggle", theme);
        const button = page.locator("#storybook-root button");
        assert.equal(await button.textContent(), "Theme: " + theme);
        assert.equal(await page.evaluate(() => localStorage.getItem("eld-theme")), saved);
        assert.equal(await button.evaluate(el => getComputedStyle(el, "::before").transitionDuration), "0s");
      }
    }
    await story("software-engineering-testing-run-status--retry", "light");

    // The editor is loaded on demand and never runs user code in the manager.
    await story("software-engineering-docs-playground--live-editor", "dark", false);
    await page.getByRole("button", { name: "Open live editor" }).click();
    const live = page.frameLocator('iframe[title="Elide TSX playground"]');
    await live.getByRole("button", { name: "Run tests" }).click();
    await live.getByText("Runs · 1").waitFor();
    assert.equal(await live.locator("body").evaluate(() => self.origin), "null");
    await live.locator(".monaco-editor textarea").first().focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText('import { Button } from "@elide-dev/components"; export default () => <Button>Publish</Button>');
    await live.getByRole("button", { name: "Publish" }).waitFor();
    await page.getByRole("button", { name: "Close and reset" }).click();
    await page.getByText("Runs · 0", { exact: true }).waitFor();

    await story("primitives-anchoredpopover--default", "dark", false);
    const panel = page.locator("[data-slot=anchored-popover-content]");
    assert.notEqual(await panel.evaluate(node => getComputedStyle(node).transitionDuration), "0s");
    const comparison = await browser.newPage({ viewport: { width: 1360, height: 920 } });
    await checkSurfaces(comparison, base);
    await comparison.close();
    console.log("Light and dark snapshots settled, saved theme preserved, interactive motion enabled.");
  } finally {
    await server.close();
  }
} finally {
  await browser.close();
}
