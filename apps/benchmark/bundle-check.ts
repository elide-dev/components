import { gzipSync } from "node:zlib";

// React remains a peer dependency. Guard leaf imports against heavyweight
// overlays or syntax highlighting accidentally entering their dependency graph.
// CopyCommand's 17 KB covers the shell tokenizer that colours its command
// (16.6 KB measured); other languages use Shiki only once a page has loaded it.
for (const [name, exported, budget] of [["button", "Button", 14_000], ["copy-command", "CopyCommand", 17_000]] as const) {
  const result = await Bun.build({
    entrypoints: [`./node_modules/@elide-dev/components/dist/components/${name}.js`],
    target: "browser", minify: true, external: ["react", "react/jsx-runtime", "react-dom"],
  });
  if (!result.success) throw new AggregateError(result.logs, `Failed to build ${exported}`);
  const source = await result.outputs[0].text();
  const gzipBytes = gzipSync(source).byteLength;
  if (gzipBytes > budget) throw new Error(`${exported} exceeds the ${budget / 1000} KB gzip budget: ${gzipBytes}`);
  if (/codeToTokensBase/.test(source)) throw new Error(`${exported} unexpectedly bundles Shiki`);
  console.log(`${exported}: ${source.length} bytes minified, ${gzipBytes} bytes gzip (React external).`);
}

// Code surfaces, built with code splitting as a consumer's bundler would, so
// lazy imports stay lazy. Budgets cover each entry chunk (gzip, React external).
// Markers survive minification: Shiki's `codeToTokensBase`, asciicast errors,
// the TypeScript compiler's path.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const splitDir = mkdtempSync(join(tmpdir(), "elide-bundle-"));
try {
  for (const [name, exported, budget, forbidden, label] of [
    ["code-block", "CodeBlock", 24_000, /codeToTokensBase|Unsupported asciicast version/, "Shiki or the terminal runtime (Shiki loads lazily)"],
    // 32.3 KB: fixed-cell playback, sparse-row reuse, lifecycle fixes, and
    // rendering a playing recording only when its screen changes. Measured
    // 31,571 B (31,431 B before the render throttle, which costs 140 B and
    // removes ~80 renders a second per playing recording), then 32,182 B after
    // tailwind-merge 3.7.3 (+2.2 KB minified) and lucide-react 1.88 (+160 B),
    // with no change to the Terminal's own code. 33 KB: then 32,730 B with a
    // labelled Copy button for a single command and copy reporting.
    ["terminal", "Terminal", 33_000, /codeToTokensBase/, "Shiki"],
    ["code-sample", "CodeSample", 25_000, /codeToTokensBase|Unsupported asciicast version/, "a code surface it does not render"],
    ["code-group", "CodeGroup", 25_000, /codeToTokensBase|Unsupported asciicast version/, "a code surface it does not render"],
    ["shiki", "Shiki runtime (lazy)", 100_000, /typescript\/lib/, "the TypeScript compiler (Twoslash stays a build-time peer)"],
  ] as const) {
    const outdir = join(splitDir, name);
    const result = await Bun.build({
      entrypoints: [`./node_modules/@elide-dev/components/dist/components/${name}.js`],
      target: "browser", minify: true, splitting: true, outdir,
      external: ["react", "react/jsx-runtime", "react-dom"],
    });
    if (!result.success) throw new AggregateError(result.logs, `Failed to build ${exported}`);
    const entry = result.outputs.find(output => output.kind === "entry-point")!;
    if (name === "shiki") {
      // Every lazy chunk a consumer's bundler emits for the built-in grammars.
      const lazy = result.outputs.filter(output => output !== entry).reduce((sum, output) => sum + gzipSync(readFileSync(output.path)).byteLength, 0);
      if (lazy > 130_000) throw new Error(`Built-in Shiki grammars exceed their 130 KB gzip budget: ${lazy}`);
      console.log(`Shiki grammars (lazy, all built-in): ${lazy} bytes gzip across ${result.outputs.length - 1} chunks.`);
    }
    const source = readFileSync(entry.path, "utf8");
    // The entry plus the chunks it imports statically (not lazily).
    const statics = [...source.matchAll(/(?:^|[;}])\s*import\s*(?:[^"';]*from\s*)?"(\.\/chunk-[\w-]+\.js)"/g)].map(match => readFileSync(join(outdir, match[1]), "utf8"));
    const eager = [source, ...statics].join("\n");
    const gzipBytes = gzipSync(eager).byteLength;
    if ((name === "terminal" || name === "code-block") && eager.includes("benchmarkComparison")) {
      throw new Error(`${exported} unexpectedly bundles report messages`);
    }
    if (gzipBytes > budget) throw new Error(`${exported} exceeds its ${budget / 1000} KB gzip budget: ${gzipBytes}`);
    if (forbidden.test(eager)) throw new Error(`${exported} unexpectedly bundles ${label}`);
    console.log(`${exported}: ${gzipBytes} bytes gzip eager (React external); excludes ${label}.`);
  }
} finally { rmSync(splitDir, { recursive: true, force: true }); }

// Catalogs are data-only ESM. A single locale must never pull React, other
// languages, or a runtime message compiler into a consumer's bundle.
const { supportedLocales } = await import("@elide-dev/components/i18n/locales");
for (const locale of supportedLocales) {
  const result = await Bun.build({
    entrypoints: [`./node_modules/@elide-dev/components/dist/i18n/locales/${locale}.js`],
    target: "browser", minify: true,
  });
  if (!result.success) throw new AggregateError(result.logs, `Failed to bundle ${locale}`);
  const source = await result.outputs[0].text();
  const bytes = gzipSync(source).byteLength;
  // 5 KB: catalogs carry the code surfaces' strings (terminal, recordings,
  // scenes, decorations) and the local reports' test, trace, coverage, hover
  // card, test output and test detail strings. Cyrillic compresses least
  // (ru ≈ 4.5 KB, en ≈ 3.3 KB).
  if (bytes > 5000) throw new Error(`${locale} catalog exceeds 5 KB gzip: ${bytes}`);
  if (/createContext|react|createElement/.test(source)) throw new Error(`${locale} imports UI runtime code`);
  console.log(`Locale ${locale}: ${bytes} bytes gzip, no runtime dependencies.`);
}

// Bundle a real consumer to prove an unused locale does not enter its graph.
const entry = new URL("./.locale-bundle-check.ts", import.meta.url);
try {
  await Bun.write(entry, 'export { I18nProvider } from "@elide-dev/components/i18n"; export { default as messages } from "@elide-dev/components/locales/he";');
  const result = await Bun.build({ entrypoints: [entry.pathname], target: "browser", minify: true,
    external: ["react", "react/jsx-runtime", "react-dom"] });
  if (!result.success) throw new AggregateError(result.logs, "Failed to bundle localized consumer");
  const source = await result.outputs[0].text();
  for (const other of ["zh-Hans", "zh-Hant", "ja", "ko", "fr"]) {
    const { default: messages } = await import(`@elide-dev/components/locales/${other}`);
    // Bun can emit Unicode literally or escaped; check both spellings.
    const label = messages.commandPalette.empty;
    const escaped = [...label].map(char => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`).join("");
    if (source.includes(label) || source.includes(escaped)) throw new Error(`Hebrew consumer also bundles ${other}`);
  }
  const bytes = gzipSync(source).byteLength;
  // The provider and the Hebrew catalog, which carries the reports' strings (≈ 3.7 KB of it).
  if (bytes > 7500) throw new Error(`Localized provider exceeds 7.5 KB gzip: ${bytes}`);
  console.log(`Hebrew provider + catalog: ${bytes} bytes gzip; unrelated catalogs excluded.`);
} finally { await Bun.file(entry).delete(); }
