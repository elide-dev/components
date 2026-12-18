/**
 * Generates the presets' link-preview images, 1200 by 630 as Open Graph expects, with the card system the per-page
 * cards use (src/social.tsx), drawn by Takumi:
 * - artwork/social-elide.png: Elide's light card, the lockup on a pale ground in its soft purple light;
 * - artwork/social-neutral.png: the neutral preset's favicon mark, unbranded, in its own accent.
 * It also draws the card system's layouts from sample data, one image each in artwork/cards/, light and dark: an API
 * type page (from the test fixture), a release, a benchmark report and a blog post. They show the system to a reviewer
 * and keep its look under --check; nothing ships them.
 * Committed, so builds need no image tooling; run it again when the artwork or the card design changes.
 *
 *   bun scripts/gen-social.ts          # rewrite the images
 *   bun scripts/gen-social.ts --check  # exit 1 when one is stale
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { Model } from "../src/model";
import { type CardRef, render } from "../src/render";
import { BRAND_INK, CARD_FONT_LIST, CARD_HEIGHT, CARD_WIDTH, type CardInk, cardInk, type StatCard, statCardMarkup } from "../src/social";
import { rasterize } from "../src/social-takumi";
import { resolveTheme } from "../src/theme";

const require = createRequire(import.meta.url);
const wasm = readFileSync(require.resolve("@takumi-rs/wasm/takumi_wasm_bg.wasm"));
const fonts = CARD_FONT_LIST.map(f => {
  const file = f.asset.replace(/^fonts\//, "");
  return { family: f.family, data: readFileSync(require.resolve(`@fontsource-variable/${file.replace(/-latin-.*$/, "")}/files/${file}`)) };
});
const elide = resolveTheme({ extends: "elide" });
const neutral = resolveTheme({ socialCard: { scheme: "light" } });
const mark = (ink: CardInk) => (ink.scheme === "dark" ? elide.logo!.dark! : elide.logo!.light!);

// The API reference's own card for a type page, from the test fixture, in each scheme.
const fixture: Model = JSON.parse(readFileSync(new URL("../test/fixtures/fixture-java.api.json", import.meta.url), "utf8"));
const typeCard = (scheme: "light" | "dark") => {
  const out = render(fixture, { baseUrl: "https://docs.elide.dev/geo/", extends: "elide", socialCard: { scheme } }, { compact: true });
  return (Object.entries(out).find(([path]) => /social\/.*Geometry\.png$/.test(path))![1] as CardRef).card;
};

// The ecosystem's layouts, each the stats contract filled in from a page's data.
const release = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "github.com/elide-dev/elide", kind: "Release", trail: "Dec 17, 2026",
  title: "Elide 1.0.0", summary: "Native image builds by default, a faster Kotlin compiler, and Python 3.12.",
  stats: {
    metrics: [{ value: 214, label: "commits" }, { value: 18, label: "contributors" }],
    diff: { added: 48_210, removed: 12_904, files: 1_318 },
    languages: [{ name: "Kotlin", weight: 52 }, { name: "Java", weight: 21 }, { name: "Rust", weight: 14 }, { name: "TypeScript", weight: 9 }, { name: "Python", weight: 4 }],
  },
});
const benchmark = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide.dev/bench", kind: "Benchmark", trail: "HTTP server, 64 connections",
  title: "Requests per second", summary: "Elide 1.0 against Node 24, Bun 1.4 and Deno 2.6, on the same 16-core runner.",
  figure: {
    value: "3.1×", label: "vs Node", tone: "good", change: { value: "8%", direction: "up", tone: "good" },
    series: [2.4, 2.5, 2.5, 2.7, 2.6, 2.8, 2.9, 2.87, 3.0, 3.1].map(value => ({ value })),
  },
  stats: { metrics: [{ value: "412k", label: "req/s" }, { value: "1.9 ms", label: "p99" }, { value: 0, label: "errors", tone: "good" }] },
});
const tests = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide-dev/elide #2214", kind: "Tests", trail: "linux-amd64, main",
  title: "Conformance suite", summary: "Node API conformance, run on every merge.",
  figure: {
    value: "98.6%", label: "passing", tone: "good", change: { value: "0.4", direction: "up", tone: "good" },
    series: [96.1, 96.8, 97.0, 96.9, 97.7, 98.0, 98.2, 97.9, 98.2, 98.6].map(value => ({ value })),
  },
  stats: {
    metrics: [{ value: 11_842, label: "passed", tone: "good" }, { value: 37, label: "failed", tone: "bad" }, { value: 128, label: "skipped" }, { value: "4m 12s" }],
    languages: [{ name: "JavaScript", weight: 71 }, { name: "TypeScript", weight: 29 }],
  },
});
const post = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide.dev/blog", kind: "Blog", trail: "Sam Gammon, Dec 17",
  title: "One runtime for Kotlin, Python and JavaScript, with no glue", summary: undefined,
  stats: { metrics: [{ value: 9, label: "min read" }, { value: 14, label: "samples" }], languages: [{ name: "Kotlin", weight: 6 }, { name: "Python", weight: 5 }, { name: "JavaScript", weight: 3 }] },
});

const light = BRAND_INK.light as CardInk;
const dark = BRAND_INK.dark as CardInk;
const cards: Record<string, string> = {
  "social-elide.png": statCardMarkup({
    ink: cardInk(elide), logo: elide.logo!.light!, kind: "API reference", note: "elide.dev",
    title: "Types, members and guides", summary: "Generated from source by Elide, with the numbers each page carries.",
  }),
  "social-neutral.png": statCardMarkup({
    ink: cardInk(neutral), product: "API reference",
    title: "Types, members and guides", summary: "Generated from source, with the numbers each page carries.",
  }),
  "cards/api-type.png": typeCard("light"),
  "cards/api-type-dark.png": typeCard("dark"),
  "cards/release.png": statCardMarkup(release(light)),
  "cards/release-dark.png": statCardMarkup(release(dark)),
  "cards/benchmark.png": statCardMarkup(benchmark(light)),
  "cards/tests.png": statCardMarkup(tests(light)),
  "cards/tests-dark.png": statCardMarkup(tests(dark)),
  "cards/post.png": statCardMarkup(post(light)),
};
const pngs = await rasterize(wasm, Object.values(cards).map(card => ({ card, fonts, width: CARD_WIDTH, height: CARD_HEIGHT })));
const check = process.argv.includes("--check");
let stale = false;
mkdirSync(fileURLToPath(new URL("../artwork/cards", import.meta.url)), { recursive: true });
Object.keys(cards).forEach((name, i) => {
  const target = fileURLToPath(new URL(`../artwork/${name}`, import.meta.url));
  if (!check) return (writeFileSync(target, pngs[i]!), console.log(`wrote ${target}`));
  let current: Buffer | undefined;
  try { current = readFileSync(target); } catch { /* missing: stale */ }
  if (!current || !Buffer.from(pngs[i]!).equals(current)) (stale = true), console.error(`artwork/${name} is stale: run bun scripts/gen-social.ts`);
});
if (stale) process.exit(1);
