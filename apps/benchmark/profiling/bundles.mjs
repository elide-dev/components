import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { build } from "vite";
import tailwind from "@tailwindcss/vite";
import { codecovVitePlugin } from "@codecov/vite-plugin";
import { primitives } from "../src/primitive-names.ts";

function sizes(files) {
  const total = { bytes: 0, gzip: 0, brotli: 0 };
  for (const file of files) {
    const data = Buffer.from(file.type === "chunk" ? file.code : file.source);
    total.bytes += data.length;
    total.gzip += gzipSync(data).length;
    total.brotli += brotliCompressSync(data).length;
  }
  return total;
}

// Follow static edges transitively. Shared chunks count once even if also
// reachable from a lazy import. Each response compresses independently.
export function summarize(output) {
  const chunks = output.filter(file => file.type === "chunk");
  const byName = new Map(chunks.map(file => [file.fileName, file]));
  const eager = new Set(chunks.filter(file => file.isEntry));
  for (const chunk of eager) {
    for (const name of chunk.imports) {
      if (byName.has(name)) eager.add(byName.get(name));
    }
  }
  const css = output.filter(file => file.fileName.endsWith(".css"));
  const assets = output.filter(file => file.type === "asset" && !css.includes(file));
  return {
    eager: sizes(eager),
    lazy: sizes(chunks.filter(file => !eager.has(file))),
    css: sizes(css),
    assetBytes: assets.reduce((sum, file) => sum + Buffer.byteLength(file.source), 0),
  };
}

export async function bundles(primitivesOnly = false) {
  const root = resolve(import.meta.dirname, "consumers");
  const outDir = await mkdtemp(join(tmpdir(), "elide-consumers-"));
  const results = {};
  try {
    for (const [entry, target = "es2022"] of [
      ...primitives.map(name => [name]),
      ["core.js"], ["charts.js"], ["docs.js"], ["all.js"], ["all.js", "esnext"],
      ["styles.css"], ["platform.css"], ["code-surface.css"], ["../../src/performance.tsx"],
    ]) {
      if (primitivesOnly && !primitives.includes(entry) && !entry.endsWith(".css")) continue;
      // Keep each public primitive family isolated, including its subcomponents.
      const input = primitives.includes(entry)
        ? fileURLToPath(import.meta.resolve("@elide-dev/components/components/" + entry))
        : resolve(root, entry);
      const app = entry.endsWith(".tsx");
      const css = entry.endsWith(".css");
      const name = (app ? "handbook" : entry.split(".")[0]) + "-" + target;
      const token = process.env.GITHUB_ACTIONS ? process.env.CODECOV_TOKEN : undefined;
      const { output } = await build({
        configFile: false, root, publicDir: false, logLevel: "error",
        plugins: [
          (css || app) && tailwind(),
          codecovVitePlugin({
            enableBundleAnalysis: true, dryRun: !token, uploadToken: token, bundleName: "ui-" + name, telemetry: false,
          }),
        ],
        build: {
          target, outDir, emptyOutDir: true, assetsInlineLimit: 0, minify: true,
          rolldownOptions: {
            input,
            preserveEntrySignatures: "strict",
            external: app ? [] : [/^react(?:-dom)?(?:\/|$)/],
          },
        },
      });
      const stats = output.find(file => file.fileName.endsWith("-stats.json"));
      if (!token) assert.ok(stats, name + " missing Codecov dry run");
      const result = summarize(output.filter(file => file !== stats));
      if (!css) assert.ok(result.eager.bytes, name + " has no JavaScript");
      if (css || app) assert.ok(result.css.bytes, name + " has no CSS");
      results[name] = result;
    }
    return results;
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}
