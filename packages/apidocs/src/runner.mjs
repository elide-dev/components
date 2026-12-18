#!/usr/bin/env node
/**
 * Runs the renderer bundle (render.js) over a model and writes the site. The
 * Javadoc doclet and the Dokka plugin ship this file, render.js and the assets
 * directory in their jars and start it with an external JavaScript runtime
 * (Bun or Node); it needs nothing else and never touches the network.
 *
 *   runner.mjs --bundle render.js --assets assets/ --model api.json [--theme theme.json] [--source-ref ref]
 *              [--last-modified 2026-11-21] [--no-markdown] [--no-llms] [--no-model] [--standalone] [--precompress] --out site/
 *
 * --no-markdown leaves out the pages' Markdown twins, --no-llms llms.txt and llms-full.txt, --no-model api.json;
 * pages then link only to what the site has. --standalone makes every page self-contained: the whole navigator,
 * the stylesheets and the scripts in the page, instead of in the shared files under assets/. --precompress writes each
 * text file's Brotli (.br) and zstd (.zst) forms beside it, for a server that sends precompressed files.
 * --source-ref sets the theme's sourceRef: the {ref} in its source-link template. --last-modified sets the
 * theme's lastModified, sitemap.xml's lastmod: the build's date, which the renderer never reads from a clock.
 *
 * Input and output go through files, so output size is not limited by a pipe.
 * On success it prints one JSON line, {"files":N,"bytes":N,"renderMs":N}, and
 * exits 0; on failure it prints the error to stderr and exits 1.
 */
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { brotliCompressSync, constants, zstdCompressSync } from "node:zlib";
import { dirname, isAbsolute, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The optional outputs each --no-<name> flag leaves out, as render()'s options name them. */
const FLAGS = { "no-markdown": "markdown", "no-llms": "llms", "no-model": "model" };

function args(argv) {
  const out = { outputs: { compact: true } };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (key === "--standalone" || key === "--precompress") {
      if (key === "--standalone") out.outputs.standalone = true;
      else out.precompress = true;
      i--;
      continue;
    }
    if (key.startsWith("--") && key.slice(2) in FLAGS) {
      out.outputs[FLAGS[key.slice(2)]] = false;
      i--;
      continue;
    }
    if (!key.startsWith("--") || i + 1 >= argv.length) throw new Error(`Expected --key value pairs, got ${key}`);
    out[key.slice(2)] = argv[i + 1];
  }
  for (const required of ["bundle", "assets", "model", "out"]) {
    if (!out[required]) throw new Error(`Missing --${required}`);
  }
  return out;
}

/** A path inside the output directory; refuses absolute paths and ".." segments. */
function inside(root, path) {
  const target = normalize(join(root, path));
  if (isAbsolute(path) || path.split("/").includes("..") || !(target + sep).startsWith(resolve(root) + sep)) {
    throw new Error(`Refusing to write outside the output directory: ${path}`);
  }
  return target;
}

const PREVIEW_FILE = /^build-info\/previews\/report-[0-9]+\.html$/;
const BUILD_FILE = /^build-info\/(?:[a-z][a-z-]*\.(?:html|md)(?:\.(?:br|zst))?|downloads\/attachment-[0-9]+\.zip|previews\/report-[0-9]+\.html(?:\.(?:br|zst))?)$/;
const ATTACHMENT_FILE = /^build-info\/downloads\/attachment-[0-9]+\.zip$/;

/** Keep only the build information files this run wrote. Other files in an existing site stay in place. */
function syncBuildFiles(out, manifest, current) {
  const prior = lstatSync(manifest, { throwIfNoEntry: false });
  if (prior && !prior.isFile()) throw new Error("Expected a regular build information manifest");
  if (prior) {
    for (const path of readFileSync(manifest, "utf8").split("\n")) {
      if (!BUILD_FILE.test(path) || current.has(path)) continue;
      const file = inside(out, path);
      // Neither the download directory nor the old file needs to be followed if it became a symlink.
      if (!lstatSync(dirname(file), { throwIfNoEntry: false })?.isDirectory()) continue;
      if (lstatSync(file, { throwIfNoEntry: false })?.isFile()) rmSync(file, { force: true });
    }
  }
  if (current.size) writeFileSync(manifest, [...current].sort().join("\n") + "\n");
  else if (prior) rmSync(manifest, { force: true });
}

/**
 * A standalone page with what it loads from assets/ in it: the stylesheets and scripts as elements of their own,
 * the favicon and logos as data URLs. Fonts and the search index stay files: the stylesheet's url()s are rewritten
 * to reach them from the page, and a page opened alone falls back to the reader's fonts.
 */
function inlineAssets(html, read) {
  const root = /data-root="([^"]*)"/.exec(html)?.[1] ?? "";
  const prefix = (root === "./" ? "" : root) + "assets/";
  const esc = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const asset = name => read(name);
  return html
    .replace(new RegExp(`<link\\s+rel="stylesheet" href="${esc}([^"]+\\.css)"/>`, "g"), (all, name) => {
      const css = asset(name);
      if (css === undefined) return all;
      const rebased = css.replace(/url\((["']?)(?![a-z][a-z0-9+.-]*:|[/#])([^"')]+)\1\)/gi, (_, q, url) => `url(${q}${prefix}${url}${q})`);
      return `<style>${rebased.replace(/<\/style/gi, "<\\/style")}</style>`;
    })
    .replace(new RegExp(`<script\\s+(?:defer )?src="${esc}((?:apidocs|boot)\\.js)"></script>`, "g"), (all, name) => {
      const js = asset(name);
      return js === undefined ? all : `<script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
    })
    .replace(new RegExp(`(href|src)="${esc}([^"]+\\.svg)"`, "g"), (all, attr, name) => {
      const svg = asset(name);
      return svg === undefined ? all : `${attr}="data:image/svg+xml,${encodeURIComponent(svg)}"`;
    });
}

/**
 * A theme whose artwork may name SVG files: a logo, mark or favicon that is a path ending in .svg, rather than SVG
 * markup, is read from that file, relative to the theme file.
 */
function withArtwork(theme, base) {
  const read = value => (typeof value === "string" && !value.trimStart().startsWith("<") && /\.svg$/i.test(value)
    ? readFileSync(isAbsolute(value) ? value : join(base, value), "utf8")
    : value);
  const logo = logo => (logo ? { ...logo, light: read(logo.light), dark: read(logo.dark) } : logo);
  const brand = b => (b ? { ...b, logo: logo(b.logo), mark: read(b.mark) } : b);
  return { ...theme, logo: logo(theme.logo), favicon: read(theme.favicon), company: brand(theme.company), library: brand(theme.library) };
}

try {
  const options = args(process.argv.slice(2));
  const out = resolve(options.out);
  // render.js is a classic script that defines the global ApiDocs; an indirect eval runs it at global scope.
  (0, eval)(readFileSync(options.bundle, "utf8"));
  const api = globalThis.ApiDocs;
  if (!api || typeof api.render !== "function") throw new Error(`${options.bundle} does not define ApiDocs.render`);
  const model = JSON.parse(readFileSync(options.model, "utf8"));
  // A preset's name in place of a theme file: the theme that only extends it.
  const preset = options.theme && /^(elide|neutral)$/.test(options.theme) && !existsSync(options.theme);
  const theme = preset ? { extends: options.theme } : options.theme ? withArtwork(JSON.parse(readFileSync(options.theme, "utf8")), dirname(resolve(options.theme))) : {};
  if (options["source-ref"]) theme.sourceRef = options["source-ref"];
  if (options["last-modified"]) theme.lastModified = options["last-modified"];
  const started = performance.now();
  const files = api.render(model, theme, options.outputs);
  const assets = resolve(options.assets);
  const currentBuildFiles = new Set(Object.keys(files).filter(path => BUILD_FILE.test(path)));
  const addSidecar = path => {
    if (existsSync(inside(assets, path))) files[path] = { asset: path };
    else if (!lstatSync(inside(out, path), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing staged attachment ${path}`);
    }
    currentBuildFiles.add(path);
  };
  for (const { kind, file, preview } of model.build?.attachments ?? []) {
    if (ATTACHMENT_FILE.test(file)) addSidecar(file);
    if (kind === "native-image" && PREVIEW_FILE.test(preview)) addSidecar(preview);
  }
  const buildDir = inside(out, "build-info");
  const previousBuild = lstatSync(buildDir, { throwIfNoEntry: false });
  const manifest = inside(out, "build-info/.apidocs-files");
  if (currentBuildFiles.size && previousBuild && !previousBuild.isDirectory()) {
    throw new Error("Expected a build-info directory");
  }
  for (const subdir of ["downloads", "previews"]) {
    if (![...currentBuildFiles].some(path => path.startsWith(`build-info/${subdir}/`))) continue;
    const directory = lstatSync(inside(out, `build-info/${subdir}`), { throwIfNoEntry: false });
    if (directory && !directory.isDirectory()) throw new Error(`Expected a build-info/${subdir} directory`);
  }
  const renderMs = Math.round(performance.now() - started);
  let count = 0;
  let bytes = 0;
  // A file of the site's assets/ as text, whether the renderer made it or it comes from the assets directory.
  const read = name => {
    const content = files[`assets/${name}`];
    if (content === undefined) return undefined;
    return typeof content === "string" ? content : readFileSync(inside(resolve(options.assets), content.asset), "utf8") + (content.append ?? "");
  };
  // Link-preview cards, drawn together by Takumi (social/takumi.mjs and its WebAssembly, beside this runner), which
  // loads only for a site that has them.
  const cards = Object.entries(files).filter(([, c]) => typeof c !== "string" && c.card);
  const drawn = new Map();
  if (cards.length) {
    const here = dirname(fileURLToPath(import.meta.url));
    const { rasterize } = await import(pathToFileURL(join(here, "social", "takumi.mjs")).href);
    const fonts = new Map();
    const font = name => fonts.get(name) ?? fonts.set(name, readFileSync(inside(resolve(options.assets), name))).get(name);
    const pngs = await rasterize(readFileSync(join(here, "social", "takumi.wasm")),
      cards.map(([, c]) => ({ card: c.card, fonts: c.fonts.map(f => ({ family: f.family, data: font(f.asset) })), width: 1200, height: 630 })));
    cards.forEach(([path], i) => drawn.set(path, pngs[i]));
  }
  for (let [path, content] of Object.entries(files)) {
    const target = inside(out, path);
    mkdirSync(dirname(target), { recursive: true });
    if (drawn.has(path)) {
      writeFileSync(target, drawn.get(path));
      count++;
      continue;
    }
    if (options.outputs.standalone && typeof content === "string" && path.endsWith(".html")) content = inlineAssets(content, read);
    // Every page at its fewest bytes (src/minify.ts), after the standalone page has taken in its assets.
    if (typeof content === "string" && path.endsWith(".html") && api.minifyHtml) content = api.minifyHtml(content);
    if (typeof content === "string") {
      writeFileSync(target, content);
      bytes += Buffer.byteLength(content);
    } else {
      copyFileSync(inside(resolve(options.assets), content.asset), target);
      if (content.append) appendFileSync(target, content.append);
    }
    count++;
  }
  if (options.precompress) {
    // Each text file beside its Brotli and zstd forms, at their highest settings, for a server that sends them.
    for (const [path] of Object.entries(files)) {
      if (!/\.(html|md|txt|json|ndjson|js|css|svg|xml)$/.test(path)) continue;
      const target = inside(out, path);
      const data = readFileSync(target);
      writeFileSync(target + ".br", brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } }));
      if (zstdCompressSync) writeFileSync(target + ".zst", zstdCompressSync(data, { params: { [constants.ZSTD_c_compressionLevel]: 19 } }));
      if (currentBuildFiles.has(path)) {
        currentBuildFiles.add(path + ".br");
        if (zstdCompressSync) currentBuildFiles.add(path + ".zst");
      }
    }
  }
  if (currentBuildFiles.size || previousBuild?.isDirectory()) syncBuildFiles(out, manifest, currentBuildFiles);
  process.stdout.write(JSON.stringify({ files: count, bytes, renderMs }) + "\n");
} catch (error) {
  process.stderr.write(`apidocs runner: ${error && error.message ? error.message : error}\n`);
  process.exit(1);
}
