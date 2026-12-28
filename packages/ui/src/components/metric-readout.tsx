import { SummaryNumber } from "./summary-number";
import { summarizePair } from "../lib/summary-number";
import type { ReactNode } from "react";
import { preciseFormat, timestampFormat } from "../i18n/formatters";
import { metricReadoutClasses as css } from "../lib/styles/metric-readout";
import { Activity, Clock3, CircleDashed, Pause, Unplug, TimerOff } from "../lib/icons";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";
import { Sparkline, type SparklineProps } from "./sparkline";

export type MetricState = "active" | "idle" | "delayed" | "disconnected" | "stale" | "missing";

export interface MetricReadoutProps {
  label: string;
  unit: string;
  /** Latest actual reading and Unix time in milliseconds. Use null if none is available. */
  sample: { value: number; at: number } | null;
  limit?: number | undefined;
  /** The host supplies the clock and freshness interval in milliseconds, including during replay. */
  now: number;
  staleAfter: number;
  state: Exclude<MetricState, "stale" | "missing">;
  /** Localized status names, e.g. running for a shard or consuming for a quota. */
  labels: Record<MetricState | "lastKnown", string>;
  /** The sparkline takes the state's color. Set tone when the trend has a judgment of its own. */
  trend?: (Pick<SparklineProps, "values" | "label" | "reference"> & { tone?: "improved" | "regressed" | "neutral" }) | undefined;
  /** Formats the reading's time. The default prints the time to the second, in UTC. */
  formatTime?: ((at: number) => string) | undefined;
  /** "exceptions" shows the status name only when it is not `active`, so one stale reading stands out on a page. */
  status?: "always" | "exceptions" | undefined;
  /** The change since an earlier reading, usually a ChangeIndicator. */
  change?: ReactNode;
  className?: string;
}

const trendTones = { improved: css.textInfoEmphasis, regressed: css.textWarningEmphasis, neutral: css.textMutedForeground };

const states = {
  idle: { icon: Pause, tone: css.textMutedForeground },
  active: { icon: Activity, tone: css.textInfoEmphasis },
  delayed: { icon: Clock3, tone: css.textWarningEmphasis },
  stale: { icon: TimerOff, tone: css.textWarningEmphasis },
  disconnected: { icon: Unplug, tone: css.textDangerEmphasis },
  missing: { icon: CircleDashed, tone: css.textMutedForeground },
};

function observation(sample: MetricReadoutProps["sample"], now: number, staleAfter: number, state: MetricReadoutProps["state"]) {
  const reading = sample && Number.isFinite(sample.value) && Number.isFinite(now) &&
    sample.at <= now && Number.isFinite(new Date(sample.at).getTime()) ? sample : null;
  const status: MetricState = state === "disconnected" ? state : !reading ? "missing"
    : now - reading.at >= staleAfter ? "stale" : state;
  return { reading, status };
}

function Trend({ trend, tone, historical }: { trend: NonNullable<MetricReadoutProps["trend"]>; tone: string; historical: boolean }) {
  const { tone: judged, ...line } = trend;
  return <Sparkline {...line} className={cn(css.sparkline, judged && !historical ? trendTones[judged] : tone)} />;
}

function Captured({ at, lastKnown, formatTime }: { at: number; lastKnown: string | undefined; formatTime: MetricReadoutProps["formatTime"] }) {
  const { locale } = useLocale();
  return (
    <div className={css.layoutFlexFlexWrap3}>
      {lastKnown !== undefined && <span className={css.valueLabel}>{lastKnown}</span>}
      <time className={css.tabularNums} dateTime={new Date(at).toISOString()}>
        {formatTime ? formatTime(at) : timestampFormat(locale).format(at)}
      </time>
    </div>
  );
}

function Measurement({ value, limit, unit }: Pick<MetricReadoutProps, "unit" | "limit"> & { value: number | null }) {
  const { locale } = useLocale();
  const exact = value !== null && limit !== undefined && !summarizePair(value, limit, locale);
  return (
    <div className={css.layoutFlexFlexWrap2}>
      <strong className={css.title}><SummaryNumber value={value} exact={exact} /></strong>
      {limit !== undefined && Number.isFinite(limit) && <span>/ {exact || Math.abs(limit) < 1000
        ? preciseFormat(locale).format(limit) : <SummaryNumber value={limit} />}</span>}
      <bdi className={css.textMutedForeground}>{unit}</bdi>
    </div>
  );
}

/** An observation at a specific point in time. No timers or inferred completion. */
export function MetricReadout({
  label, unit, sample, limit, state, now, staleAfter, labels, trend, formatTime, status: shown = "always", change, className,
}: MetricReadoutProps) {
  const { reading, status } = observation(sample, now, staleAfter, state);
  const { icon: Icon, tone } = states[status];
  const historical = status === "stale" || status === "disconnected";
  const quiet = shown === "exceptions" && status === "active";

  return (
    <div role="group" aria-label={label} data-state={status}
      className={cn(css.layout, className)}>
      <div className={css.layoutFlexFlexWrap}>
        <bdi className={css.bdi}>{label}</bdi>
        <span className={quiet ? css.srOnly : cn(css.label, tone)}>
          <Icon aria-hidden size={14} />
          {labels[status]}
        </span>
      </div>
      <div className={css.layoutFlexFlexWrap}>
        <div className={css.layoutMinW0TabularNums}>
          <Measurement value={reading?.value ?? null} limit={limit} unit={unit} />
        </div>
        {trend && <Trend trend={trend} tone={historical ? css.textMutedForeground : tone} historical={historical} />}
      </div>
      {reading ? <Captured at={reading.at} lastKnown={historical ? labels.lastKnown : undefined} formatTime={formatTime} />
        : status === "disconnected" && <span className={css.textXs}>{labels.missing}</span>}
      {reading && change}
    </div>
  );
}
