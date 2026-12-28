// Start the installed desktop editor with a fresh profile for each theme.
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { previewModes } from "../fixtures/modes.mjs";

const { _electron } = createRequire(resolve("apps/storybook/package.json"))("playwright");
const [, , executablePath, out] = process.argv;
const extensions = join(process.env.HOME, "extensions");
const extension = readdirSync(extensions).find(name => name.startsWith("elide-dev.elide-themes-"));
assert(extension, "Code did not install the Elide VSIX");
const face = process.env.THEME_FONT || "JetBrains Mono";
const sample = join(process.env.HOME, "Build report");
const file = join(sample, "summary.ts");

for (const mode of previewModes) {
  const theme = JSON.parse(readFileSync(join(extensions, extension, "themes", `elide-${mode}.json`)));
  const profile = join(process.env.HOME, mode);
  mkdirSync(join(profile, "User"), { recursive: true });
  writeFileSync(join(profile, "User/settings.json"), JSON.stringify({
    "workbench.colorTheme": theme.name,
    "workbench.startupEditor": "none",
    "workbench.tips.enabled": false,
    "workbench.secondarySideBar.defaultVisibility": "hidden",
    "editor.fontFamily": `'${face}', 'Symbols Nerd Font Mono'`,
    "editor.fontSize": 16,
    "editor.lineHeight": 25,
    "editor.minimap.enabled": false,
    "editor.cursorBlinking": "solid",
    "editor.lightbulb.enabled": "off",
    "telemetry.telemetryLevel": "off",
    "update.mode": "none",
    "extensions.autoUpdate": "off",
    "extensions.autoCheckUpdates": false,
    "chat.disableAIFeatures": true,
    "window.titleBarStyle": "custom",
    "window.menuBarVisibility": "hidden",
  }));
  const app = await _electron.launch({
    executablePath,
    args: [
      "--force-device-scale-factor=1", "--disable-gpu", "--disable-updates", "--disable-telemetry",
      "--skip-welcome", "--skip-release-notes", "--disable-workspace-trust",
      `--user-data-dir=${profile}`, `--extensions-dir=${extensions}`, sample, file,
    ],
  });
  try {
    const page = await app.firstWindow();
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1200, 760));
    // Refuse to capture a fallback theme or font.
    await page.waitForFunction(colors => {
      const workbench = document.querySelector(".monaco-workbench");
      if (!workbench || !workbench.querySelector(".view-lines")?.innerText.includes("compiler")) return false;
      const style = getComputedStyle(workbench);
      return ["editor.background", "editor.foreground", "sideBar.background", "editorError.foreground"].every(key =>
        style.getPropertyValue("--vscode-" + key.replace(".", "-")).trim().toLowerCase() === colors[key].toLowerCase());
    }, theme.colors);
    await page.evaluate(() => document.fonts.ready);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId, selector: ".monaco-editor .view-lines .view-line span span",
    });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    assert(fonts.some(font => font.familyName === face), `Missing ${face}`);
    // Include the selection and cursor in the comparison.
    await page.keyboard.press("Control+Home");
    const lines = readFileSync(file, "utf8").split("\n");
    for (const line of lines) {
      if (line.includes("const missed")) break;
      await page.keyboard.press("ArrowDown");
    }
    await page.keyboard.press("Shift+End");
    await page.locator(".monaco-editor .selected-text").first().waitFor();
    // Wait for TypeScript to resolve the active function and finish the startup progress item.
    await page.locator(".monaco-breadcrumbs").getByText("summary", { exact: true }).first().waitFor();
    await page.locator(".monaco-editor .squiggly-error").first().waitFor();
    // Source control reads the repository after the window opens.
    await page.locator(".monaco-editor .dirty-diff-glyph").first().waitFor();
    await page.locator(".explorer-folders-view .monaco-decoration-badge, .explorer-folders-view .monaco-decoration-bubble-badge").first().waitFor();
    await page.locator(".statusbar").getByText(/Analyzing .*dependencies/).waitFor({ state: "hidden" });
    await page.mouse.move(800, 360);
    await page.mouse.wheel(0, -760);
    await page.mouse.move(0, 0);
    await page.waitForFunction(() => {
      const editor = document.querySelector(".monaco-editor");
      const line = editor?.querySelector(".view-line");
      return line && Math.abs(line.getBoundingClientRect().y - editor.getBoundingClientRect().y) < 1;
    });
    const path = join(out, `vscode-${mode}.png`);
    await page.screenshot({ path, animations: "disabled" });
    console.log(`${theme.name} · ${face} · ${path}`);
  } finally {
    await app.close();
  }
}
