import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { packages, stagePackages } from "./stage-packages.mjs";
import { basename, join } from "node:path";
import { $ } from "bun";
import { buildThemes } from "./themes/build";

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
await bundle("tokens", "packages/tokens/dist/index.js");

for (const path of ["elements/dist/custom-elements.json", "ui/dist/components.json", "tokens/src/tokens.css"]) {
  await copyFile(`packages/${path}`, `${out}/${basename(path)}`);
}

// Sign and publish exactly the same tarballs to GitHub, R2 and npm.
const version = (await Bun.file(".release-please-manifest.json").json())["."];
if (!version) throw new Error("Missing Release Please version");
const staging = await mkdtemp(join(tmpdir(), "components-pack-"));
try {
  stagePackages(staging, version);
  for (const pkg of packages) {
    await $`bun pm pack --filename ${process.cwd()}/${out}/${pkg}.tgz`.cwd(join(staging, pkg)).quiet();
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
await buildThemes(out, version);
const files = (await readdir(out)).sort();
await $`sha256sum ${files} > SHA256SUMS`.cwd(out);
