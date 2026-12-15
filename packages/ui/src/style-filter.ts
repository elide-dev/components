import type { Root } from "postcss";
import { componentClasses } from "./styles";

/**
 * Build-time transform for a parsed PostCSS tree. Include all client chunks,
 * lazy imports and server-only markup or class strings in the iterable.
 * Keep unknown selectors and public hooks even when no JS references them.
 */
export function pruneComponentStyles(root: Root, sources: Iterable<string>): void {
  const unused = new Set<string>();
  for (const slots of Object.values(componentClasses)) {
    for (const value of Object.values(slots)) {
      for (const name of value.split(/\s+/)) {
        if (/^e_[\w-]+$/.test(name)) unused.add(name);
      }
    }
  }
  let hasSource = false;
  for (const source of sources) {
    if (source.trim()) hasSource = true;
    for (const match of source.matchAll(/e_[\w-]+/g)) unused.delete(match[0]);
  }
  if (!hasSource) throw new Error("Include emitted code or markup when pruning component styles");
  root.walkRules(rule => {
    const selectors = rule.selectors;
    const kept = selectors.filter(selector => {
      // Only an unescaped private class at the selector root is required
      // for a match. A class inside :not(), :is() or an attribute is not.
      const name = /^\.(e_[\w-]+)(?=$|[\s.:#>+~[])/.exec(selector)?.[1];
      return !name || !unused.has(name);
    });
    if (!kept.length) rule.remove();
    else if (kept.length !== selectors.length) rule.selectors = kept;
  });
}
