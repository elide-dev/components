#!/usr/bin/env bash
# Exercise the exact archives in a consumer with no workspace links.
set -euo pipefail
# Check the actual archives and standalone CDN files, including the aggregate
# registration bundle. Catch accidental source copies as well as entry points.
private='@elide-dev/brand|@elide-dev/website|MarketingHero|DemoDeck|ElideLogo|ElideWordmark|eld-logo|eld-brand-light-display|102\.700292'
for file in dist/cdn/*; do
  case "$file" in *.tgz) continue ;; esac
  if grep -aEq "$private" "$file"; then
    echo "Website or brand content in $file" >&2
    exit 1
  fi
done
for file in brand.mjs logo.mjs brand.tgz website.tgz; do
  test ! -e "dist/cdn/$file"
done
archives=("$PWD"/dist/cdn/{code-core,elements,ui}.tgz)
for archive in "${archives[@]}"; do
  node_modules/.bin/publint --strict "$archive"
  # Check compiled imports, declarations and CSS as well as package.json.
  if tar -xOf "$archive" | grep -aE "$private|@elide/|@elide-dev/(brand|tokens|internal)\b" >/dev/null; then
    echo "Private or obsolete package reference in $archive" >&2
    exit 1
  fi
done
internal="$PWD/dist/cdn/internal.tgz"
node_modules/.bin/publint --strict "$internal"
if tar -xOf "$internal" | grep -aE '@elide/|@elide-dev/(brand|tokens|website)\b|MarketingHero|DemoDeck' >/dev/null; then
  echo "Workspace import or website content in $internal" >&2
  exit 1
fi
consumer=$(mktemp -d)
trap 'rm -r "$consumer"' EXIT
cd "$consumer"
echo '{"private":true,"type":"module","imports":{"#elide/*":"@elide-dev/internal/*"}}' > package.json
npm install --ignore-scripts --no-audit --no-fund "${archives[@]}" "$internal" react@19 react-dom@19 tailwindcss@4
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppNav, Button, TableOfContents, navigationClasses } from "@elide-dev/components";
import * as elementsSSR from "@elide-dev/elements/ssr";
import * as ui from "@elide-dev/components";
import { componentClasses, buttonClasses } from "@elide-dev/components/styles";
import { elementParts } from "@elide-dev/elements/styles";
import "@elide-dev/code-core/playback";

assert.match(renderToStaticMarkup(createElement(Button, {}, "Test")), />Test<\/button>/);
assert.equal(componentClasses.button, buttonClasses);
assert.ok(renderToStaticMarkup(createElement(Button, { variant: "outline" })).includes(buttonClasses.variantOutline));
assert.ok(elementParts["eld-code-block"].includes("body"));
const toc = renderToStaticMarkup(createElement(TableOfContents, {
  items: [{ id: "start", label: "Start" }], activeId: "start",
}));
assert.ok(toc.includes(navigationClasses.tocLink));
for (const entry of ["styles", "platform"]) {
  const css = new URL(import.meta.resolve("@elide-dev/components/" + entry + ".css"));
  const source = readFileSync(css, "utf8");
  assert.ok(source.includes(entry === "styles" ? "./platform.css" : "./navigation.css"));
  if (entry === "platform") {
    assert.ok(source.includes("./component-styles.css"));
    const sheets = ["navigation", "component-styles"].map(name =>
      readFileSync(new URL("./" + name + ".css", css), "utf8")).join("\n");
    const selectors = new Set(sheets.match(/\.e_[\w-]{6}/g));
    for (const slots of Object.values(componentClasses)) {
      for (const value of Object.values(slots)) {
        for (const token of value.split(" ")) {
          if (token.startsWith("e_")) assert.ok(selectors.has("." + token), token);
        }
      }
    }
  }
  const rules = readFileSync(new URL("./navigation.css", css), "utf8");
  for (const symbol of Object.values(navigationClasses)) assert.ok(rules.includes("." + symbol));
}
const nav = renderToStaticMarkup(createElement(AppNav, {
  links: [], logo: createElement("img", { src: "/custom.svg", alt: "Acme" }),
}));
assert.match(nav, /alt="Acme"/);
assert.doesNotMatch(nav, /aria-label="Elide"/);
for (const pkg of ["@elide/brand", "@elide/tokens", "@elide-dev/brand", "@elide-dev/tokens", "@elide-dev/website"]) {
  assert.throws(() => import.meta.resolve(pkg), { code: "ERR_MODULE_NOT_FOUND" });
}
assert.ok(!("renderLogo" in elementsSSR));
assert.ok(!("eld-logo" in elementParts));
assert.ok(!("website" in componentClasses || "elideLogo" in componentClasses));
for (const name of ["ElideLogo", "ElideMark", "ElideWordmark", "MarketingHero", "InstallChooser", "DemoDeck"]) {
  assert.ok(!(name in ui), name);
}
assert.doesNotMatch(renderToStaticMarkup(createElement(AppNav, { links: [] })), /aria-label="Elide"/);
for (const path of ["components/elements/logo", "elements/logo", "elements/logo-artwork", "elements/define/logo"]) {
  assert.throws(() => import.meta.resolve("@elide-dev/" + path), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
}
for (const name of ["components/styles.css", "components/theme.css", "elements/tokens.css", "elements/custom-elements.json"]) {
  assert.ok(statSync(new URL(import.meta.resolve("@elide-dev/" + name))).isFile());
}
JS

# Run in a second process so the first-party Lit renderer gets a clean DOM.
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SourcePath } from "@elide-dev/components/components/source-path";
import { buttonClasses, terminalClasses } from "@elide-dev/components/styles";
import { SourceNamesProvider } from "#elide/reports";
import { neutral } from "#elide/tokens";
import { paths } from "#elide/brand";
import { ElideLogo } from "#elide/brand/logo";
import { renderLogo } from "#elide/brand/ssr";
import { visitClasses } from "#elide/build/styles";

const read = name => readFileSync(new URL(import.meta.resolve("#elide/" + name)), "utf8");
assert.ok(neutral[50] && paths.squareBody);
assert.match(renderToStaticMarkup(createElement(ElideLogo)), /svg/);
assert.match(renderLogo(), /<eld-logo/);
assert.match(read("brand/assets/svg/elide-square-gradient.svg"), /<svg/);
assert.ok(JSON.parse(read("tsconfig.strict.json")).compilerOptions.strict);
assert.match(read("reports.css"), /data:font\/woff2;base64,/);
assert.ok(read("styles/button.css").includes("." + buttonClasses.variantGradient));
assert.ok(read("styles/code.css").includes("." + terminalClasses.px4));
assert.ok(read("brand/styles.css") && read("tokens/theme.css") && read("tokens/tokens.css"));
const classes = new Set();
visitClasses("fixture.css", ".root:is(.nested) {}", name => { classes.add(name); });
assert.deepEqual(classes, new Set(["root", "nested"]));
const source = createElement(SourcePath, { path: "Example.java" });
const names = () => ({ name: "FromProvider" });
assert.match(renderToStaticMarkup(createElement(SourceNamesProvider, { names }, source)), /FromProvider/);
JS
