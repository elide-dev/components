import { runTimelineClasses as css } from "../lib/styles/run-timeline";
import { useRef, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { formatChartValue } from "../lib/chart";
import { control, linkStyle, panel } from "../lib/explorer-styles";
import { statusText, type RunAttempt, type RunLabels, type RunPhase, type RunStep } from "../lib/run";
import { cn } from "../lib/utils";
import { MetricReadout, type MetricReadoutProps } from "./metric-readout";

export interface RunTimelineProps {
  /** Recorded wall time. Only work intervals contribute to worker time. */
  durationMs: number;
  steps: readonly RunStep[];
  labels: Record<RunPhase | "elapsed" | "workers" | "cursor" | "inspect" | "back" | "empty", string> & { status: RunLabels };
  /** Optional measurement taken at the end of this recording. */
  metric?: MetricReadoutProps | undefined;
  className?: string;
}

const phases = ["queue", "work", "approval"] as const;
const fill = { queue: css.bgMutedForeground, work: css.bgPrimary, approval: css.bgWarningEmphasis };

function Evidence({ attempt, labels }: { attempt: RunAttempt; labels: RunTimelineProps["labels"] }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <div className={cn(panel, css.evidenceLayout)}>
      <div className={css.evidenceLayoutFlexFlexWrap}>
        <strong>{attempt.label} · {labels.status[attempt.status]}</strong>
        {attempt.log && <button type="button" ref={toggle} className={control} aria-expanded={open}
          onClick={() => { setOpen(!open); toggle.current?.focus(); }}>{open ? labels.back : labels.inspect}</button>}
      </div>
      {attempt.detail && <p>{attempt.detail}</p>}
      {open && <pre dir="ltr" className={css.pre}>{attempt.log}</pre>}
      {attempt.link && <a className={cn(linkStyle, css.py1)} href={attempt.link.href}>{attempt.link.label}</a>}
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

  function blocker(step: RunStep) {
    return step.blockedBy && <p className={css.description}>{labels.status.blockedBy} · {names.get(step.blockedBy) ?? step.blockedBy}</p>;
  }

  function row(attempt: RunAttempt) {
    return (
      <button key={attempt.id} type="button" aria-pressed={selected === attempt}
        className={css.rowAction}
        onClick={() => { setSelection(attempt.id); setCursor(attempt.intervals[0]?.startMs); }}>
        <span className={css.rowLabel}>
          <span>{attempt.label}</span>
          <strong className={statusText[attempt.status]}>{labels.status[attempt.status]}</strong>
        </span>
        <span aria-hidden className={css.rowLabelRelativeBlock}>
          {attempt.intervals.map(({ phase, startMs, endMs }) => <span key={phase + startMs}
            className={cn(css.rowLabelAbsoluteHFull, fill[phase])}
            style={{ insetInlineStart: position(startMs), width: position(endMs - startMs) }} />)}
          <span className={css.rowLabelAbsoluteTop05} style={{ insetInlineStart: position(at) }} />
        </span>
        <span className={css.rowLabelFlexFlexWrap}>
          {attempt.intervals.map(({ phase, startMs, endMs }) => <span key={phase + startMs}>
            {labels[phase]} {time(startMs)} – {time(endMs)}
          </span>)}
        </span>
      </button>
    );
  }

  return (
    <div className={cn(css.layout, className)}>
      {metric && <MetricReadout {...metric} />}
      <div className={css.layoutFlexFlexWrap}>
        <strong>{labels.elapsed} · {time(durationMs)}</strong>
        <strong>{labels.workers} · {time(work)}</strong>
      </div>
      <label className={css.label}>
        <span>{labels.cursor} · {time(at)}</span>
        <input type="range" className={css.input} min={0} max={durationMs} step="any"
          aria-label={labels.cursor} aria-valuetext={time(at)} value={at} onChange={event => setCursor(event.target.valueAsNumber)} />
      </label>
      <div className={css.layoutFlexFlexWrap2}>
        {phases.map(phase => <span key={phase} className={css.labelFlexItemsCenter}>
          <span aria-hidden className={cn(css.labelSize2RoundedSm, fill[phase])} />{labels[phase]}
        </span>)}
      </div>
      {!steps.length && <p>{labels.empty}</p>}
      <ol className={css.list}>
        {steps.map(step => {
          // A step that ran once is its attempt: one row says both.
          const single = step.attempts.length === 1 && step.attempts[0]!.status === step.status;
          return <li key={step.id} className={css.py2}>
            {!single && <div className={css.layoutFlexFlexWrap3}>
              <bdi>{step.label}</bdi>
              <span className={statusText[step.status]}>{labels.status[step.status]}</span>
            </div>}
            {!single && blocker(step)}
            {step.attempts.map(row)}
            {single && blocker(step)}
          </li>;
        })}
      </ol>
      {selected && <Evidence key={selected.id} attempt={selected} labels={labels} />}
    </div>
  );
}
