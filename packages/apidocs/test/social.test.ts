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
    // The Elide preset draws its cards light: a pale ground lit by its accent, the purple of its light scheme.
    const elide = resolveTheme({ extends: "elide" });
    expect(type.card).toContain("background:#ffffff");
    expect(type.card).toContain(elide.tokens!.light!["accent"]!.replace(/\)$/, " / 0.3)"));
    // The dark variant draws the same card on near-black.
    const dark = render(fixture, { baseUrl, extends: "elide", socialCard: { scheme: "dark" } }, { compact: true });
    expect((dark[cards(dark).find(p => /Geometry/.test(p))!] as CardRef).card).toContain("background:#0c0a12");
    // The foot carries the type's numbers from the model, and its language along the bar.
    expect(type.card).toMatch(/>\d+<\/span><span[^>]*>methods</);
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
    expect(card).toContain("color:#02873f");
    expect(card).toContain("↑ 0.4");
    expect(card).toContain("color:#c50516");
    expect(card).toContain(">+1,200<");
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
