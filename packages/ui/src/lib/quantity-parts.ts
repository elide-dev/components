const UNIT = new Set(["percentSign", "unit", "currency", "compact"]);

export interface Segment { unit: boolean; text: string }
export type NumberPart = { type: string; value: string };

/** Group formatter parts into figures and units, keeping the locale's order. A space beside a unit travels with it. */
export function segmentParts(parts: readonly NumberPart[]) {
  const segments: Segment[] = [];
  parts.forEach((part, index) => {
    const next = parts[index + 1], previous = parts[index - 1];
    const joins = part.type === "literal" && !part.value.trim()
      && ((next && UNIT.has(next.type)) || (previous && UNIT.has(previous.type)));
    const unit = UNIT.has(part.type) || !!joins;
    const last = segments[segments.length - 1];
    if (last && last.unit === unit) last.text += part.value;
    else segments.push({ unit, text: part.value });
  });
  return segments;
}

/** Split a formatted number into figures and units, keeping the locale's order and spacing. */
export function quantityParts(format: Intl.NumberFormat, value: number) {
  return segmentParts(format.formatToParts(value));
}
