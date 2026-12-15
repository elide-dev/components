// npm prepares every workspace when installing a Git monorepo. Give the
// private package its own Git root, without changing any source repo refs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { packages } from "./stage-packages.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const out = resolve("dist/private");
mkdirSync(out, { recursive: true });
const version = read("packages/ui/package.json").version;
const brandVersion = read("packages/brand/package.json").version + "-git." + revision;

function stageBrandGit(dir) {
  const repo = join(out, "brand.git");
  if (!existsSync(join(repo, "HEAD"))) {
    execFileSync("git", ["init", "--quiet", "--bare", "--initial-branch=main", repo]);
  }
  const date = execFileSync("git", ["show", "-s", "--format=%cI", revision], { encoding: "utf8" }).trim();
  const git = (...args) => execFileSync("git", [
    "--git-dir", repo, "--work-tree", dir, "-c", "user.name=Elide Build",
    "-c", "user.email=build@elide.dev", ...args,
  ], {
    cwd: dir, encoding: "utf8",
    env: { ...process.env, GIT_INDEX_FILE: join(repo, "index"), GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
  }).trim();
  git("add", "--force", "--all", ".");
  const commit = git("commit-tree", git("write-tree"), "-m", "Build @elide-dev/brand from " + revision);
  git("update-ref", "refs/heads/main", commit);
  console.log("git+" + pathToFileURL(repo).href + "#" + commit);
}

function pack(name) {
  const source = join("packages", name);
  const manifest = read(join(source, "package.json"));
  assert.equal(manifest.name, "@elide-dev/" + name);
  assert.equal(manifest.private, true);
  assert.ok(!packages.includes(name));
  delete manifest.scripts;
  delete manifest.devDependencies;
  if (name === "website") {
    manifest.version = version + "-git." + revision;
    manifest.peerDependencies["@elide-dev/components"] = version;
    manifest.dependencies["@elide-dev/brand"] = brandVersion;
  } else {
    manifest.version = brandVersion;
    delete manifest.repository.directory;
  }
  const dir = mkdtempSync(join(tmpdir(), "elide-" + name + "-"));
  try {
    for (const file of [...manifest.files, "README.md"]) {
      cpSync(join(source, file), join(dir, file), { recursive: true });
    }
    cpSync("LICENSE", join(dir, "LICENSE"));
    writeFileSync(join(dir, "package.json"), JSON.stringify(manifest, null, 2) + "\n");
    if (name === "brand") stageBrandGit(dir);
    const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", out], { cwd: dir }));
    const target = join(out, name + "-" + revision + ".tgz");
    renameSync(join(out, filename), target);
    console.log(target);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const target = process.argv[2];
assert.ok(target === "website" || target === "brand");
pack("brand");
if (target === "website") pack("website");
