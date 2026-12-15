#!/usr/bin/env bash
# Verify the opt-in archive separately from the public-only smoke test.
set -euo pipefail
root=$PWD
archive="$root/dist/private/website-$(git rev-parse HEAD).tgz"
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
cd "$consumer"
echo '{"name":"website-smoke","private":true,"type":"module"}' > package.json
npm install --no-audit --no-fund --ignore-scripts "$root"/dist/cdn/{code-core,elements,ui}.tgz "$archive" react@19 react-dom@19
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ElideLogo, MarketingHero } from "@elide-dev/website";
import { renderLogo } from "@elide-dev/website/ssr";
import { componentSchemas } from "@elide-dev/website/proto";
const pkg = JSON.parse(readFileSync("node_modules/@elide-dev/website/package.json", "utf8"));
assert.equal(pkg.private, true);
assert.equal(pkg.scripts, undefined);
assert.equal(pkg.devDependencies, undefined);
assert.ok(componentSchemas.InstallChooser);
assert.ok(componentSchemas["eld-logo"]);
assert.match(renderLogo(), /<eld-logo/);
assert.match(renderToStaticMarkup(createElement(ElideLogo)), /<svg/);
const html = renderToStaticMarkup(createElement(MarketingHero, { heading: "Website" }));
assert.match(html, /<h1>Website<\/h1>/);
const site = readFileSync(new URL(import.meta.resolve("@elide-dev/website/styles.css")), "utf8");
const base = readFileSync(new URL("./component-styles.css", import.meta.resolve("@elide-dev/components/platform.css")), "utf8");
for (const token of html.match(/e_[\w-]{6}/g)) {
  assert.ok(site.includes("." + token));
  assert.ok(!base.includes("." + token));
}
JS
