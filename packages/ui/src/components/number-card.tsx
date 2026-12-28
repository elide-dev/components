import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { summaryNumberClasses as css } from "../lib/styles/summary-number";
import { cn } from "../lib/utils";
import { SummaryNumber, type SummaryNumberProps } from "./summary-number";

export interface NumberCardProps extends Omit<SummaryNumberProps, "embedded"> {
  /** What the headline measures, in the reader's language. */
  label: string;
}

/** A single named measurement. Use MetricReadout for live observations and StatStrip for a group. */
export function NumberCard({ label, className, ...reading }: NumberCardProps) {
  return (
    <dl data-slot="number-card" data-eld-graphic="" className={cn(css.card, className)}>
      <dt className={css.label}><bdi>{label}</bdi></dt>
      <dd className={cn(css.reading, evidence.headlineCard)}><SummaryNumber {...reading} /></dd>
    </dl>
  );
}
