import { splitMeasure } from "../lib/measure-parts";
import { QuantitySegments } from "../lib/quantity";
import { segmentParts, type NumberPart } from "../lib/quantity-parts";
import { measureClasses as css } from "../lib/styles/measure";
import { cn } from "../lib/utils";

/**
 * A value with its unit held close and quiet, the same way as `Quantity`:
 * from formatter parts, or from a formatted string such as "14 ms" split
 * where it can be.
 */
export function Measure({ parts, text, className }: { parts?: readonly NumberPart[]; text?: string; className?: string }) {
  const split = parts ?? (text !== undefined ? splitMeasure(text) : []);
  return <span className={cn(css.measure, className)}><QuantitySegments segments={segmentParts(split)} /></span>;
}
