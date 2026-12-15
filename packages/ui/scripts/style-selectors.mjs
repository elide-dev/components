import postcss from "postcss";
import { transform } from "lightningcss";

// Lightning CSS represents :is() and :where() as selector lists, and
// :host() as a single selector. Visit the nested selectors in both cases.
export function visitClasses(filename, input, visit) {
  function rewrite(selector) {
    return selector.map(part => {
      if (part.type === "class") return visit(part.name) ?? part;
      if (!part.selectors) return part;
      const selectors = Array.isArray(part.selectors[0])
        ? part.selectors.map(rewrite)
        : rewrite(part.selectors);
      return { ...part, selectors };
    });
  }
  return transform({ filename, code: Buffer.from(input), visitor: { Selector: rewrite } }).code.toString();
}

// Give the browser one indexable selector per slot. A large :is() list on
// the subject makes Chromium test unrelated rules on every style change.
export function compileSelectors(input, candidates) {
  const missing = new Set(candidates.keys());
  const groups = [];
  const markers = new Map();
  const sheet = visitClasses("component-styles.css", input, token => {
    if (!candidates.has(token)) return;
    missing.delete(token);
    const names = [...candidates.get(token)];
    if (names.length === 1) return { type: "class", name: names[0] };
    // Repeated classes such as the override variant's && must expand to
    // the same slot, without cross-products between unrelated components.
    if (!markers.has(token)) {
      markers.set(token, "eld_recipe_" + groups.length);
      groups.push(names);
    }
    return { type: "class", name: markers.get(token) };
  });
  if (missing.size) throw Error("Unknown utilities: " + [...missing].join(", "));

  // Lightning CSS handles escaping and nested pseudo-classes. PostCSS splits
  // only top-level commas, keeping each utility's variants and order intact.
  const root = postcss.parse(sheet);
  root.walkRules(rule => {
    if (!rule.selector.includes(".eld_recipe_")) return;
    rule.selectors = rule.selectors.flatMap(selector => {
      const marker = /\.eld_recipe_(\d+)\b/.exec(selector);
      if (!marker) return [selector];
      return groups[marker[1]].map(name => selector.replaceAll(marker[0], "." + name));
    });
  });
  const css = root.toString();
  if (css.includes(".eld_recipe_")) throw Error("Unexpanded style selector");
  return css;
}
