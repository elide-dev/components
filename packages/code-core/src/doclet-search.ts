/** Search ranking, shared by the client bundle and its tests. */

/** A search index entry: [label, kind, path from the site root, context, summary, optional overload details]. */
export type Entry = [label: string, kind: string, path: string, context: string, summary: string, details?: string | undefined];

// Guides lead: someone who types a topic wants the page that explains it. Sections rank with members.
const KIND_RANK: Record<string, number> = { guide: 0, section: 3, package: 0, method: 3, function: 3, field: 4, property: 4, constructor: 5, enumConstant: 4, annotationElement: 4 };

/** Ranks entries: exact name, prefix, word start, substring; types before members; shorter first. */
export function search(entries: readonly Entry[], query: string, limit = 40): Entry[] {
  const q = query.trim().toLowerCase();
  if (!q || limit === 0) return [];
  // Keep a bounded batch of the best matches. Stable sorting and rejecting ties
  // at the cutoff preserve index order, including overloads with equal scores.
  const batch = Number.isInteger(limit) && limit > 0 ? limit : Infinity;
  let cutoff = Infinity;
  const scored: [number, Entry][] = [];
  for (const entry of entries) {
    const label = entry[0];
    const paren = label.indexOf("(");
    const name = (paren < 0 ? label : label.slice(0, paren)).toLowerCase();
    const simple = name.slice(name.lastIndexOf(".") + 1);
    let score: number;
    if (simple === q || name === q || label.toLowerCase() === q) score = 0;
    else if (simple.startsWith(q)) score = 1;
    else if (name.startsWith(q)) score = 2;
    else if (cutoff <= 30) continue;
    else if (wordStart(label, q)) score = 3;
    else if (cutoff <= 40) continue;
    else if (name.includes(q)) score = 4;
    else if (cutoff <= 50) continue;
    else if (`${entry[3]}.${label}`.toLowerCase().includes(q)) score = 5;
    else if (entry[4].toLowerCase().includes(q)) score = 6;
    else if (entry[1].toLowerCase() === q || entry[5]?.toLowerCase().includes(q)) score = 7;
    else continue;
    const rank = score * 10 + (KIND_RANK[entry[1]] ?? 1) + Math.min(label.length, 80) / 100;
    if (rank >= cutoff) continue;
    scored.push([rank, entry]);
    if (scored.length === batch * 2) {
      scored.sort((a, b) => a[0] - b[0]);
      scored.length = batch;
      cutoff = scored[batch - 1]![0];
    }
  }
  scored.sort((a, b) => a[0] - b[0]);
  return scored.slice(0, limit).map(s => s[1]);
}

function wordStart(label: string, q: string): boolean {
  // Camel-case and dotted word starts: "rt" matches "ResolvedType".
  let starts = "";
  let previousWord = false;
  let previousLowerOrDigit = false;
  for (let i = 0; i < label.length; i++) {
    const c = label.charCodeAt(i);
    const upper = c >= 65 && c <= 90;
    const lowerOrDigit = (c >= 97 && c <= 122) || (c >= 48 && c <= 57);
    if ((upper || lowerOrDigit) && (!previousWord || (upper && previousLowerOrDigit))) {
      starts += label.charAt(i).toLowerCase();
    }
    previousWord = upper || lowerOrDigit;
    previousLowerOrDigit = lowerOrDigit;
  }
  if (starts.includes(q)) return true;
  // A component after a dot, parenthesis or space must itself contain the query.
  if (/[.(\s]/.test(q)) return false;
  const lower = label.toLowerCase();
  for (let at = lower.indexOf(q); at >= 0; at = lower.indexOf(q, at + 1)) {
    if (!at || /[.(\s]/.test(lower.charAt(at - 1))) return true;
  }
  return false;
}
