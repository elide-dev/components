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
  trend?: Pick<SparklineProps, "values" | "label" | "reference"> | undefined;
  className?: string;
}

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

/** An observation at a specific point in time. No timers or inferred completion. */
export function MetricReadout({
  label, unit, sample, limit, state, now, staleAfter, labels, trend, className,
}: MetricReadoutProps) {
  const { locale } = useLocale();
  const number = preciseFormat(locale);
  const { reading, status } = observation(sample, now, staleAfter, state);
  const { icon: Icon, tone } = states[status];
  const historical = status === "stale" || status === "disconnected";
  const time = reading && timestampFormat(locale).format(reading.at);

  return (
    <div role="group" aria-label={label} data-state={status}
      className={cn(css.layout, className)}>
      <div className={css.layoutFlexFlexWrap}>
        <bdi className={css.bdi}>{label}</bdi>
        <span className={cn(css.label, tone)}>
          <Icon aria-hidden size={14} />
          {labels[status]}
        </span>
      </div>
      <div className={css.layoutFlexFlexWrap}>
        <div className={css.layoutMinW0TabularNums}>
          <div className={css.layoutFlexFlexWrap2}>
            <strong className={css.title}>{reading ? number.format(reading.value) : "—"}</strong>
            {limit !== undefined && Number.isFinite(limit) && <span>/ {number.format(limit)}</span>}
            <bdi className={css.textMutedForeground}>{unit}</bdi>
          </div>
        </div>
        {trend && <Sparkline {...trend} className={cn(css.sparkline, historical ? css.textMutedForeground : tone)} />}
      </div>
      {reading ? (
        <div className={css.layoutFlexFlexWrap3}>
          {historical && <span className={css.valueLabel}>{labels.lastKnown}</span>}
          <time className={css.tabularNums} dateTime={new Date(reading.at).toISOString()}>
            {time}
          </time>
        </div>
      ) : status === "disconnected" && <span className={css.textXs}>{labels.missing}</span>}
    </div>
  );
}
