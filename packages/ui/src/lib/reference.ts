import { measured } from "./chart";

/** Which side of a reference is good: "lower" for a budget, "higher" for a target. */
export type Better = "lower" | "higher" | undefined;

/** Whether a value is on the wrong side of the reference: "over" a budget or "under" a target. */
export function missedReference(value: number | null | undefined, reference: number | undefined, better: Better) {
  if (!better || !measured(value) || !measured(reference) || value === reference) return undefined;
  if (better === "lower") return value > reference ? "over" as const : undefined;
  return value < reference ? "under" as const : undefined;
}
