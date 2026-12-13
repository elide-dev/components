import { scaleLinear } from "d3-scale";
import { ArrowDown, ArrowUp, Cpu, GitCompare, TriangleAlert } from "lucide-react";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";
import type { BenchmarkComparisonProps } from "./benchmark-comparison";
import { CopyCommand } from "./copy-command";

export interface BenchmarkRun {
  revision: string;
  /** Comparable machine and OS identity. */
  platform: string;
  toolchain: string;
  count: number;
  value: number | null;
  /** Supplied bounds in the same unit as value. Never inferred from sample count. */
  interval?: readonly [number, number];
  samplesHref?: string;
}

export interface BenchmarkRegressionProps extends Pick<BenchmarkComparisonProps, "unit" | "better"> {
  label: string;
  /** Both runs must measure the same workload, statistic and kind of interval. */
  baseline: BenchmarkRun;
  candidate: BenchmarkRun;
  rangeHref: string;
  command: string;
  labels: Record<"lower" | "higher" | "samples" | "interval" | "reproduce" | "missing"
    | "platform" | "toolchain" | "uncertain" | "overlap", string>;
  className?: string;
}

function measurement(run: BenchmarkRun) {
  const { value, interval, count } = run;
  if (value === null || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(count) || count < 1) {
    return null;
  }
  const bounds = interval && interval.every(Number.isFinite) && interval[0] >= 0 &&
    interval[0] <= value && value <= interval[1] ? interval : null;
  return { value, bounds };
}

/** Compare observed ranges conservatively. Separation alone does not establish statistical significance. */
export function BenchmarkRegression({
  label, unit, better, baseline, candidate, rangeHref, command, labels, className,
}: BenchmarkRegressionProps) {
  const { locale } = useLocale();
  const m = useMessages().benchmarkComparison;
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 21 });
  const a = measurement(baseline), b = measurement(candidate);
  const sharedEnvironment = baseline.platform === candidate.platform && baseline.toolchain === candidate.toolchain;
  const reasons: string[] = [];
  if (!baseline.platform.trim() || baseline.platform !== candidate.platform) reasons.push(labels.platform);
  if (!baseline.toolchain.trim() || baseline.toolchain !== candidate.toolchain) reasons.push(labels.toolchain);
  if (!a || !b) reasons.push(labels.missing);
  if (a?.value === 0) reasons.push(m.unavailable);
  if (a && b) {
    if (!a.bounds || !b.bounds || baseline.count < 2 || candidate.count < 2) reasons.push(labels.uncertain);
    else if (a.bounds[0] <= b.bounds[1] && b.bounds[0] <= a.bounds[1]) reasons.push(labels.overlap);
  }
  const delta = a && b && a.value > 0 ? (b.value - a.value) / a.value : 0;
  if (!Number.isFinite(delta)) reasons.push(m.unavailable);
  const improved = better === "lower" ? delta < 0 : delta > 0;
  const tone = reasons.length ? "text-foreground" : improved ? "text-success-emphasis" : "text-danger-emphasis";
  const Arrow = delta > 0 ? ArrowUp : ArrowDown;
  const points = [a, b].flatMap(point => point ? point.bounds ?? [point.value] : []);
  const domain = points.length ? [Math.min(...points), Math.max(...points)] : [0, 1];
  const extent = scaleLinear(domain, [0, 100]).nice(4);
  const ticks = points.length ? extent.ticks(4) : [];
  // Keep exact labels beside each run even when a dense axis needs fewer ticks.
  const endpointsOnly = ticks.some(tick => number.format(tick).length > 4);
  const rows = [[m.baseline, baseline, a], [m.candidate, candidate, b]] as const;
  return (
    <figure className={cn("@container grid min-w-0 grid-cols-1 gap-4 text-sm wrap-anywhere tabular-nums", className)}>
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong className="font-display text-lg tracking-tight">{label}</strong>
          <p className="text-xs text-muted-foreground">{labels[better]} · {labels.interval}</p>
        </div>
        <div role="status" className="text-sm font-semibold">
          {reasons.length ? (
            <div className="flex items-start gap-2 text-warning-emphasis">
              <TriangleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
              <ul>{reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
            </div>
          ) : (
            <span className={cn("flex items-center gap-1 text-base", tone)}>
              <Arrow size={18} aria-hidden />
              {formatMessage(improved ? m.improved : m.regressed, {
                percent: new Intl.NumberFormat(locale, { style: "percent", maximumSignificantDigits: 3 }).format(Math.abs(delta)),
              })}
            </span>
          )}
        </div>
      </figcaption>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-4 gap-y-3 @lg:grid-cols-[minmax(0,1fr)_2fr_minmax(0,1fr)]">
        {rows.map(([role, run, point], index) => (
          <div key={role} className="col-span-full grid grid-cols-subgrid items-center gap-y-2">
            <div>
              <span className="font-medium">{role}</span>
              <bdi className="block font-mono text-xs text-muted-foreground">{run.revision}</bdi>
              {run.samplesHref ? (
                <a href={run.samplesHref} className="inline-block py-1 text-xs text-info-emphasis underline underline-offset-2">
                  <span className="sr-only">{role} </span>{number.format(run.count)} {labels.samples}
                </a>
              ) : <span className="block py-1 text-xs text-muted-foreground">{number.format(run.count)} {labels.samples}</span>}
            </div>
            <div aria-hidden dir="ltr" className="relative col-span-full row-start-2 mx-3 h-8 @lg:col-span-1 @lg:col-start-2 @lg:row-start-1">
              <div className="absolute inset-x-0 top-1/2 border-t border-border" />
              {ticks.map(tick => (
                <span key={tick} className="absolute top-0 h-full border-l border-dashed border-border"
                  style={{ left: `${extent(tick)}%` }} />
              ))}
              {point && (
                <div className={index === 0 ? "text-muted-foreground" : tone}>
                  {point.bounds && (
                    <div className="absolute top-1/2 h-4 -translate-y-1/2 border-x-2 border-current bg-current/10"
                      style={{ left: `${extent(point.bounds[0])}%`, right: `${100 - extent(point.bounds[1])}%` }}>
                      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-current" />
                    </div>
                  )}
                  <span className={cn("absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current",
                    index === 0 ? "bg-card" : "bg-current")} style={{ left: `${extent(point.value)}%` }} />
                </div>
              )}
            </div>
            <div className="text-end">
              <strong className="text-base">{point ? `${number.format(point.value)} ${unit}` : "—"}</strong>
              {point?.bounds && (
                <bdi className="block text-xs text-muted-foreground">
                  {number.format(point.bounds[0])}–{number.format(point.bounds[1])} {unit}
                </bdi>
              )}
            </div>
          </div>
        ))}
        {ticks.length > 1 && (
          <div aria-hidden dir="ltr" className="relative col-span-full mx-3 h-4 font-mono text-xs text-muted-foreground @lg:col-span-1 @lg:col-start-2">
            {ticks.map((tick, i) => !endpointsOnly || i === 0 || i === ticks.length - 1 ? (
              <span key={tick} className={cn("absolute whitespace-nowrap", !endpointsOnly && "-translate-x-1/2",
                endpointsOnly && i > 0 && "-translate-x-full")} style={{ left: `${extent(tick)}%` }}>
                {number.format(tick)}
              </span>
            ) : null)}
          </div>
        )}
      </div>
      <div className="grid gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
        {sharedEnvironment ? (
          <span className="flex items-center gap-2">
            <Cpu aria-hidden size={15} className="shrink-0" />
            {baseline.platform} · {baseline.toolchain}
          </span>
        ) : rows.map(([role, run]) => (
          <span key={role}>
            <strong className="text-foreground">{role}</strong> · {run.platform} · {run.toolchain}
          </span>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <strong className="text-foreground">{labels.reproduce}</strong>
          <a href={rangeHref} className="inline-flex min-w-0 items-center gap-2 text-info-emphasis underline underline-offset-2">
            <GitCompare aria-hidden size={14} className="shrink-0" />
            <bdi className="font-mono">{baseline.revision}…{candidate.revision}</bdi>
          </a>
        </div>
        <CopyCommand key={command} command={command} className="rounded-lg py-2.5 [&_code]:whitespace-pre-wrap [&_code]:wrap-anywhere" />
      </div>
    </figure>
  );
}
