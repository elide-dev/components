import { copyFile, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { $ } from "bun";

const out = "dist/cdn";
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const elements = await Bun.file("packages/elements/package.json").json();
const entries = Object.keys(elements.exports)
  .filter(key => key.startsWith("./define/"))
  .map(key => elements.exports[key].import.replace("./", "packages/elements/"))
  .sort();
if (!entries.length) throw new Error("No Web Component entry points");

// Bundle each registration independently so a single <script> needs no import map.
const aggregate = "dist/all-components.js";
await writeFile(aggregate, entries.map(path => `import "../${path}";`).join("\n"));
async function bundle(name: string, entry: string) {
  const result = await Bun.build({
    entrypoints: [entry],
    target: "browser",
    format: "esm",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  if (result.outputs.length !== 1) throw new Error(`Expected one bundle for ${entry}`);
  await Bun.write(`${out}/${name}.mjs`, result.outputs[0]);
}
try {
  await bundle("all-components", aggregate);
} finally {
  await rm(aggregate);
}
for (const entry of entries) await bundle(basename(entry, ".js"), entry);
for (const pkg of ["brand", "tokens"]) await bundle(pkg, `packages/${pkg}/dist/index.js`);

for (const path of ["elements/dist/custom-elements.json", "ui/dist/components.json", "tokens/src/tokens.css"]) {
  await copyFile(`packages/${path}`, `${out}/${basename(path)}`);
}

// Use the same file allowlists and workspace dependency rewriting as Bun publish.
for (const pkg of ["brand", "code-core", "elements", "tokens", "ui"]) {
  await $`bun pm pack --filename ${process.cwd()}/${out}/${pkg}.tgz`.cwd(`packages/${pkg}`).quiet();
}
const files = (await readdir(out)).sort();
await $`sha256sum ${files} > SHA256SUMS`.cwd(out);
