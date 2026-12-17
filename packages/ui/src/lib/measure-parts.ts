import type { NumberPart } from "./quantity-parts";

// "14 ms", "1.20 s", "5s", "84.2 %": a number, an optional space (also no-break or narrow), then letters.
const measured = /^([+\-−]?[\d.,\u00a0\u202f']*\d)([\s\u00a0\u202f]?)(\p{L}[\p{L}/·.]*|µs|%)$/u;

/** Splits a formatted string into number, space and unit parts, or returns it whole. */
export function splitMeasure(text: string): NumberPart[] {
  const match = measured.exec(text.trim());
  if (!match) return [{ type: "literal", value: text }];
  const parts: NumberPart[] = [{ type: "integer", value: match[1]! }];
  if (match[2]) parts.push({ type: "literal", value: match[2] });
  parts.push({ type: "unit", value: match[3]! });
  return parts;
}
