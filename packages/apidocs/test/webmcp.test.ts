import { expect, test } from "bun:test";
import { chromium } from "playwright";
import { samples } from "../samples";
import { render } from "../src/render";

test("experimental browser tools are opt-in, lazy and scoped to the docs site", async () => {
  const pages = render(samples.java, { webMcp: true });
  expect(render(samples.java)["index.html"]).not.toContain("apidocs:webmcp");
  const browser = await chromium.launch({ args: ["--enable-experimental-web-platform-features"] });
  try {
    const page = await browser.newPage();
    const files = new Set<string>();
    await page.route("https://docs.test/**", async route => {
      const file = new URL(route.request().url()).pathname.slice("/java/".length);
      files.add(file);
      const item = pages[file];
      if (!item || (typeof item !== "string" && !("asset" in item))) return route.abort();
      const body = typeof item === "string" ? item : await Bun.file(new URL("../dist/assets/" + item.asset, import.meta.url)).arrayBuffer();
      await route.fulfill({ body: typeof body === "string" ? body : Buffer.from(body),
        contentType: file.endsWith(".js") ? "text/javascript" : file.endsWith(".html") ? "text/html" : "text/css" });
    });
    await page.goto("https://docs.test/java/index.html");
    expect(files.has("assets/search-index.js")).toBe(false);
    const result = await page.evaluate(async () => {
      const ctx = (document as Document & { modelContext: {
        getTools(): Promise<{ name: string }[]>;
        executeTool(tool: object, args: object): Promise<string>;
      } }).modelContext;
      const tools = await ctx.getTools();
      const invoke = async (name: string, args: object) =>
        JSON.parse(await ctx.executeTool(tools.find(t => t.name === name)!, args));
      return [await invoke("search_docs", { query: "Shapes" }), await invoke("get_docs_page", {})];
    });
    expect(result[0].results[0].url).toContain("/java/com/example/geo/Shapes.html");
    expect(result[0].results.length).toBeLessThanOrEqual(8);
    expect(result[1].formats[0].url).toBe("https://docs.test/java/index.md");
  } finally {
    await browser.close();
  }
}, 20_000);
