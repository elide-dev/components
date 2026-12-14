#!/usr/bin/env bash
# Exercise the exact archives in a consumer with no workspace links.
set -euo pipefail
archives=("$PWD"/dist/cdn/*.tgz)
consumer=$(mktemp -d)
trap 'rm -r "$consumer"' EXIT
cd "$consumer"
echo '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund "${archives[@]}" react@19 react-dom@19 tailwindcss@4
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "@elide-dev/components";
import { renderLogo } from "@elide-dev/elements/ssr";
import "@elide-dev/brand";
import "@elide-dev/code-core/playback";
import "@elide-dev/tokens";

assert.match(renderToStaticMarkup(createElement(Button, {}, "Test")), />Test<\/button>/);
assert.match(await renderLogo({ height: 40 }), /<eld-logo/);
for (const name of ["components/styles.css", "tokens/theme.css", "elements/custom-elements.json"]) {
  assert.ok(statSync(new URL(import.meta.resolve("@elide-dev/" + name))).isFile());
}
JS
