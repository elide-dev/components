import { useState } from "react";
import { CalendarDays, TriangleAlert } from "lucide-react";
import { useLocale } from "../i18n/locale-context";
import { formatChartValue, measured, seriesTone, type ChartData, type ChartProps } from "../lib/chart";
import { invalidPeriod } from "../lib/usage-period";
import { cn } from "../lib/utils";
import { BarChart } from "./bar-chart";
import { MetricReadout } from "./metric-readout";
import { NativeSelect } from "./native-select";
import { PieChart, type PieChartProps } from "./pie-chart";
import { TrendDetail, type TrendDetailProps } from "./trend-detail";

export interface UsagePeriod {
  /** Inclusive UTC date keys in YYYY-MM-DD format. */
  first: string;
  last: string;
  label: string;
  /** Zero is a known allowance. Null means the host has no limit data. */
  limit: number | null;
  /** Observation time in Unix milliseconds for this billing period. */
  asOf: number;
}

export interface UsageReportProps {
  label: string;
  /** One category per UTC day, keyed by YYYY-MM-DD. All series contribute to the total. */
  data: ChartData;
  /** Ordered, non-overlapping billing windows of up to one year each. */
  periods: readonly UsagePeriod[];
  labels: Record<"range" | "all" | "used" | "remaining" | "exceeded" | "unknown" |
    "incomplete" | "daily" | "history" | "breakdown", string> & {
      chart: ChartProps["labels"];
      trend: TrendDetailProps["labels"];
      shares: PieChartProps["labels"];
    };
  className?: string;
}

const dayMs = 86_400_000;

/** Never sum allowances across a billing boundary or impute zero for an unobserved day. */
export function UsageReport({ label, data, periods, labels, className }: UsageReportProps) {
  const { locale } = useLocale();
  const [range, setRange] = useState("");
  const [selection, setSelection] = useState<string>();
  const { unit, categories, series } = data;
  if (invalidPeriod(periods) >= 0) return <p role="status" className={className}>{labels.incomplete}</p>;
  const columns = new Map(categories.map((category, i) => [category.id, i]));
  const dates = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const selectedPeriod = periods.find(period => period.first === range);
  const days = (selectedPeriod ? [selectedPeriod] : periods).flatMap(period => {
    const start = Date.parse(period.first);
    const end = Date.parse(period.last);
    const length = 1 + (end - start) / dayMs;
    return Array.from({ length }, (_, index) => {
      const at = start + index * dayMs;
      const id = new Date(at).toISOString().slice(0, 10);
      const column = columns.get(id);
      const daily = series.map(row => {
        const n = column === undefined ? null : row.values[column];
        return measured(n) && n >= 0 ? n : null;
      });
      const total = daily.reduce<number>((sum, n) => sum + (n ?? NaN), daily.length ? 0 : NaN);
      return { id, label: column === undefined ? dates.format(at) : categories[column].label,
        at, value: measured(total) ? total : null, period, daily };
    });
  });
  const active = days.find(day => day.id === selection) ?? days.at(-1);
  if (!active) return <p role="status" className={className}>{labels.chart.empty}</p>;
  const period = active.period;
  const limit = measured(period.limit) && period.limit >= 0 ? period.limit : undefined;
  const sum = days.filter(day => day.period === period).reduce((n, day) => n + (day.value ?? NaN), 0);
  const total = measured(sum) ? sum : null;
  const remaining = total !== null && limit !== undefined ? limit - total : null;
  const exceeded = remaining !== null && remaining < 0;
  const partial = total === null;
  const readings = series.map((row, i) => ({ ...row, values: days.map(day => day.daily[i]) }));
  const metricLabels = {
    active: labels.used, idle: labels.used, delayed: labels.incomplete, disconnected: labels.incomplete,
    stale: labels.incomplete, missing: labels.incomplete, lastKnown: labels.used,
  };

  return (
    <section aria-label={label} className={cn("@container/usage min-w-0 text-sm tabular-nums", className)}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold tracking-tight wrap-anywhere">{label}</h2>
        <label className="flex max-w-full items-center gap-2">
          <CalendarDays size={16} aria-hidden className="shrink-0 text-muted-foreground" />
          <span className="sr-only">{labels.range}</span>
          <NativeSelect value={selectedPeriod?.first ?? ""} onChange={event => {
            setRange(event.currentTarget.value);
            setSelection(active.id);
          }} className="min-h-10 min-w-0 rounded-lg border border-border bg-card px-3 text-sm font-medium">
            <option value="">{labels.all}</option>
            {periods.map(p => <option key={p.first} value={p.first}>{p.label}</option>)}
          </NativeSelect>
        </label>
      </header>

      <div className="grid grid-cols-1 gap-4 @4xl/usage:grid-cols-[minmax(0,1.85fr)_minmax(17rem,1fr)]">
        <div className="min-w-0 space-y-4">
          <BarChart className="@4xl/usage:[--chart-height:16rem]" label={labels.daily} labels={labels.chart}
            data={{ unit, categories: days, series: readings }} selectedId={active.id} onSelect={setSelection} />
          <TrendDetail label={labels.history} description={labels.history} labels={labels.trend}
            selectedId={active.id} onSelect={setSelection} samples={days} unit={unit} />
        </div>
        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <MetricReadout label={period.label} unit={unit} limit={limit}
              now={period.asOf} staleAfter={dayMs} state="active" labels={metricLabels}
              sample={total === null ? null : { value: total, at: period.asOf }} />
            {total !== null && limit !== undefined && limit > 0 && (
              <div role="meter" aria-label={labels.used} aria-valuemin={0} aria-valuemax={limit}
                aria-valuenow={Math.min(total, limit)} aria-valuetext={formatChartValue(total, unit, locale)}
                className="mt-4 h-2 overflow-hidden rounded-sm bg-muted">
                <div className={cn("h-full rounded-sm forced-colors:bg-[CanvasText]!", exceeded ? "bg-[var(--chart-negative)]" : "bg-[var(--chart-primary)]")}
                  style={{ width: Math.min(100, total / limit * 100) + "%" }} />
              </div>
            )}
            {!partial && <div className={cn("mt-2 flex items-center gap-2 text-xs font-medium", exceeded ? "text-danger-emphasis" : "text-muted-foreground")}>
              {exceeded && <TriangleAlert size={14} aria-hidden />}
              {remaining === null ? labels.unknown : <>
                {exceeded ? labels.exceeded : labels.remaining}
                <bdi>{formatChartValue(Math.abs(remaining), unit, locale)}</bdi>
              </>}
            </div>}
          </div>
          <PieChart className="@4xl/usage:[--pie-size:11rem]" label={labels.breakdown + " · " + active.label} labels={labels.shares} variant="donut" unit={unit}
            slices={series.map((row, i) => ({
              id: row.id, label: row.label, tone: row.tone ?? seriesTone(i),
              value: active.daily[i],
            }))} />
        </div>
      </div>
    </section>
  );
}
