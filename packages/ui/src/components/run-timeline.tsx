import { useRef, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { formatChartValue } from "../lib/chart";
import { control, linkStyle, panel } from "../lib/explorer";
import { statusText, type RunAttempt, type RunLabels, type RunPhase, type RunStep } from "../lib/run";
import { cn } from "../lib/utils";
import { MetricReadout, type MetricReadoutProps } from "./metric-readout";

export interface RunTimelineProps {
  /** Recorded wall time. Only work intervals contribute to worker time. */
  durationMs: number;
  steps: readonly RunStep[];
  labels: Record<RunPhase | "elapsed" | "workers" | "cursor" | "inspect" | "back" | "empty", string> & { status: RunLabels };
  /** Optional measurement taken at the end of this recording. */
  metric?: MetricReadoutProps;
  className?: string;
}

const phases = ["queue", "work", "approval"] as const;
const fill = { queue: "bg-muted-foreground", work: "bg-primary", approval: "bg-warning-emphasis" };

function Evidence({ attempt, labels }: { attempt: RunAttempt; labels: RunTimelineProps["labels"] }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <div className={cn(panel, "gap-2 text-xs")}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <strong>{attempt.label} · {labels.status[attempt.status]}</strong>
        {attempt.log && <button type="button" ref={toggle} className={control} aria-expanded={open}
          onClick={() => { setOpen(!open); toggle.current?.focus(); }}>{open ? labels.back : labels.inspect}</button>}
      </div>
      {attempt.detail && <p>{attempt.detail}</p>}
      {open && <pre dir="ltr" className="rounded-md bg-muted p-3 whitespace-pre-wrap">{attempt.log}</pre>}
      {attempt.link && <a className={cn(linkStyle, "py-1")} href={attempt.link.href}>{attempt.link.label}</a>}
    </div>
  );
}

/** A paused, inspectable run. The time cursor can move independently of the pinned attempt. */
export function RunTimeline({ durationMs, steps, labels, metric, className }: RunTimelineProps) {
  const { locale } = useLocale();
  const [selection, setSelection] = useState<string>();
  const [cursor, setCursor] = useState<number>();
  const attempts = steps.flatMap(step => step.attempts);
  const selected = selection === undefined ? attempts.find(item => item.status === "failed") ?? attempts[0] :
    attempts.find(item => item.id === selection);
  const at = Math.min(durationMs, cursor ?? selected?.intervals[0]?.startMs ?? 0);
  const intervals = attempts.flatMap(attempt => attempt.intervals);
  const work = intervals.reduce((sum, span) => span.phase === "work" ? sum + span.endMs - span.startMs : sum, 0);
  const time = (ms: number) => formatChartValue(ms, "ms", locale);
  const position = (ms: number) => ms / (durationMs || 1) * 100 + "%";
  const names = new Map(steps.map(step => [step.id, step.label]));

  function row(attempt: RunAttempt) {
    return (
      <button key={attempt.id} type="button" aria-pressed={selected === attempt}
        className="grid w-full min-w-0 cursor-pointer grid-cols-1 gap-1.5 rounded-md px-2 py-2 text-start hover:bg-muted aria-pressed:bg-info-soft"
        onClick={() => { setSelection(attempt.id); setCursor(attempt.intervals[0]?.startMs); }}>
        <span className="flex flex-wrap justify-between gap-1">
          <span>{attempt.label}</span>
          <strong className={statusText[attempt.status]}>{labels.status[attempt.status]}</strong>
        </span>
        <span aria-hidden className="relative block h-3 rounded-sm bg-muted">
          {attempt.intervals.map(({ phase, startMs, endMs }) => <span key={phase + startMs}
            className={cn("absolute h-full rounded-sm border border-card", fill[phase])}
            style={{ insetInlineStart: position(startMs), width: position(endMs - startMs) }} />)}
          <span className="absolute -top-0.5 h-4 border-s-2 border-foreground" style={{ insetInlineStart: position(at) }} />
        </span>
        <span className="flex flex-wrap gap-x-3 text-muted-foreground">
          {attempt.intervals.map(({ phase, startMs, endMs }) => <span key={phase + startMs}>
            {labels[phase]} {time(startMs)} – {time(endMs)}
          </span>)}
        </span>
      </button>
    );
  }

  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere tabular-nums", className)}>
      {metric && <MetricReadout {...metric} />}
      <div className="flex flex-wrap justify-between gap-2 border-y border-border py-3">
        <strong>{labels.elapsed} · {time(durationMs)}</strong>
        <strong>{labels.workers} · {time(work)}</strong>
      </div>
      <label className="flex flex-wrap items-center gap-2">
        <span>{labels.cursor} · {time(at)}</span>
        <input type="range" className="min-h-6 min-w-20 flex-1 accent-primary" min={0} max={durationMs} step="any"
          aria-label={labels.cursor} aria-valuetext={time(at)} value={at} onChange={event => setCursor(event.target.valueAsNumber)} />
      </label>
      <div className="flex flex-wrap gap-3">
        {phases.map(phase => <span key={phase} className="flex items-center gap-1">
          <span aria-hidden className={cn("size-2 rounded-sm", fill[phase])} />{labels[phase]}
        </span>)}
      </div>
      {!steps.length && <p>{labels.empty}</p>}
      <ol className="divide-y divide-border">
        {steps.map(step => <li key={step.id} className="py-2">
          <div className="flex flex-wrap justify-between gap-1 px-2 font-semibold">
            <bdi>{step.label}</bdi>
            <span className={statusText[step.status]}>{labels.status[step.status]}</span>
          </div>
          {step.blockedBy && <p className="px-2 pt-1">{labels.status.blockedBy} · {names.get(step.blockedBy) ?? step.blockedBy}</p>}
          {step.attempts.map(row)}
        </li>)}
      </ol>
      {selected && <Evidence key={selected.id} attempt={selected} labels={labels} />}
    </div>
  );
}
