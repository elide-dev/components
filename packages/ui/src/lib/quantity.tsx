import { evidenceClasses as css } from "./styles/evidence";
import { cn, keyed } from "./utils";

import { quantityParts, type Segment } from "./quantity-parts";

/**
 * Figures as written, units quieter: smaller, in the text font and the
 * secondary color, held close to their figure. The locale's space becomes a
 * thin space, so the unit reads as part of the value and a copy still has a
 * space in it; a unit printed without a space gets the same small gap.
 */
export function QuantitySegments({ segments }: { segments: readonly Segment[] }) {
  return keyed(segments, segment => segment.text).map(({ item: segment, key }, index) => {
    if (!segment.unit) return segment.text;
    const lead = /^\s/.test(segment.text), trail = /\s$/.test(segment.text);
    const touches = (index > 0 && !lead) || (index < segments.length - 1 && !trail);
    return (
      <span key={key} className={cn(css.unit, touches && css.unitGap)}>
        {lead && "\u2009"}{segment.text.trim()}{trail && "\u2009"}
      </span>
    );
  });
}

export interface QuantityProps {
  format: Intl.NumberFormat;
  value: number;
  className?: string;
}

/** A number with its unit set quieter. */
export function Quantity({ format, value, className }: QuantityProps) {
  return <data value={value} className={className}><QuantitySegments segments={quantityParts(format, value)} /></data>;
}
