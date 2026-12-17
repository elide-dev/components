import { Ban } from "../lib/icons";
import { outcomeGlyphs, tints } from "../lib/outcome";
import { runVerdictClasses as css } from "../lib/styles/run-verdict";
import { testOutcomeClasses as mark } from "../lib/styles/test-outcome";
import { cn } from "../lib/utils";

export type RunVerdictState = "failed" | "canceled" | "succeeded";

export interface RunVerdictProps {
  verdict: RunVerdictState;
  /** The words, such as "Run failed"; also the status's accessible name. */
  label: string;
  className?: string;
}

// A failed run is red, as a hard error is; success takes the good signal, which turns blue where green and red
// cannot be told apart; a canceled run is neutral. Each mark's shape differs, so it reads without colour.
const tones: Record<RunVerdictState, { tint: string; ink: string }> = {
  failed: { tint: tints.errored, ink: css.failedInk },
  succeeded: { tint: tints.passed, ink: css.succeededInk },
  canceled: { tint: tints.skipped, ink: css.canceledInk },
};

/** A run's overall verdict as a mark and its words. */
export function RunVerdict({ verdict, label, className }: RunVerdictProps) {
  const { tint, ink } = tones[verdict];
  return (
    <span role="status" aria-label={label} className={cn(css.root, ink, className)}>
      <span aria-hidden className={cn(mark.badge, tint)}>
        {verdict === "canceled" ? <Ban className={css.icon} /> : outcomeGlyphs[verdict === "failed" ? "failed" : "passed"]}
      </span>
      {label}
    </span>
  );
}
