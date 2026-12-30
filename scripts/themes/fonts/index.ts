import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { marks } from "./marks";
import sources from "./sources.json";

type Files = Record<string, string | Uint8Array<ArrayBuffer>>;

async function download(url: string, attempt = 1): Promise<Uint8Array<ArrayBuffer>> {
  let response: Response | undefined;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (response.ok) return new Uint8Array(await response.arrayBuffer());
    await response.body?.cancel();
  } catch (error) {
    if (attempt >= 3) throw new Error(`Failed to download ${url}`, { cause: error });
  }
  if (response && !response.ok) {
    const status = response.status;
    const transient = status === 408 || status === 429 || status >= 500;
    if (!transient || attempt >= 3) throw new Error(`${url}: HTTP ${status}`);
  }
  await Bun.sleep(1000 * attempt);
  return download(url, attempt + 1);
}

async function desktop(path: string, source: { url: string; sha256: string }) {
  // Pre-fetched mirrors have the same layout and pass exactly the same checks as upstream.
  const mirror = process.env["ELIDE_FONT_SOURCE_DIR"];
  const bytes = mirror ? await Bun.file(join(mirror, path)).bytes() : await download(source.url);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), source.sha256, `Unexpected font input: ${path}`);
  return bytes;
}

export async function fontFiles(): Promise<Files> {
  const files: Files = {};
  for (const name of ["README.md", "install.sh", "install.ps1", "sources.json"]) {
    files[name] = await Bun.file(join(import.meta.dir, name)).text();
  }

  // Preserve manifest order even when the downloads finish in a different order.
  const entries = Object.entries(sources);
  const downloads = await Promise.all(entries.map(([name, source]) => desktop(name, source)));
  const sums: string[] = [];
  for (const [i, [name, source]] of entries.entries()) {
    files[name] = downloads[i]!;
    if (name.startsWith("desktop/")) {
      assert("name" in source && /^desktop\/[A-Za-z0-9-]+\.ttf$/.test(name), name);
      sums.push(`${source.sha256}  ${name.slice("desktop/".length)}`);
    }
  }
  files["desktop/SHA256SUMS"] = sums.join("\n") + "\n";

  // Inline the pinned names so the browser works even on file:// without a server.
  const names = JSON.parse(new TextDecoder().decode(files["glyphnames.json"] as Uint8Array)) as Record<string, { char: string }>;
  const icons = Object.entries(names).filter(([key, glyph]) =>
    key !== "METADATA" && !/\p{Emoji_Presentation}/u.test(glyph.char));
  assert.equal(new Set(icons.map(([, glyph]) => glyph.char)).size, 10616);
  for (const [file, svg] of marks()) files[`web/marks/${file}`] = svg;
  files["web/marks/LICENSE-MIT"] = await Bun.file("LICENSE-MIT").text();
  const elide = ["outline", "12", "10", "8"].flatMap((size, i) =>
    ["light", "dark"].map((mode, j) => [`elide-${size}_${mode}`, String.fromCodePoint(0xe106 + 2 * i + j)]));
  const template = await Bun.file(join(import.meta.dir, "icons.html")).text();
  files["icons.html"] = template.replace("/* ICONS */", () =>
    JSON.stringify([...elide, ...icons.map(([name, glyph]) => [name, glyph.char])]).replaceAll("<", "\\u003c"));

  // Preserve Fontsource's Unicode ranges and relative URLs, including non-Latin subsets.
  const css: string[] = [];
  for (const family of ["inter", "instrument-sans", "jetbrains-mono", "noto-sans-arabic", "geist", "google-sans-flex"]) {
    const root = join("packages/tokens/node_modules/@fontsource-variable", family);
    files[`web/licenses/${family}.txt`] = await Bun.file(join(root, "LICENSE")).text();
    const styles = ["google-sans-flex", "noto-sans-arabic"].includes(family) ? ["wght"] : ["wght", "wght-italic"];
    for (const style of styles) {
      const sheet = await Bun.file(join(root, style + ".css")).text();
      const urls = [...sheet.matchAll(/url\(\.\/(files\/[\w-]+\.woff2)\)/g)];
      assert(urls.length && urls.length === sheet.split("url(").length - 1, `Unexpected font URLs: ${family}/${style}`);
      for (const [, path] of urls) files["web/" + path] = await Bun.file(join(root, path!)).bytes();
      css.push(sheet);
    }
  }
  files["web/fonts.css"] = css.join("\n");
  return files;
}
