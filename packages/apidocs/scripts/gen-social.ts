/**
 * Generates the presets' link-preview images, 1200 by 630 as Open Graph expects, with the card system the per-page
 * cards use (src/social.tsx), drawn by Takumi:
 * - artwork/social-elide.png: the dark lockup from @elide-dev/brand on the Elide preset's dark surface;
 * - artwork/social-neutral.png: the neutral preset's favicon mark, unbranded, on its light page color.
 * Committed, so builds need no image tooling; run it again when the artwork or the card design changes.
 *
 *   bun scripts/gen-social.ts          # rewrite the images
 *   bun scripts/gen-social.ts --check  # exit 1 when one is stale
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolveTheme } from "../src/theme";
import { brandCardMarkup, CARD_FONT, CARD_HEIGHT, CARD_WIDTH, cardInk } from "../src/social";
import { rasterize } from "../src/social-takumi";

const require = createRequire(import.meta.url);
const wasm = readFileSync(require.resolve("@takumi-rs/wasm/takumi_wasm_bg.wasm"));
const font = readFileSync(require.resolve(`@fontsource-variable/jetbrains-mono/files/${CARD_FONT.asset.replace(/^fonts\//, "")}`));
const elide = resolveTheme({ extends: "elide" });
const neutral = resolveTheme({ socialCard: { scheme: "light" } });

const cards = {
  "social-elide.png": brandCardMarkup({
    ink: cardInk(elide), logo: elide.logo!.dark!, logoHeight: 64,
    title: "API reference", subtitle: "Types, members and guides, generated from source by Elide.",
  }),
  "social-neutral.png": brandCardMarkup({
    ink: cardInk(neutral), logo: neutral.favicon!, logoHeight: 112,
    title: "API reference", subtitle: "Types, members and guides, generated from source.",
  }),
};
const pngs = await rasterize(wasm, Object.values(cards).map(card => ({ card, font, family: CARD_FONT.family, width: CARD_WIDTH, height: CARD_HEIGHT })));
const check = process.argv.includes("--check");
let stale = false;
Object.keys(cards).forEach((name, i) => {
  const target = fileURLToPath(new URL(`../artwork/${name}`, import.meta.url));
  if (!check) return (writeFileSync(target, pngs[i]!), console.log(`wrote ${target}`));
  if (!Buffer.from(pngs[i]!).equals(readFileSync(target))) (stale = true), console.error(`artwork/${name} is stale: run bun scripts/gen-social.ts`);
});
if (stale) process.exit(1);
