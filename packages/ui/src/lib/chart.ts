import { preciseFormat } from "../i18n/formatters";
import { chartClasses as css } from "./styles/chart";
/** A categorical role identifies a series. Outcome roles require a domain judgment. */
export type ChartTone = "primary" | "secondary" | "tertiary" | "quaternary" | "neutral" | "positive" | "negative";

export interface ChartCategory {
  /** Stable across sorting, localization and filtering. */
  id: string;
  label: string;
}

export interface ChartSeries extends ChartCategory {
  /** Set explicitly when comparing views with a different series order. */
  tone?: ChartTone;
  /** One entry per category, in order. A null is an unobserved value. */
  values: readonly (number | null)[];
}

export interface ChartData {
  categories: readonly ChartCategory[];
  series: readonly ChartSeries[];
  /** All series on an axis share one localized unit. */
  unit: string;
}

export interface ChartProps {
  data: ChartData;
  label: string;
  labels: Record<"empty" | "table" | "reference", string>;
  /** Supply both props to synchronize a selection with another view. */
  selectedId?: string;
  onSelect?: (id: string) => void;
  reference?: number | undefined;
  className?: string;
}

export function measured(value: number | null | undefined): value is number {
  return value != null && Number.isFinite(value);
}

/** Match plotted points to their legend markers independently of color. */
export const chartSymbols = [css.roundedFull, css.diamond, "", css.chartSymbols];

const seriesRoles = ["primary", "secondary", "tertiary", "quaternary"] as const;

export function seriesTone(index: number) {
  return seriesRoles[index % seriesRoles.length];
}

export function chartColor(tone: ChartTone | undefined, index: number) {
  return "var(--chart-" + (tone ?? seriesTone(index)) + ")";
}

/** Keep precision in readouts and tables. Compact notation is reserved for axes. */
export function formatChartValue(value: number | null | undefined, unit: string, locale: string) {
  if (!measured(value)) return "—";
  const text = preciseFormat(locale).format(value);
  return unit ? text + (unit === "%" ? "" : "\u00a0") + unit : text;
}
