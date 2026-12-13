import { Activity, Clock3, CircleDashed, Pause, Unplug, TimerOff } from "lucide-react";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";
import { Sparkline, type SparklineProps } from "./sparkline";

export type MetricState = "active" | "idle" | "delayed" | "disconnected" | "stale" | "missing";

export interface MetricReadoutProps {
  label: string;
  unit: string;
  /** Latest actual reading and Unix time in milliseconds. Use null if none is available. */
  sample: { value: number; at: number } | null;
  limit?: number;
  /** The host supplies the clock and freshness interval in milliseconds, including during replay. */
  now: number;
  staleAfter: number;
  state: Exclude<MetricState, "stale" | "missing">;
  /** Localized status names, e.g. running for a shard or consuming for a quota. */
  labels: Record<MetricState | "lastKnown", string>;
  trend?: Pick<SparklineProps, "values" | "label" | "reference">;
  className?: string;
}

const states = {
  idle: { icon: Pause, tone: "text-muted-foreground" },
  active: { icon: Activity, tone: "text-info-emphasis" },
  delayed: { icon: Clock3, tone: "text-warning-emphasis" },
  stale: { icon: TimerOff, tone: "text-warning-emphasis" },
  disconnected: { icon: Unplug, tone: "text-danger-emphasis" },
  missing: { icon: CircleDashed, tone: "text-muted-foreground" },
};

/** An observation at a specific point in time. No timers or inferred completion. */
export function MetricReadout({
  label, unit, sample, limit, state, now, staleAfter, labels, trend, className,
}: MetricReadoutProps) {
  const { locale } = useLocale();
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 21 });
  const reading = sample && Number.isFinite(sample.value) && Number.isFinite(now) &&
    sample.at <= now && Number.isFinite(new Date(sample.at).getTime()) ? sample : null;
  const status = state === "disconnected" ? state : !reading ? "missing"
    : now - reading.at >= staleAfter ? "stale" : state;
  const { icon: Icon, tone } = states[status];
  const historical = status === "stale" || status === "disconnected";
  const time = reading && new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    second: "2-digit", timeZone: "UTC", timeZoneName: "short",
  }).format(reading.at);

  return (
    <div role="group" aria-label={label} data-state={status}
      className={cn("grid min-w-0 grid-cols-1 gap-3 font-sans text-sm font-normal text-foreground", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <bdi className="font-medium wrap-anywhere">{label}</bdi>
        <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium wrap-anywhere", tone)}>
          <Icon aria-hidden size={14} />
          {labels[status]}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 tabular-nums">
          <div className="flex flex-wrap items-baseline gap-x-1.5 wrap-anywhere">
            <strong className="font-display text-3xl tracking-tight">{reading ? number.format(reading.value) : "—"}</strong>
            {limit !== undefined && Number.isFinite(limit) && <span>/ {number.format(limit)}</span>}
            <bdi className="text-muted-foreground">{unit}</bdi>
          </div>
        </div>
        {trend && <Sparkline {...trend} className={cn("h-auto w-24 max-w-full", historical ? "text-muted-foreground" : tone)} />}
      </div>
      {reading ? (
        <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
          {historical && <span className="font-medium text-foreground">{labels.lastKnown}</span>}
          <time className="tabular-nums" dateTime={new Date(reading.at).toISOString()}>
            {time}
          </time>
        </div>
      ) : status === "disconnected" && <span className="text-xs">{labels.missing}</span>}
    </div>
  );
}
