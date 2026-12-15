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
