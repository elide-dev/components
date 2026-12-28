/**
 * Generates the presets' link-preview images, 1200 by 630 as Open Graph expects, with the card system the per-page
 * cards use (src/social.tsx), drawn by Takumi:
 * - artwork/social-elide.png: Elide's light card, the lockup on its grey-green ground;
 * - artwork/social-neutral.png: the neutral preset's favicon mark, unbranded, in its own accent.
 * It also draws the card system's layouts from sample data, one image each in artwork/cards/, light and dark: an API
 * type page (from the test fixture), a pull request, a release with its downloads, a repository, a package with its
 * sizes, a benchmark, a test report and a blog post. They show the system to a reviewer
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
const pull = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide-dev/elide #2214", state: { label: "Open", icon: "pull" }, kind: "Pull request", trail: "kotlin-incremental into main",
  title: "Compile only the Kotlin files that changed", summary: "Tracks each file's public surface, so an edit to a function body rebuilds one file.",
  table: {
    title: "Clean build, 400 files", unit: "seconds",
    rows: [{ label: "this branch", value: "6.8", weight: 6.8, note: "2.9× faster", emphasis: true, tone: "good" }, { label: "main", value: "19.6", weight: 19.6 }],
  },
  stats: {
    metrics: [{ value: "128 of 128", label: "checks passed", tone: "good" }, { value: 14, label: "commits", icon: "commit" }, { value: 3, label: "reviews", icon: "people" }, { value: 27, label: "comments", icon: "comment" }],
    diff: { added: 2_418, removed: 611, files: 46 },
    languages: [{ name: "Kotlin", weight: 71 }, { name: "Java", weight: 18 }, { name: "Rust", weight: 11 }],
  },
});
const release = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide-dev/elide", state: { label: "Latest", icon: "tag" }, kind: "Release", trail: "Dec 17, 2026",
  title: "Elide 1.0.0", summary: "Native image builds by default, a faster Kotlin compiler, and Python 3.12.",
  table: {
    title: "Downloads", unit: "compressed",
    rows: [
      { label: "linux-amd64.tgz", value: "48.2 MB", weight: 48.2 }, { label: "linux-arm64.tgz", value: "46.9 MB", weight: 46.9 },
      { label: "macos-arm64.tgz", value: "44.1 MB", weight: 44.1 }, { label: "windows-amd64.zip", value: "51.7 MB", weight: 51.7 },
    ],
  },
  stats: {
    metrics: [{ value: 214, label: "commits", icon: "commit" }, { value: 18, label: "contributors", icon: "people" }, { value: "31.4k", label: "downloads", icon: "download" }],
    diff: { added: 48_210, removed: 12_904, files: 1_318 },
    languages: [{ name: "Kotlin", weight: 52 }, { name: "Java", weight: 21 }, { name: "Rust", weight: 14 }, { name: "TypeScript", weight: 9 }, { name: "Python", weight: 4 }],
  },
});
const repository = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "github.com/elide-dev/elide", kind: "Repository", trail: "Apache 2.0 or MIT",
  title: "elide-dev/elide", summary: "One runtime for Kotlin, Python and JavaScript, with a build tool and a test runner built in.",
  stats: {
    metrics: [
      { value: 4_812, label: "stars", icon: "star" }, { value: 212, label: "forks", icon: "fork" }, { value: 96, label: "contributors", icon: "people" },
      { value: 143, label: "issues", icon: "issue" }, { value: 37, label: "pull requests", icon: "pull" }, { value: "1.0.0", label: "latest", icon: "tag" },
    ],
    languages: [
      { name: "Kotlin", weight: 46.3 }, { name: "Rust", weight: 21.8 }, { name: "Java", weight: 14.2 }, { name: "TypeScript", weight: 9.1 },
      { name: "Python", weight: 5.4 }, { name: "Shell", weight: 1.9 }, { name: "Pkl", weight: 1.3 },
    ],
  },
});
const pack = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "npm install @elide-dev/components", kind: "Package", trail: "v0.14.0, React 19 and Preact 11",
  title: "@elide-dev/components", summary: "Code, terminal, report and documentation components, each its own entry point.",
  table: {
    title: "What a page downloads", unit: "gzip",
    rows: [
      { label: "copy-button", value: "1.4 kB", weight: 1.4 }, { label: "code-block", value: "9.8 kB", weight: 9.8 },
      { label: "test-report", value: "14.2 kB", weight: 14.2 }, { label: "terminal", value: "21.6 kB", weight: 21.6 },
      { label: "everything", value: "86.0 kB", weight: 86 },
    ],
  },
  stats: {
    metrics: [{ value: "12.9k", label: "weekly downloads", icon: "download" }, { value: 64, label: "components", icon: "package" }, { value: "98.2%", label: "covered", tone: "good" }],
    languages: [{ name: "TypeScript", weight: 88 }, { name: "CSS", weight: 12 }],
  },
});
const benchmark = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide.dev/bench", kind: "Benchmark", trail: "HTTP server, 64 connections",
  title: "Requests per second", summary: "Four runtimes on the same 16-core runner, ten seconds after a warmup.",
  table: {
    title: "Median of 10 runs", unit: "requests per second",
    rows: [
      { label: "Elide 1.0", value: "412k", weight: 412, note: "3.1×", emphasis: true, tone: "good" }, { label: "Bun 1.4", value: "298k", weight: 298, note: "2.2×" },
      { label: "Deno 2.6", value: "171k", weight: 171, note: "1.3×" }, { label: "Node 24", value: "133k", weight: 133, note: "1×" },
    ],
  },
  stats: { metrics: [{ value: "1.9 ms", label: "p99 latency", icon: "clock" }, { value: "8%", label: "faster than 0.9", tone: "good" }, { value: 0, label: "errors", tone: "good" }, { value: "41 MB", label: "peak memory" }] },
});
const tests = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide-dev/elide #2214", kind: "Tests", trail: "linux-amd64, main",
  title: "Conformance suite", summary: "Node API conformance, run on every merge.",
  figure: {
    value: "98.6%", label: "passing", tone: "good", change: { value: "0.4", direction: "up", tone: "good" },
    series: [96.1, 96.8, 97.0, 96.9, 97.7, 98.0, 98.2, 97.9, 98.2, 98.6].map(value => ({ value })),
  },
  stats: {
    metrics: [{ value: 11_842, label: "passed", tone: "good" }, { value: 37, label: "failed", tone: "warn" }, { value: 2, label: "errored", tone: "bad" }, { value: 128, label: "skipped" }, { value: "4m 12s", label: "duration", icon: "clock" }],
    languages: [{ name: "JavaScript", weight: 71 }, { name: "TypeScript", weight: 29 }],
  },
});
const post = (ink: CardInk): StatCard => ({
  ink, logo: mark(ink), note: "elide.dev/blog", kind: "Blog", trail: "Dec 17, 2026",
  title: "One runtime for Kotlin, Python and JavaScript, with no glue", summary: undefined,
  stats: { metrics: [{ value: 9, label: "minute read", icon: "clock" }, { value: 14, label: "code samples", icon: "code" }], languages: [{ name: "Kotlin", weight: 6 }, { name: "Python", weight: 5 }, { name: "JavaScript", weight: 3 }] },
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
  "cards/pull-request.png": statCardMarkup(pull(light)),
  "cards/pull-request-dark.png": statCardMarkup(pull(dark)),
  "cards/release.png": statCardMarkup(release(light)),
  "cards/release-dark.png": statCardMarkup(release(dark)),
  "cards/repository.png": statCardMarkup(repository(light)),
  "cards/repository-dark.png": statCardMarkup(repository(dark)),
  "cards/package.png": statCardMarkup(pack(light)),
  "cards/package-dark.png": statCardMarkup(pack(dark)),
  "cards/benchmark.png": statCardMarkup(benchmark(light)),
  "cards/benchmark-dark.png": statCardMarkup(benchmark(dark)),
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
