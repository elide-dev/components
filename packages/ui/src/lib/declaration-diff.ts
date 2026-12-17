import type { ApiSignatureProps } from "@elide-dev/code-core/doclet";

type Token = ApiSignatureProps["tokens"][number];

/**
 * Merges two declarations into one line: tokens both have, tokens only the baseline has, and tokens only the
 * candidate has, in reading order, by longest common subsequence. Removed tokens come before what replaced them.
 */
export function declarationDiff(before: readonly Token[], after: readonly Token[]) {
  const a = before, b = after;
  // One flat table: row i starts at i * width.
  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  const at = (i: number, j: number) => table[i * width + j]!;
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    table[i * width + j] = a[i]!.text === b[j]!.text ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
  const line: { token: Token; change?: "removed" | "added" }[] = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && a[i]!.text === b[j]!.text) { line.push({ token: b[j]! }); i++; j++; }
    else if (j >= b.length || (i < a.length && at(i + 1, j) >= at(i, j + 1))) line.push({ token: a[i++]!, change: "removed" });
    else line.push({ token: b[j++]!, change: "added" });
  }
  return line;
}

export type DiffPart = ReturnType<typeof declarationDiff>[number];
const FOLD = 4;

/**
 * Fits a diff line to a width in characters by folding unchanged text into marks. The name and every changed token
 * always stay. What leads up to the name goes first, then what follows the parameter list, then unchanged
 * parameters from the last one back.
 */
export function fitLine(line: readonly DiffPart[], budget: number): (DiffPart | { folded: string })[] {
  const size = (parts: readonly (DiffPart | { folded: string })[]) => parts.reduce((sum, part) => sum + ("folded" in part ? FOLD : part.token.text.length), 0);
  if (size(line) <= budget) return [...line];
  const name = line.findIndex(part => part.token.kind === "name");
  if (name < 0) return [...line];
  let close = line.length;
  for (let i = name, depth = 0; i < line.length; i++) for (const char of line[i]!.token.text) {
    if (char === "(") depth++;
    else if (char === ")" && --depth === 0 && close === line.length) close = i + 1;
  }
  // Folds every run of unchanged tokens in a span, keeping a space on each side of a mark.
  const fold = (parts: readonly DiffPart[]) => {
    const out: (DiffPart | { folded: string })[] = [];
    for (const part of parts) {
      const last = out.at(-1);
      if (part.change) out.push(part);
      else if (last && "folded" in last) last.folded += part.token.text;
      else out.push({ folded: part.token.text });
    }
    return out.flatMap((part, i) => "folded" in part ? (part.folded.trim() ? [part, ...(i < out.length - 1 || /\s$/.test(part.folded) ? [{ token: { kind: "punct", text: " " } } as DiffPart] : [])] : []) : [part]);
  };
  const lead = fold(line.slice(0, name)), list = line.slice(name, close), tail = line.slice(close);
  const fitted = [...lead, ...list, ...tail];
  if (size(fitted) <= budget) return fitted;
  const folded = tail.some(part => part.token.text.trim()) ? [{ token: { kind: "punct", text: " " } } as DiffPart, ...fold(tail)] : [];
  // Parameters give way from the end: each unchanged one between commas becomes a mark until the line fits.
  const kept: (DiffPart | { folded: string })[] = [...list];
  const fixed = size(lead) + size(folded);
  for (let end = kept.length - 1; fixed + size(kept) > budget && end > 1;) {
    let start = end - 1;
    while (start > 1 && !("folded" in kept[start]!) && !(kept[start] as DiffPart).change && !/^[,(]/.test((kept[start] as DiffPart).token.text)) start--;
    const run = kept.slice(start + 1, end).filter((part): part is DiffPart => !("folded" in part));
    if (run.length && run.every(part => !part.change) && run.some(part => part.token.text.trim()))
      kept.splice(start + 1, end - start - 1, { folded: run.map(part => part.token.text).join("") });
    end = start;
  }
  return [...lead, ...kept, ...folded];
}
