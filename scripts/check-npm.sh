#!/usr/bin/env bash
# Exercise the exact archives in a consumer with no workspace links.
set -euo pipefail
archives=("$PWD"/dist/cdn/{code-core,elements,ui}.tgz)
for archive in "${archives[@]}"; do
  node_modules/.bin/publint --strict "$archive"
  # Check compiled imports, declarations and CSS as well as package.json.
  if tar -xOf "$archive" | grep -aE '@elide/|@elide-dev/(brand|tokens)\b' >/dev/null; then
    echo "Private or obsolete package reference in $archive" >&2
    exit 1
  fi
done
consumer=$(mktemp -d)
trap 'rm -r "$consumer"' EXIT
cd "$consumer"
echo '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund "${archives[@]}" react@19 react-dom@19 tailwindcss@4
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppNav, Button, TableOfContents, navigationClasses } from "@elide-dev/components";
import { renderLogo } from "@elide-dev/elements/ssr";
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
for (const pkg of ["@elide/brand", "@elide/tokens", "@elide-dev/brand", "@elide-dev/tokens"]) {
  assert.throws(() => import.meta.resolve(pkg), { code: "ERR_MODULE_NOT_FOUND" });
}
assert.match(await renderLogo({ height: 40 }), /<eld-logo/);
for (const name of ["components/styles.css", "components/theme.css", "elements/tokens.css", "elements/custom-elements.json"]) {
  assert.ok(statSync(new URL(import.meta.resolve("@elide-dev/" + name))).isFile());
}
JS
