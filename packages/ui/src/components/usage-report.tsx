import { ChartValue } from "../lib/chart-value";
import { dayFormat } from "../i18n/formatters";
import { usageReportClasses as css } from "../lib/styles/usage-report";
import { useMemo, useState } from "react";
import { CalendarDays, TriangleAlert } from "../lib/icons";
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

function dailyUsage(data: ChartData, periods: readonly UsagePeriod[], range: string, locale: string) {
  const { categories, series } = data;
  if (invalidPeriod(periods) >= 0) return null;
  const columns = new Map(categories.map((category, i) => [category.id, i]));
  const dates = dayFormat(locale);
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
      return { id, label: column === undefined ? dates.format(at) : categories[column]!.label,
        at, value: measured(total) ? total : null, period, daily };
    });
  });
  const readings = series.map((row, i) => ({ ...row, values: days.map(day => day.daily[i] ?? null) }));
  const totals = new Map<UsagePeriod, number>();
  for (const day of days) totals.set(day.period, (totals.get(day.period) ?? 0) + (day.value ?? NaN));
  return { days, selectedPeriod, chart: { unit: data.unit, categories: days, series: readings }, totals };
}

function allowance(period: UsagePeriod, sum: number | undefined) {
  const limit = measured(period.limit) && period.limit >= 0 ? period.limit : undefined;
  const total = measured(sum) ? sum : null;
  const remaining = total !== null && limit !== undefined ? limit - total : null;
  const exceeded = remaining !== null && remaining < 0;
  const partial = total === null;
  return { total, limit, remaining, exceeded, partial };
}

/** Never sum allowances across a billing boundary or impute zero for an unobserved day. */
export function UsageReport({ label, data, periods, labels, className }: UsageReportProps) {
  const { locale } = useLocale();
  const [range, setRange] = useState("");
  const [selection, setSelection] = useState<string>();
  const { unit, series } = data;
  const usage = useMemo(
    () => dailyUsage(data, periods, range, locale), [data, periods, range, locale],
  );
  if (!usage) return <p role="status" className={className}>{labels.incomplete}</p>;
  const { days, selectedPeriod, chart, totals } = usage;
  const active = days.find(day => day.id === selection) ?? days.at(-1);
  if (!active) return <p role="status" className={className}>{labels.chart.empty}</p>;
  const period = active.period;
  const { total, limit, remaining, exceeded, partial } = allowance(period, totals.get(period));
  const metricLabels = {
    active: labels.used, idle: labels.used, delayed: labels.incomplete, disconnected: labels.incomplete,
    stale: labels.incomplete, missing: labels.incomplete, lastKnown: labels.used,
  };

  return (
    <section aria-label={label} className={cn(css.section, className)}>
      <header className={css.header}>
        <h2 className={css.h2}>{label}</h2>
        <label className={css.label}>
          <CalendarDays size={16} aria-hidden className={css.calendarDays} />
          <span className={css.srOnly}>{labels.range}</span>
          <NativeSelect value={selectedPeriod?.first ?? ""} onChange={event => {
            setRange(event.currentTarget.value);
            setSelection(active.id);
          }} className={css.nativeSelect}>
            <option value="">{labels.all}</option>
            {periods.map(p => <option key={p.first} value={p.first}>{p.label}</option>)}
          </NativeSelect>
        </label>
      </header>

      <div className={css.layout}>
        <div className={css.layoutMinW0SpaceY4}>
          <BarChart className={css.barChart} label={labels.daily} labels={labels.chart}
            data={chart} selectedId={active.id} onSelect={setSelection} />
          <TrendDetail label={labels.history} description={labels.history} labels={labels.trend}
            selectedId={active.id} onSelect={setSelection} samples={days} unit={unit} />
        </div>
        <div className={css.layoutMinW0SpaceY4}>
          <div className={css.layoutRoundedXlBorder}>
            <MetricReadout label={period.label} unit={unit} limit={limit}
              now={period.asOf} staleAfter={dayMs} state="active" labels={metricLabels}
              sample={total === null ? null : { value: total, at: period.asOf }} />
            {total !== null && limit !== undefined && limit > 0 && (
              <div className={css.layoutMt4H2}>
                <meter className={css.srOnly} aria-label={labels.used} min={0} max={limit}
                  value={Math.min(total, limit)} aria-valuetext={formatChartValue(total, unit, locale)} />
                <div className={cn(css.layoutHFullRoundedSm, exceeded ? css.layoutBgVarChartNegative : css.layoutBgVarChartPrimary)}
                  style={{ width: Math.min(100, total / limit * 100) + "%" }} />
              </div>
            )}
            {!partial && <div className={cn(css.layoutMt2Flex, exceeded ? css.textDangerEmphasis : css.textMutedForeground)}>
              {exceeded && <TriangleAlert size={14} aria-hidden />}
              {remaining === null ? labels.unknown : <>
                {exceeded ? labels.exceeded : labels.remaining}
                <bdi><ChartValue value={Math.abs(remaining)} unit={unit} locale={locale} /></bdi>
              </>}
            </div>}
          </div>
          <PieChart className={css.pieChart} label={labels.breakdown + " · " + active.label} labels={labels.shares} variant="donut" unit={unit}
            slices={series.map((row, i) => ({
              id: row.id, label: row.label, tone: row.tone ?? seriesTone(i),
              value: active.daily[i] ?? null,
            }))} />
        </div>
      </div>
    </section>
  );
}
