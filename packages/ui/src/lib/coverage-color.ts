// Absolute coverage, independent of the visible files. Give the upper quartile
// more hue range so nearly complete files remain distinct from full coverage.
// Lightness is tuned separately for large labelled areas and thin meter strokes.
const stops = [
  // fraction, hue, light theme L, dark theme L
  [0, 22, 72, 46],
  [0.25, 42, 79, 47],
  [0.5, 80, 86, 48],
  [0.75, 107, 89, 48],
  [0.9, 141, 82, 46],
  [1, 161, 72, 35],
] as const;

export function coverageColor(fraction: number, stroke = false) {
  const index = stops.findIndex(([value]) => fraction <= value);
  const [end, hue, light, dark] = stops[index]!;
  const [start, h, l, d] = stops[Math.max(0, index - 1)]!;
  const t = end === start ? 0 : (fraction - start) / (end - start);
  const angle = h + (hue - h) * t;
  const day = stroke ? 55 : l + (light - l) * t;
  const night = stroke ? 76 : d + (dark - d) * t;
  return `light-dark(oklch(${day}% 0.145 ${angle}), oklch(${night}% ${stroke ? 0.14 : 0.115} ${angle}))`;
}

export const coverageScale = `linear-gradient(to right in oklab, ${stops.map(
  ([fraction]) => `${coverageColor(fraction)} ${fraction * 100}%`,
).join(", ")})`;
