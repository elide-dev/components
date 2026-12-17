import { useLocale } from "../i18n/locale-context";
import { byteFormat, useDurationFormat } from "../lib/duration";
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

/** A duration in the catalog's one format, unit set quieter. */
export function Duration({ ms, className }: { ms: number; className?: string }) {
  const format = useDurationFormat();
  return <data value={ms} className={className}><Measure text={format.exact(ms)} /></data>;
}

/** A byte count in decimal units, unit set quieter. */
export function ByteSize({ bytes, className }: { bytes: number; className?: string }) {
  const { locale } = useLocale();
  return <data value={bytes} className={className}><Measure text={byteFormat(locale)(bytes)} /></data>;
}
