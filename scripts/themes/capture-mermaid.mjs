// Render the downloadable JSON with the same Mermaid and Chromium used for the API docs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { previewModes } from "./fixtures/modes.mjs";

const require = createRequire(resolve("packages/apidocs/package.json"));
const { chromium } = require("playwright");
const out = process.argv[2] ?? "dist/theme-previews";
const source = process.argv[3] ?? "dist/themes";
const rgb = hex => `rgb(${hex.match(/\w\w/g).map(pair => parseInt(pair, 16)).join(", ")})`;
await mkdir(out, { recursive: true });
const font = execFileSync("unzip", ["-p", join(source, "elide-fonts.zip"), "web/files/inter-latin-wght-normal.woff2"]);
const browser = await chromium.launch();
try {
  for (const mode of previewModes) {
    const config = JSON.parse(await readFile(join(source, `elide-${mode}.mermaid.json`), "utf8"));
    const classes = await readFile(join(source, `elide-${mode}.mermaid.mmd`), "utf8");
    const page = await browser.newPage({ offline: true, deviceScaleFactor: 1.5 });
    await page.setContent(`<!doctype html><style>
      @font-face {font-family: "Inter Variable"; src: url(data:font/woff2;base64,${font.toString("base64")}); font-weight: 100 900}
      main { display: inline-grid; justify-items: center; gap: 32px; padding: 32px; background: ${config.themeVariables.background} }
    </style><main></main>`);
    await page.addScriptTag({ path: require.resolve("mermaid/dist/mermaid.min.js") });
    await page.evaluate(async ({ theme, classes }) => {
      const loaded = await document.fonts.load('16px "Inter Variable"');
      if (!loaded.length) throw Error("Missing Inter");
      mermaid.initialize({ ...theme, startOnLoad: false });
      const samples = [
        `flowchart LR
  Source --> Build --> Test{Result?}
  Test -->|Passed| Publish:::elide-success
  Test -->|Failed| Review:::elide-warning
  Test -->|Crashed| Stop:::elide-error
${classes}`,
        "sequenceDiagram\n  participant Editor\n  participant Renderer\n  participant Cache\n  Editor->>Renderer: Open report\n  Renderer->>Cache: Request results\n  Cache-->>Renderer: 24,101 tests\n  Renderer-->>Editor: Show summary\n  Note over Editor,Renderer: Focus the count for details",
      ];
      for (const [i, text] of samples.entries()) {
        const { svg } = await mermaid.render("demo" + i, text);
        const host = document.querySelector("main");
        host.insertAdjacentHTML("beforeend", svg);
        // Mermaid's responsive SVG falls back to 300px in a shrink-to-fit container.
        const chart = host.lastElementChild;
        chart.style.width = chart.viewBox.baseVal.width + "px";
        chart.style.height = chart.viewBox.baseVal.height + "px";
      }
    }, { theme: config, classes });
    const diagrams = page.locator("main > svg");
    assert.equal(await diagrams.count(), 2);
    for (const role of ["warning", "success", "error"]) {
      const rule = classes.split("\n").find(line => line.includes(`classDef elide-${role} `));
      const color = rule?.match(/stroke:\s*(#[\da-f]{6})/i)?.[1];
      assert(color, `Missing elide-${role} stroke`);
      const shape = diagrams.first().locator(`.node.elide-${role} > :is(rect, polygon)`);
      assert.deepEqual(await shape.evaluate(node => {
        const style = getComputedStyle(node);
        return [style.stroke, style.strokeWidth];
      }), [rgb(color), "2px"]);
    }
    for (const diagram of await diagrams.all()) {
      const labels = await diagram.locator("text").evaluateAll(nodes => nodes.map(node => {
        const style = getComputedStyle(node);
        return [style.fontFamily, style.fill];
      }));
      const expected = rgb(config.themeVariables.textColor);
      assert(labels.some(([family, fill]) => family.includes("Inter") && fill === expected), JSON.stringify(labels));
    }
    await page.locator("main").screenshot({ path: join(out, `mermaid-${mode}.png`) });
    await page.close();
  }
} finally {
  await browser.close();
}
