/**
 * Link-preview cards (src/social.tsx): with the site's address, the overview and each guide, package and type page get
 * a card of their own, which the page's head names; Takumi draws each one (src/social-takumi.ts).
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { renderPage } from "../src/astro";
import type { Model } from "../src/model";
import { type CardRef, render } from "../src/render";
import { rasterize } from "../src/social-takumi";
import { BRAND_INK, statCardMarkup } from "../src/social";
import { resolveTheme } from "../src/theme";
import { fileURLToPath } from "node:url";
import { guidesModel, importMarkdown, readSuite } from "../src/import";

const require = createRequire(import.meta.url);
const fixture: Model = JSON.parse(readFileSync(new URL("fixtures/fixture-java.api.json", import.meta.url), "utf8"));
const baseUrl = "https://docs.example.dev/fixture/";
const cards = (out: Record<string, unknown>) => Object.keys(out).filter(path => path.startsWith("social/")).sort();
const ogImage = (html: string) => /<meta\s+property="?og:image"? content="?([^"\s>]+)/.exec(html)?.[1];

describe("link-preview cards", () => {
  test("need the site's address, and a theme can turn them off", () => {
    expect(cards(render(fixture, {}))).toEqual([]);
    expect(cards(render(fixture, { baseUrl, socialCard: false }))).toEqual([]);
  });

  test("the overview, each package and each type get one, and the page's head names it", () => {
    const out = render(fixture, { baseUrl }, { compact: true });
    const pages = Object.keys(out).filter(p => p.endsWith(".html") && !/^(index-all|packages|types|deprecated|404)\.html$/.test(p));
    expect(cards(out)).toEqual(pages.map(p => `social/${p.replace(/\.html$/, ".png")}`).sort());
    for (const page of pages) {
      expect(ogImage(out[page] as string)).toBe(`${baseUrl}social/${page.replace(/\.html$/, ".png")}`);
    }
    // An index page has no card of its own: it names the theme's image.
    expect(ogImage(out["index-all.html"] as string)).toBe(`${baseUrl}assets/social/neutral.png`);
  });

  test("a card carries the page's kind, title, declaration and summary, in the theme's colors", () => {
    const out = render(fixture, { baseUrl, extends: "elide" }, { compact: true });
    const type = Object.entries(out).find(([path]) => /social\/.*Geometry\.png$/.test(path))![1] as CardRef;
    expect(type.card).toContain("Geometry");
    expect(type.card).toContain("Class");
    // The Elide preset draws its cards light, flat on its own ground, with nothing glowing.
    const elide = resolveTheme({ extends: "elide" });
    expect(type.card).toContain(`background:${elide.tokens!.light!["bg"]!}`);
    expect(type.card).not.toContain("radial-gradient");
    // The dark variant draws the same card on the dark ground.
    const dark = render(fixture, { baseUrl, extends: "elide", socialCard: { scheme: "dark" } }, { compact: true });
    expect((dark[cards(dark).find(p => /Geometry/.test(p))!] as CardRef).card).toContain(`background:${elide.tokens!.dark!["bg"]!}`);
    // The foot carries the type's numbers from the model, each over its label, and its language along the bar.
    expect(type.card).toMatch(/>\d+<\/span><\/div><div[^>]*><span[^>]*>methods</);
    expect(type.card).toContain(">Java<");
    // Geist sets the title, Google Sans Flex the values, Inter the labels, JetBrains Mono the declaration.
    expect(type.fonts.map(f => f.family)).toEqual(["Geist", "Google Sans Flex", "Inter", "JetBrains Mono"]);
    expect(type.card).toContain("font-family:Geist");
  });

  test("each guide gets one", () => {
    const suite = readSuite(fileURLToPath(new URL("../samples/guides", import.meta.url)));
    const out = render(guidesModel(importMarkdown(suite.files, { suite: "markdown", assets: suite.assets }), { name: "Geo user guide", version: "2.0" }), { baseUrl }, { compact: true });
    const guides = Object.keys(out).filter(p => p.endsWith(".html") && !/^(index-all|packages|types|deprecated|404)\.html$/.test(p));
    expect(guides.length).toBeGreaterThan(1);
    expect(cards(out)).toEqual(guides.map(p => `social/${p.replace(/\.html$/, ".png")}`).sort());
    const card = out[cards(out).find(p => p !== "social/index.png")!] as CardRef;
    expect((out["social/index.png"] as CardRef).card).not.toContain("packages<");
    expect(card.card).toContain(">Guide<");
  });

  test("any page of the ecosystem is a card from its data: a figure in its outcome's color, its runs, its numbers", () => {
    const card = statCardMarkup({
      ink: BRAND_INK.light, kind: "Tests", title: "Conformance suite",
      figure: { value: "98.6%", label: "passing", tone: "good", change: { value: "0.4", direction: "up" }, series: [{ value: 97 }, { value: 98.6 }] },
      stats: { metrics: [{ value: 37, label: "failed", tone: "bad" }], diff: { added: 1200, removed: 40 } },
    });
    expect(card).toContain(">98.6%<");
    expect(card).toContain("color:#00732f");
    expect(card).toContain("↑ 0.4");
    expect(card).toContain("color:#a81b1e");
    expect(card).toContain(">+1,200<");
  });

  test("an outcome carries a mark beside its color, and a removed line is not drawn as a failure", () => {
    const card = statCardMarkup({
      ink: BRAND_INK.light, title: "Parser", stats: { metrics: [{ value: 2, label: "errored", tone: "bad" }, { value: 9, label: "skipped" }], diff: { added: 10, removed: 90 } },
    });
    const marks = [...card.matchAll(/data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g)].map(m => atob(m[1]!));
    // The failure's cross, in its red; the skipped count has no mark.
    expect(marks.filter(svg => svg.includes('stroke="#a81b1e"'))).toHaveLength(1);
    expect(card).toMatch(/color:#4d595c[^>]*>−90</);
  });

  test("a pull request, a release or a benchmark is the same card: its state, a table of bars from zero, every language", () => {
    const card = statCardMarkup({
      ink: BRAND_INK.dark, state: { label: "Merged", icon: "merge" }, kind: "Pull request", title: "Faster startup",
      table: { title: "Downloads", unit: "compressed", rows: [{ label: "linux-amd64.tgz", value: "48.2 MB", weight: 48.2 }, { label: "macos-arm64.tgz", value: "24.1 MB", weight: 24.1, emphasis: true }] },
      stats: { languages: ["Kotlin", "Java", "Rust", "TypeScript", "Python", "Shell", "Pkl"].map((name, i) => ({ name, weight: 7 - i })) },
    });
    expect(card).toContain(">Merged<");
    expect(card).toContain(">48.2 MB<");
    // The largest row fills the track, and the other is drawn in proportion to it.
    expect(card).toContain("width:100%");
    expect(card).toContain("width:50%");
    // Five languages are named and the rest are counted together.
    expect(card).toContain(">Python<");
    expect(card).not.toContain(">Shell<");
    expect(card).toContain(">Other 11%<");
  });

  test("a served site has none: its pages name the theme's image", () => {
    const page = renderPage(fixture, "index", { baseUrl }, { base: "/" });
    expect(page.head).not.toContain("social/index.png");
  });

  test("Takumi draws a card as a 1200 by 630 PNG", async () => {
    const out = render(fixture, { baseUrl }, { compact: true });
    const card = out["social/index.png"] as CardRef;
    const wasm = readFileSync(require.resolve("@takumi-rs/wasm/takumi_wasm_bg.wasm"));
    const fonts = card.fonts.map(f => {
      const file = f.asset.replace(/^fonts\//, "");
      return { family: f.family, data: readFileSync(require.resolve(`@fontsource-variable/${file.replace(/-latin-.*$/, "")}/files/${file}`)) };
    });
    const [png] = await rasterize(wasm, [{ card: card.card, fonts, width: 1200, height: 630 }]);
    expect([...png!.slice(1, 4)].map(c => String.fromCharCode(c)).join("")).toBe("PNG");
    const view = new DataView(png!.buffer, png!.byteOffset);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
  });
});
