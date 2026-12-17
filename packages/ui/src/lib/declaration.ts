import type { ApiSignatureProps } from "@elide-dev/code-core/doclet";

type Token = ApiSignatureProps["tokens"][number];

/**
 * Split a declaration at its parameter list: what leads up to and includes the opening parenthesis, one group per
 * parameter with its comma, and what follows. Returns nothing when there is no list to lay out.
 */
export function signatureParts<T extends { item: Token }>(parts: readonly T[]) {
  const open = parts.findIndex((p, i) => p.item.kind === "punct" && p.item.text.trim() === "(" && parts.slice(0, i).some(q => q.item.kind === "name"));
  if (open < 0) return undefined;
  const params: T[][] = [[]];
  let depth = 0, close = -1;
  const subscripts: boolean[] = [];
  for (let i = open + 1; i < parts.length; i++) {
    const { kind, text } = parts[i]!.item, mark = kind === "punct" ? text.trim() : "";
    if (mark === ")" && depth === 0) { close = i; break; }
    // Commas inside generics or annotation arguments belong to the parameter they are in. A square bracket nests only
    // as a subscript on a type (`list[str]`); around parameters it marks them optional (`path[, options]`) and the
    // commas inside it still separate parameters.
    if (kind === "punct") for (const ch of text) {
      if (ch === "[") subscripts.push(parts[i - 1]?.item.kind === "type");
      const nests = ch === "[" ? subscripts.at(-1)! : ch === "]" ? subscripts.pop() ?? false : true;
      if (nests) depth += "(<[".includes(ch) ? 1 : ")>]".includes(ch) ? -1 : 0;
    }
    params.at(-1)!.push(parts[i]!);
    if (mark === "," && depth === 0) params.push([]);
  }
  if (close < 0 || !params[0]!.length) return undefined;
  return { lead: parts.slice(0, open + 1), params: params.filter(group => group.length), tail: parts.slice(close) };
}

export const KEYWORDS = new Set(("public private protected internal static final abstract default synchronized native sealed open override suspend "
  + "void int long short byte char boolean float double extends super throws implements class interface enum record new var val fun def "
  + "async function const let export readonly keyof typeof infer is in None null undefined true false True False").split(" "));
// Names that are a keyword in one language and an ordinary type in another. Where a type is expected they are a type.
export const PRIMITIVES = new Set("void int long short byte char boolean float double".split(" "));
export const LEX = /(\s+)|(@[\w.]+)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\d[\w.]*)|([A-Za-z_$][\w$]*)|([^])/y;

/**
 * Reads a declaration written as plain text into the tokens a signature is drawn from, so a producer that sends only
 * a string still gets the same coloring and layout. It names what it can tell from shape alone and leaves the rest
 * plain: `fs.readFile(path[, options])`, `def fetch(name: str, *, timeout: float = 30.0) -> Plan | None` and
 * `public BuildPlan find(String name)` all read correctly. `module` is where the function lives, shown before its name.
 */
export function declarationTokens(text: string, module?: string): ApiSignatureProps["tokens"] {
  const tokens: Token[] = [];
  // depth: inside the parameter list. nest: inside a generic or subscript. typed: after a colon, where a type is written.
  let depth = 0, nest = 0, named = false, typed = false, at = 0;
  const lex = new RegExp(LEX.source, "y");
  while (at < text.length) {
    lex.lastIndex = at;
    const match = lex.exec(text);
    if (!match) break;
    const [raw, space, annotation, quoted, number, word] = match;
    at += raw.length;
    if (space) tokens.push({ kind: "punct", text: /\n/.test(space) ? " " : space });
    else if (annotation) tokens.push({ kind: "annotation", text: annotation });
    else if (quoted || number) tokens.push({ kind: "literal", text: raw });
    else if (!word) {
      if (raw === "(") depth++;
      else if (raw === ")") { depth--; typed = false; }
      else if ("<[{".includes(raw)) nest++;
      else if (">]}".includes(raw)) nest = Math.max(0, nest - 1);
      else if (raw === ":" && depth > 0) typed = true;
      else if ((raw === "," || raw === "=") && nest === 0) typed = false;
      tokens.push({ kind: "punct", text: raw });
    } // A word directly before the list is the function's name, even one that is a keyword elsewhere (`open(`).
    else if (!named && depth === 0 && text[at] === "(") {
      named = true;
      // The module goes directly before the name, after any `def` or `async` that opens the declaration.
      if (module) tokens.push({ kind: "namespace", text: module }, { kind: "punct", text: "." });
      tokens.push({ kind: "name", text: word });
    } else if (KEYWORDS.has(word) && !(PRIMITIVES.has(word) && (typed || (named && depth === 0)))) tokens.push({ kind: "keyword", text: word });
    // A qualifier such as `fs` in `fs.readFile(` says where the function lives. It is not a type.
    else if (!named && depth === 0 && /^(?:\.[A-Za-z_$][\w$]*)+\(/.test(text.slice(at))) tokens.push({ kind: "namespace", text: word });
    else tokens.push({ kind: depth > 0 && !typed && /^[a-z_]/.test(word) ? "param" : "type", text: word });
  }
  return tokens;
}
