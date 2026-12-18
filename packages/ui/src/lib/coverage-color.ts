import type * as React from "react";

// Absolute coverage runs red, amber, green, from the theme's --coverage-low,
// --coverage-partial and --coverage-met, so color-vision settings apply.
// Marks get their color in coverage.css (.eld-coverage-mark), from a covered
// fraction; this is the same range as one gradient, at the default stops.
export const coverageScale =
  "linear-gradient(to right in oklch, var(--coverage-low), var(--coverage-partial) 50%, var(--coverage-met) 80%)";

/**
 * A mark's color as one mix between two theme colors: low to partial below the low stop, then partial to met,
 * reaching 65% met at the gate and pure met at full coverage, so 90% and 100% read apart. Worked out here so the
 * CSS stays a single color-mix: nested mixes and relative colors crash some WebKit builds.
 */
export function coverageMark(fraction: number, stops: { low: number; high: number }): React.CSSProperties {
  const clamp = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const pct = (value: number) => `${(clamp(value) * 100).toFixed(2)}%`;
  const toMet = clamp((fraction - stops.low) / Math.max(stops.high - stops.low, 0.001));
  const beyond = clamp((fraction - stops.high) / Math.max(1 - stops.high, 0.001));
  const below = fraction < stops.low;
  return {
    "--eld-coverage": fraction.toFixed(4),
    "--eld-coverage-from": below ? "var(--coverage-low)" : "var(--coverage-partial)",
    "--eld-coverage-to": below ? "var(--coverage-partial)" : "var(--coverage-met)",
    "--eld-coverage-mix": pct(below ? fraction / Math.max(stops.low, 0.001) : fraction < stops.high ? toMet * 0.65 : 0.65 + 0.35 * beyond),
    // How far a file is toward meeting the gate: a missed-lines bar fades to neutral as it gets there.
    "--eld-coverage-settled": pct(toMet),
  } as React.CSSProperties;
}
