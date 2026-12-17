import type { CaseState } from "@elide-dev/code-core/test-report";
import { testOutcomeClasses as css } from "./styles/test-outcome";
import { cn } from "./utils";

/**
 * One symbol per outcome, the same in every test view. Each sits on its own
 * tint, so the symbol carries the meaning when the colour cannot be seen.
 */
export const outcomeGlyphs: Record<CaseState, string> = {
  passed: "✓", failed: "✕", errored: "!", skipped: "–", unreported: "?", pending: "·", running: "",
};
// Without motion the spinner would be a still ring, too close to pending's dot.
export const runningGlyph = "…";
export const tints: Record<CaseState, string> = {
  passed: css.passed, failed: css.failed, errored: css.errored, skipped: css.quiet,
  unreported: css.unreported, pending: css.quiet, running: css.running,
};

/** The tint and shape of an outcome square, for a control that draws itself as one, such as a grid cell. */
export const outcomeCell = (state: CaseState) => cn(css.badgeCell, tints[state]);
