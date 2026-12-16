// Absolute coverage, independent of the visible files. The scale diverges
// around 75%: red drains to a tinted grey as coverage approaches the midpoint,
// then green builds toward complete. Each arm holds one hue (the chart
// palette's negative and positive), so no step passes through the yellows and
// olives that turn muddy on a dark surface. The upper quartile gets its own
// arm, which keeps nearly complete files distinct from full coverage.
// Lightness is tuned separately for large labelled areas and thin meter strokes.
const MIDPOINT = 0.75;
const LOW_HUE = 26;
const HIGH_HUE = 152;
const round = (value: number) => Math.round(value * 1000) / 1000;

export function coverageColor(fraction: number, stroke = false) {
  const f = Math.min(1, Math.max(0, fraction));
  const low = f < MIDPOINT;
  // Distance from the midpoint, 0 to 1 along either arm.
  const reach = low ? 1 - f / MIDPOINT : (f - MIDPOINT) / (1 - MIDPOINT);
  const strength = reach ** 0.75;
  const hue = low ? LOW_HUE : HIGH_HUE;
  if (stroke) {
    const day = `oklch(${round(low ? 56 - 3 * strength : 56 + 4 * strength)}% ${round(0.03 + 0.17 * strength)} ${hue})`;
    const night = `oklch(${round(low ? 68 - 6 * strength : 68 + 6 * strength)}% ${round(0.03 + 0.17 * strength)} ${hue})`;
    return `light-dark(${day}, ${night})`;
  }
  const day = `oklch(${round(91 - (low ? 17 : 13) * strength)}% ${round(0.012 + 0.148 * strength)} ${hue})`;
  const night = `oklch(${round(29 + (low ? 13 : 14) * strength)}% ${round(0.015 + 0.115 * strength)} ${hue})`;
  return `light-dark(${day}, ${night})`;
}

export const coverageScale = `linear-gradient(to right in oklab, ${[0, 0.25, 0.5, 0.75, 0.85, 0.95, 1].map(
  (fraction) => `${coverageColor(fraction)} ${fraction * 100}%`,
).join(", ")})`;
