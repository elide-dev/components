import { preciseFormat } from "../i18n/formatters";
import { measured } from "./chart";
import { evidenceClasses as evidence } from "./styles/evidence";

/**
 * A chart value with its unit set small and quiet beside the number. The text
 * is the same as formatChartValue's, so copying and assertions are unchanged.
 */
export function ChartValue({ value, unit, locale }: { value: number | null | undefined; unit: string; locale: string }) {
  if (!measured(value)) return <>—</>;
  return <>
    {preciseFormat(locale).format(value)}
    {unit && <span className={evidence.unit}>{unit === "%" ? "" : "\u00a0"}{unit}</span>}
  </>;
}
