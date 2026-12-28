import { SummaryNumber } from "./summary-number";
import { evidenceClasses as evidence } from "../lib/styles/evidence";
import { changeFormat, preciseFormat } from "../i18n/formatters";
import { benchmarkRegressionClasses as css } from "../lib/styles/benchmark-regression";
import { scaleLinear } from "d3-scale";
import { ArrowDown, ArrowUp, Cpu, GitCompare, TriangleAlert } from "../lib/icons";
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
  interval?: readonly [number, number] | undefined;
  samplesHref?: string | undefined;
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

function compareRuns(baseline: BenchmarkRun, candidate: BenchmarkRun, better: BenchmarkRegressionProps["better"],
  labels: BenchmarkRegressionProps["labels"], unavailable: string) {
  const a = measurement(baseline), b = measurement(candidate);
  const sharedEnvironment = baseline.platform === candidate.platform && baseline.toolchain === candidate.toolchain;
  const reasons = new Map<string, string>();
  if (!baseline.platform.trim() || baseline.platform !== candidate.platform) reasons.set("platform", labels.platform);
  if (!baseline.toolchain.trim() || baseline.toolchain !== candidate.toolchain) reasons.set("toolchain", labels.toolchain);
  if (!a || !b) reasons.set("missing", labels.missing);
  if (a?.value === 0) reasons.set("unavailable", unavailable);
  if (a && b) {
    if (!a.bounds || !b.bounds || baseline.count < 2 || candidate.count < 2) reasons.set("uncertain", labels.uncertain);
    else if (a.bounds[0] <= b.bounds[1] && b.bounds[0] <= a.bounds[1]) reasons.set("overlap", labels.overlap);
  }
  const delta = a && b && a.value > 0 ? (b.value - a.value) / a.value : 0;
  if (!Number.isFinite(delta)) reasons.set("unavailable", unavailable);
  const improved = better === "lower" ? delta < 0 : delta > 0;
  return { a, b, delta, improved, sharedEnvironment, reasons: Array.from(reasons) };
}

/** Compare observed ranges conservatively. Separation alone does not establish statistical significance. */
export function BenchmarkRegression({
  label, unit, better, baseline, candidate, rangeHref, command, labels, className,
}: BenchmarkRegressionProps) {
  const { locale } = useLocale();
  const m = useMessages().benchmarkComparison;
  const number = preciseFormat(locale);
  const { a, b, reasons, delta, improved, sharedEnvironment } =
    compareRuns(baseline, candidate, better, labels, m.unavailable);
  const tone = reasons.length ? css.textForeground : improved ? css.textSuccessEmphasis : css.textDangerEmphasis;
  const Arrow = delta > 0 ? ArrowUp : ArrowDown;
  const points = [a, b].flatMap(point => point ? point.bounds ?? [point.value] : []);
  const domain = points.length ? [Math.min(...points), Math.max(...points)] : [0, 1];
  const extent = scaleLinear(domain, [0, 100]).nice(4);
  const ticks = points.length ? extent.ticks(4) : [];
  // Keep exact labels beside each run even when a dense axis needs fewer ticks.
  const endpointsOnly = ticks.some(tick => number.format(tick).length > 4);
  const rows = [[m.baseline, baseline, a], [m.candidate, candidate, b]] as const;
  return (
    <figure className={cn(css.figure, className)}>
      <figcaption className={css.figcaption}>
        <div>
          <strong className={css.title}>{label}</strong>
          <p className={css.description}>{labels[better]} · {labels.interval}</p>
        </div>
        <div role="status" className={css.layout}>
          {reasons.length ? (
            <div className={css.layoutFlexItemsStart}>
              <TriangleAlert size={16} aria-hidden className={css.triangleAlert} />
              <ul>{reasons.map(([key, reason]) => <li key={key}>{reason}</li>)}</ul>
            </div>
          ) : (
            <span className={cn(css.label, tone)}>
              <Arrow size={18} aria-hidden />
              {formatMessage(improved ? m.improved : m.regressed, {
                percent: changeFormat(locale).format(Math.abs(delta)),
              })}
            </span>
          )}
        </div>
      </figcaption>
      <div className={css.plotGrid}>
        {rows.map(([role, run, point], index) => (
          <div key={role} className={css.layoutColSpanFullGrid}>
            <div>
              <span className={css.fontMedium}>{role}</span>
              <bdi className={css.bdi}>{run.revision}</bdi>
              {run.samplesHref ? (
                <a href={run.samplesHref} className={css.link}>
                  <span className={css.srOnly}>{role} </span><SummaryNumber value={run.count} embedded /> {labels.samples}
                </a>
              ) : <span className={css.labelBlockPy1}><SummaryNumber value={run.count} /> {labels.samples}</span>}
            </div>
            <div aria-hidden dir="ltr" className={css.layoutRelativeColSpanFull}>
              <div className={css.layoutAbsoluteInsetX0} />
              {ticks.map(tick => (
                <span key={tick} className={css.labelAbsoluteTop0}
                  style={{ left: `${extent(tick)}%` }} />
              ))}
              {point && (
                <div className={index === 0 ? css.textMutedForeground : tone}>
                  {point.bounds && (
                    <div className={css.layoutAbsoluteTop12}
                      style={{ left: `${extent(point.bounds[0])}%`, right: `${100 - extent(point.bounds[1])}%` }}>
                      <div className={css.layoutAbsoluteInsetX02} />
                    </div>
                  )}
                  <span className={cn(css.labelAbsoluteTop12,
                    index === 0 ? css.bgCard : css.bgCurrent)} style={{ left: `${extent(point.value)}%` }} />
                </div>
              )}
            </div>
            <div className={css.textEnd}>
              <strong className={css.textBase}>{point ? <>{number.format(point.value)}<span className={evidence.unit}> {unit}</span></> : "—"}</strong>
              {point?.bounds && (
                <bdi className={css.bdiBlockTextXs}>
                  {number.format(point.bounds[0])}–{number.format(point.bounds[1])}<span className={evidence.unit}> {unit}</span>
                </bdi>
              )}
            </div>
          </div>
        ))}
        {ticks.length > 1 && (
          <div aria-hidden dir="ltr" className={css.layoutRelativeColSpanFull2}>
            {ticks.map((tick, i) => !endpointsOnly || i === 0 || i === ticks.length - 1 ? (
              <span key={tick} className={cn(css.tickLabel, !endpointsOnly && css.labelTranslateX12,
                endpointsOnly && i > 0 && css.labelTranslateXFull)} style={{ left: `${extent(tick)}%` }}>
                {number.format(tick)}
              </span>
            ) : null)}
          </div>
        )}
      </div>
      <div className={css.layoutGridGap3}>
        {sharedEnvironment ? (
          <span className={css.labelFlexItemsCenter}>
            <Cpu aria-hidden size={15} className={css.shrink0} />
            {baseline.platform} · {baseline.toolchain}
          </span>
        ) : rows.map(([role, run]) => (
          <span key={role}>
            <strong className={css.textForeground}>{role}</strong> · {run.platform} · {run.toolchain}
          </span>
        ))}
        <div className={css.layoutFlexFlexWrap}>
          <strong className={css.textForeground}>{labels.reproduce}</strong>
          <a href={rangeHref} className={css.linkInlineFlexMinW0}>
            <GitCompare aria-hidden size={14} className={css.shrink0} />
            <bdi className={css.fontMono}>{baseline.revision}…{candidate.revision}</bdi>
          </a>
        </div>
        <CopyCommand key={command} command={command} className={css.copyCommand} />
      </div>
    </figure>
  );
}
