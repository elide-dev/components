/**
 * A member's declaration, marked for the row that shows it. A member's row holds its one signature: closed, the row
 * reads as a list (the return type, name and parameter types, with static and suspend); open, it shows the whole
 * declaration. `rowView` marks the tokens a closed row leaves out (`hidden`): visibility and other modifiers,
 * annotations, method type parameters, parameter names and default values, throws clauses and annotation
 * defaults, and the line breaks inside the parentheses. White space is split from punctuation, so what is hidden
 * takes the space around it along.
 */
import type { Token } from "./model";

export interface RowPiece {
  token: Token;
  hidden: boolean;
}

/** Modifiers a closed row leaves out; static and suspend change how a member is called, and stay. */
const MODIFIERS = new Set([
  "public", "protected", "private", "internal", "final", "abstract", "default", "synchronized", "native", "strictfp",
  "transient", "volatile", "sealed", "non-sealed", "open", "override", "fun", "val", "var", "const", "lateinit",
  "inline", "operator", "infix", "tailrec", "external", "data", "value", "actual", "expect", "crossinline",
  "noinline", "reified",
]);

export function rowView(tokens: Token[], options: { kotlin: boolean; nameOnly?: boolean }): RowPiece[] {
  // Punctuation split into white space and the rest.
  const pieces: RowPiece[] = [];
  for (const token of tokens) {
    if (token.kind !== "punct") {
      pieces.push({ token, hidden: false });
      continue;
    }
    for (const text of token.text.split(/(\s+|[()])/)) if (text) pieces.push({ token: { ...token, text }, hidden: false });
  }
  const ws = (i: number) => pieces[i]?.token.kind === "punct" && /^\s+$/.test(pieces[i]!.token.text);
  const hide = (i: number) => { if (pieces[i]) pieces[i]!.hidden = true; };
  // Annotation arguments are one unit. Parentheses inside string literals are just text.
  const annotationEnd = (start: number): number => {
    if (pieces[start + 1]?.token.text !== "(") return start;
    let depth = 0;
    for (let i = start + 1; i < pieces.length; i++) {
      const { token } = pieces[i]!;
      if (token.kind !== "punct") continue;
      if (token.text === "(") depth++;
      if (token.text === ")" && --depth === 0) return i;
    }
    return start;
  };
  if (options.nameOnly) {
    for (const piece of pieces) piece.hidden = piece.token.kind !== "name";
    return pieces;
  }
  let named = false;
  let typed = false;
  let depth = 0;
  for (let i = 0; i < pieces.length; i++) {
    const { token } = pieces[i]!;
    const text = token.text;
    if (token.kind === "keyword" && (text === "throws" || (text === "default" && named))) {
      // The rest is the throws clause or an annotation element's default.
      if (ws(i - 1)) hide(i - 1);
      for (let j = i; j < pieces.length; j++) hide(j);
      break;
    }
    if (token.kind === "annotation") {
      const end = annotationEnd(i);
      for (; i <= end; i++) hide(i);
      i--;
      if (ws(i + 1)) hide(++i);
      continue;
    }
    if (token.kind === "keyword" && MODIFIERS.has(text) && !named) {
      hide(i);
      if (ws(i + 1)) hide(++i);
      continue;
    }
    if (token.kind === "punct" && text.startsWith("<") && !named && !typed) {
      // A method's type parameters, before its return type.
      let angles = 0;
      for (; i < pieces.length; i++) {
        if (pieces[i]!.token.kind === "annotation") {
          const end = annotationEnd(i);
          for (; i <= end; i++) hide(i);
          i--;
          continue;
        }
        hide(i);
        if (pieces[i]!.token.kind !== "punct") continue;
        for (const ch of pieces[i]!.token.text) angles += ch === "<" ? 1 : ch === ">" ? -1 : 0;
        if (angles === 0 && pieces[i]!.token.text.includes(">")) break;
      }
      if (ws(i + 1)) hide(++i);
      continue;
    }
    if (token.kind === "type" || (token.kind === "keyword" && !MODIFIERS.has(text))) typed = true;
    if (token.kind === "name") named = true;
    if (token.kind === "punct") {
      for (const ch of text) depth += ch === "(" ? 1 : ch === ")" ? -1 : 0;
      // Breaks that open and close the parameter list go; one between parameters reads as the space it collapses to.
      if (/\n/.test(text) && (/\($/.test(pieces[i - 1]?.token.text ?? "") || /^\)/.test(pieces[i + 1]?.token.text ?? "") || /^,$/.test(pieces[i + 1]?.token.text ?? ""))) hide(i);
      if (text === "=" && depth > 0) {
        // A default argument: up to the next parameter or the list's end.
        if (ws(i - 1)) hide(i - 1);
        let nested = 0;
        for (; i < pieces.length; i++) {
          const t = pieces[i]!.token.text;
          if (pieces[i]!.token.kind === "punct" && nested === 0 && (/^[,)]/.test(t))) { i--; break; }
          for (const ch of t) nested += ch === "(" || ch === "<" ? 1 : ch === ")" || ch === ">" ? -1 : 0;
          hide(i);
        }
      }
      continue;
    }
    if (token.kind === "param") {
      hide(i);
      if (options.kotlin) {
        // name: Type
        if (pieces[i + 1]?.token.text === ":") hide(++i);
        if (ws(i + 1)) hide(++i);
      } else if (ws(i - 1)) {
        // Type name
        hide(i - 1);
      }
    }
  }
  return pieces;
}
