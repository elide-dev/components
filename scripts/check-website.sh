#!/usr/bin/env bash
# Verify the opt-in archive separately from the public-only smoke test.
set -euo pipefail
root=$PWD
revision=$(git rev-parse HEAD)
archive="$root/dist/private/website-$revision.tgz"
node_modules/.bin/publint --strict "dist/private/brand-$revision.tgz"
node_modules/.bin/publint --strict "$archive"
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
cd "$consumer"
echo '{"name":"website-smoke","private":true,"type":"module"}' > package.json
brand="$root/dist/private/brand.git"
commit=$(git --git-dir="$brand" rev-parse HEAD)
spec="git+$(node -p 'require("node:url").pathToFileURL(process.argv[1]).href' "$brand")#$commit"
npm install --no-audit --no-fund --ignore-scripts "$spec"
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { paths } from "@elide-dev/brand";
import { renderLogo } from "@elide-dev/brand/ssr";
assert.ok(paths);
assert.match(renderLogo(), /<eld-logo/);
for (const name of ["react", "@elide-dev/website", "@elide-dev/components", "@elide-dev/elements"]) {
  assert.throws(() => import.meta.resolve(name));
}
JS

npm install --no-audit --no-fund --ignore-scripts react@19 react-dom@19
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ElideLogo, ElideMark, ElideWordmark } from "@elide-dev/brand/logo";
import { componentSchemas } from "@elide-dev/brand/proto";
const pkg = JSON.parse(readFileSync("node_modules/@elide-dev/brand/package.json", "utf8"));
assert.equal(pkg.private, true);
assert.equal(pkg.scripts, undefined);
assert.equal(pkg.devDependencies, undefined);
assert.ok(componentSchemas["eld-logo"]);
for (const logo of [ElideLogo, ElideMark, ElideWordmark]) {
  assert.match(renderToStaticMarkup(createElement(logo)), /<svg/);
}
assert.match(readFileSync(new URL(import.meta.resolve("@elide-dev/brand/styles.css")), "utf8"), /eld-brand-light-display/);
assert.match(readFileSync(new URL(import.meta.resolve("@elide-dev/brand/assets/svg/elide-full-gradient.svg")), "utf8"), /<svg/);
JS

npm install --no-audit --no-fund --ignore-scripts "$root"/dist/cdn/{code-core,elements,ui}.tgz "$archive" react@19 react-dom@19
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as website from "@elide-dev/website";
import { componentSchemas } from "@elide-dev/website/proto";
const pkg = JSON.parse(readFileSync("node_modules/@elide-dev/website/package.json", "utf8"));
assert.equal(pkg.private, true);
assert.equal(pkg.scripts, undefined);
assert.equal(pkg.devDependencies, undefined);
assert.ok(componentSchemas.InstallChooser);
assert.ok(componentSchemas["eld-logo"]);
assert.ok(!("ElideLogo" in website));
assert.equal(pkg.dependencies["@elide-dev/brand"], JSON.parse(readFileSync("node_modules/@elide-dev/brand/package.json", "utf8")).version);
assert.throws(() => import.meta.resolve("@elide-dev/website/logo"));
const html = renderToStaticMarkup(createElement(website.MarketingHero, { heading: "Website" }));
assert.match(html, /<h1>Website<\/h1>/);
const site = readFileSync(new URL(import.meta.resolve("@elide-dev/website/styles.css")), "utf8");
assert.doesNotMatch(site, /eld-brand-light-display/);
const base = readFileSync(new URL("./component-styles.css", import.meta.resolve("@elide-dev/components/platform.css")), "utf8");
for (const token of html.match(/e_[\w-]{6}/g)) {
  assert.ok(site.includes("." + token));
  assert.ok(!base.includes("." + token));
}
JS
