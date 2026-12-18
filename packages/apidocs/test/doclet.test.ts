import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { samples } from "../samples";
import { docletSymbols, render, type Model } from "../src";
import { validate } from "./validate";

const model: Model = {
  ...samples.java,
  build: {
    classes: { "com.example.geo.Shapes": [{ artifact: "lib", major: 65, minor: 65535, release: 21 }] },
    artifacts: [{ id: "lib", name: "geo.jar", format: "jar", modules: [{ name: "geo", exports: ["com.example.geo"] }],
      releases: [21], multiRelease: true }],
    nativeConfigs: [{ name: "reflect-config.json", artifact: "lib", json: '[{"name":"com.example.geo.Shapes","allPublicMethods":true}]' }],
    attachments: [{ name: "report", kind: "native-image", file: "build-info/downloads/attachment-1.zip",
      preview: "build-info/previews/report-1.html", summary: { failures: "0" } }],
  },
};

test("links Java declarations to release-specific build evidence and defers report frames", () => {
  expect(validate(model)).toEqual([]);
  const files = render(model, {}, { compact: true });
  expect(files["com/example/geo/Shapes.html"]).toContain("Java 21 · bytecode 65.65535 (preview)");
  expect(files["build-info/jvm-artifacts.md"]).toContain("META-INF/versions/21/");
  expect(files["build-info/native-image.html"]).toContain("<template><iframe");
  expect(files["build-info/native-image.html"]).toContain('sandbox="allow-scripts"');
  expect(files["build-info/native-image.md"]).toContain("allPublicMethods");
  expect(files["build-info/attachments.md"]).toContain("failures");
  expect(files["contracts.ndjson"]).toContain("Shapes");
  expect(render(samples.java)["build-info/attachments.html"]).toBeUndefined();
});

test("scopes overloads to a module and preserves HTML and Markdown fragments", () => {
  const symbols = docletSymbols(model, "core", "v2/api/core");
  const method = symbols.find(s => s.signature === "area(Circle)")!;
  expect(method.href).toBe("v2/api/core/com/example/geo/Shapes.html#area(com.example.geo.Circle)");
  expect(method.markdownHref).toBe(method.href!.replace(".html#", ".md#"));
  expect(docletSymbols(model, "sdk").some(s => s.id === method.id)).toBe(false);
  expect(new Set(symbols.map(s => s.id)).size).toBe(symbols.length);
});

test("catalog combines local search with sibling modules and compares versions", () => {
  const root = mkdtempSync(join(tmpdir(), "catalog-"));
  try {
    const files = render(samples.java);
    for (const [name, text] of Object.entries(files)) {
      if (typeof text !== "string") continue;
      const dest = join(root, "site", name);
      mkdirSync(join(dest, ".."), { recursive: true });
      writeFileSync(dest, text);
    }
    for (const asset of ["apidocs.css", "favicon.svg", "logo-light.svg", "logo-dark.svg"]) {
      writeFileSync(join(root, "site/assets", asset), "");
    }
    const manifest = join(root, "catalog.json");
    writeFileSync(manifest, JSON.stringify({ latest: "v2", versions: [
      { id: "v2", modules: { core: "site", sdk: "site" } }, { id: "v1", modules: { core: "site" } },
    ] }));
    execFileSync(process.execPath, ["dist/catalog.mjs", "build", manifest, join(root, "out")]);
    const read = (file: string) => readFileSync(join(root, "out/latest", file), "utf8");
    for (const [file, prefix] of [["../index.html", "latest/"], ["index.html", ""], ["changes/v1.html", "../"]] as const) {
      const html = read(file);
      expect(html).toContain('<nav aria-label="Catalog">');
      expect(html).toContain(`href="${prefix}../index.html">All versions`);
      expect(html).toContain(`href="${prefix}index.html">Modules · v2`);
      expect(html).toContain(`href="${prefix}api/core/assets/apidocs.css"`);
      expect(html).toContain(`href="${prefix}api/core/assets/favicon.svg"`);
      expect(html).toContain(`src="${prefix}api/core/assets/logo-dark.svg"`);
      expect(html).toContain(`href="${prefix}api/core/assets/theme.css"`);
      expect(html).not.toMatch(/(?:\{|;)(?:min-|max-)?(?:width|height):/);
    }
    expect(read("index.html")).toContain('<eld-docs-catalog-search label="Search all modules"');
    expect(read("search.js")).toContain("eld-docs-catalog-search");
    expect(read("../index.html")).toContain("Latest · v2");
    expect(read("changes/v1.html")).toContain("Added module sdk");
    expect(read("api/core/index.html")).toContain("Versions and modules");
    expect(read("api/core/assets/search-index.js")).toContain("../sdk/");
    expect(read("api/core/assets/search-index.js")).toContain("Shapes#area(com.example.geo.Circle)");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
