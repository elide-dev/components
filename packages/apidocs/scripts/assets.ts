/**
 * Completes dist/: the stylesheet, the fonts and social image the Elide preset
 * names, the runner, and the JSON Schema, beside the two bundles Vite wrote.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { elide } from "../src/presets/elide";
import { CARD_FONT_LIST } from "../src/social";

const require = createRequire(import.meta.url);
const pkg = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
mkdirSync(pkg("dist/assets/fonts"), { recursive: true });
mkdirSync(pkg("dist/assets/social"), { recursive: true });
copyFileSync(pkg("artwork/social-elide.png"), pkg("dist/assets/social/elide.png"));
copyFileSync(pkg("artwork/social-neutral.png"), pkg("dist/assets/social/neutral.png"));
// The stylesheet, minified for the browsers the pages are for: current ones, so nothing is lowered or prefixed.
// lightningcss is Vite's own, resolved through it.
type Lightning = { transform(options: { filename: string; code: Uint8Array; minify: boolean }): { code: Uint8Array } };
const { transform } = createRequire(require.resolve("vite"))("lightningcss") as Lightning;
const css = transform({ filename: "apidocs.css", code: readFileSync(pkg("src/styles/apidocs.css")), minify: true });
writeFileSync(pkg("dist/assets/apidocs.css"), css.code);
copyFileSync(pkg("src/runner.mjs"), pkg("dist/runner.mjs"));
copyFileSync(pkg("schema/apidocs-1.schema.json"), pkg("dist/apidocs-1.schema.json"));
// The preset's fonts, and the link-preview cards' (src/social.tsx), which the runner draws every theme's cards in.
for (const font of [...(elide.fonts ?? []), ...CARD_FONT_LIST]) {
  const file = font.asset.slice("fonts/".length);
  const family = file.replace(/-latin-.*$/, "");
  copyFileSync(require.resolve(`@fontsource-variable/${family}/files/${file}`), pkg(`dist/assets/${font.asset}`));
}
// The link-preview rasterizer (src/social-takumi.ts): one module with Takumi's bindings, and its WebAssembly beside
// it. The runner loads both only for a site with cards.
mkdirSync(pkg("dist/social"), { recursive: true });
const takumi = await Bun.build({ entrypoints: [pkg("src/social-takumi.ts")], target: "node", format: "esm", minify: true });
if (!takumi.success) throw new AggregateError(takumi.logs, "bundling src/social-takumi.ts failed");
writeFileSync(pkg("dist/social/takumi.mjs"), await takumi.outputs[0]!.text());
copyFileSync(require.resolve("@takumi-rs/wasm/takumi_wasm_bg.wasm"), pkg("dist/social/takumi.wasm"));
// Keep the catalog CLI self-contained for hosts that extract just this file.
const client = await Bun.build({ entrypoints: [pkg("src/catalog-search.ts")], target: "browser", format: "iife", minify: true });
if (!client.success) throw new AggregateError(client.logs, "bundling src/catalog-search.ts failed");
writeFileSync(pkg("dist/catalog.mjs"),
  "const catalogClient = " + JSON.stringify(await client.outputs[0]!.text()) + ";\n" + readFileSync(pkg("src/catalog.mjs"), "utf8"));
copyFileSync(pkg("takumi.txt"), pkg("dist/social/takumi.txt"));
