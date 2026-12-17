export interface CoverageThresholds {
  /** Covered fraction, 0 to 1. Coverage below it is red. */
  low: number;
  /** Covered fraction, 0 to 1. Coverage below it is amber; at or above it, green. */
  high: number;
}

/** The tier a covered fraction falls in: low, partial or met. Undefined without usable thresholds. */
export function coverageTier(fraction: number, thresholds: CoverageThresholds | undefined) {
  if (!thresholds || !(thresholds.low <= thresholds.high)) return undefined;
  return fraction < thresholds.low ? "low" : fraction < thresholds.high ? "partial" : "met";
}
