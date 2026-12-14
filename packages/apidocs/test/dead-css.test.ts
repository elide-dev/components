/**
 * Every class the stylesheet styles is one the renderer writes: a rule for a class no source names is dead weight
 * in every site. Classes built from a prefix and a value (badge-since, callout-note, hl-k, d-fill-fg, icon-java) are
 * checked by their prefix, and a few words in the stylesheet are file extensions in attribute selectors, not classes.
 */
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const BUILT = /^(badge|callout|hl|d-fill|d-stroke|d-text|icon)-/;
const NOT_CLASSES = new Set(["zip", "tgz", "tar", "gz", "pdf"]);
/** Kept for its selectors' specificity (a:not(.type-link)), though nothing has it. */
const KEPT = new Set(["type-link"]);

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { if (name !== "styles") sources(path, out); }
    else if (/\.(tsx?|mjs|astro|js)$/.test(name)) out.push(readFileSync(path, "utf8"));
  }
  return out;
}

describe("stylesheet", () => {
  test("styles no class the renderer never writes", () => {
    const css = readFileSync(join(root, "src/styles/apidocs.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const classes = new Set([...css.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map(m => m[1]!));
    const text = sources(join(root, "src")).join("\n");
    const dead = [...classes].filter(name =>
      !BUILT.test(name) && !NOT_CLASSES.has(name) && !KEPT.has(name) &&
      !new RegExp(`(^|[^\\w-])${name.replace(/-/g, "\\-")}(?![\\w-])`).test(text));
    expect(dead).toEqual([]);
  });
});
