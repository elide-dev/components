import { SummaryNumber } from "../components/summary-number";
import { preciseFormat } from "../i18n/formatters";
import { measured } from "./chart";
import { evidenceClasses as evidence } from "./styles/evidence";

/**
 * A compact chart readout. Tables and slider descriptions retain the full reading.
 */
export function ChartValue({ value, unit, locale }: { value: number | null | undefined; unit: string; locale: string }) {
  if (!measured(value)) return <>—</>;
  if (Math.abs(value) >= 1000) return <SummaryNumber value={value} unit={unit} />;
  return <>
    {preciseFormat(locale).format(value)}
    {unit && <span className={evidence.unit}>{unit === "%" ? "" : "\u00a0"}{unit}</span>}
  </>;
}
