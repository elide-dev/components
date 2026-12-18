import { runTimelineClasses as css } from "../lib/styles/run-timeline";
import { useEffect, useRef, useState } from "react";
import { useDurationFormat } from "../lib/duration";
import { control, linkStyle, panel } from "../lib/explorer-styles";
import { statusText, type RunAttempt, type RunLabels, type RunPhase, type RunStep } from "../lib/run";
import { cn } from "../lib/utils";
import { LanguageMark } from "./language-mark";
import { Measure } from "./measure";
import { MetricReadout, type MetricReadoutProps } from "./metric-readout";

export interface RunTimelineProps {
  /** Recorded wall time. Only work intervals contribute to worker time. */
  durationMs: number;
  steps: readonly RunStep[];
  labels: Record<RunPhase | "elapsed" | "workers" | "cursor" | "inspect" | "back" | "empty", string> & { status: RunLabels };
  /** Optional measurement taken at the end of this recording. */
  metric?: MetricReadoutProps | undefined;
  /** The step or attempt the host addresses: it opens, scrolls into view and takes focus. */
  selectedId?: string | null | undefined;
  /** The reader picked an attempt; its step's id comes with it. */
  onSelect?: ((attemptId: string, stepId: string) => void) | undefined;
  /**
   * "compact" leaves at rest what the bars do not already say: no totals above them, no line naming what a step
   * that ran came after, no attempt opened unless one failed or is picked, and an opened attempt's name only where
   * its step has several. A host shows the rest on a card per task. Defaults to "full".
   */
  density?: "full" | "compact" | undefined;
  className?: string;
}

const phases = ["queue", "work", "approval"] as const;
const fill = { queue: css.bgMutedForeground, work: css.bgPrimary, approval: css.bgWarningEmphasis };

function Evidence({ attempt, labels, language, named = true }: {
  attempt: RunAttempt; labels: RunTimelineProps["labels"]; language?: string | undefined; named?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <div className={cn(panel, css.evidenceLayout)}>
      {(named || attempt.log) && (
        <div className={css.evidenceLayoutFlexFlexWrap}>
          {/* Under a step's only row the name and state are already said. */}
          {named ? <strong>{language && <LanguageMark language={language} className={css.language} />}{attempt.label} · {labels.status[attempt.status]}</strong> : <span />}
          {attempt.log && <button type="button" ref={toggle} className={control} aria-expanded={open}
            onClick={() => { setOpen(!open); toggle.current?.focus(); }}>{open ? labels.back : labels.inspect}</button>}
        </div>
      )}
      {attempt.detail && <p>{attempt.detail}</p>}
      {open && <pre dir="ltr" className={css.pre}>{attempt.log}</pre>}
      {attempt.link && <a className={cn(linkStyle, css.py1)} href={attempt.link.href}>{attempt.link.label}</a>}
    </div>
  );
}

/** A step's language mark where the language changes from the step above, and only when the steps mix languages. */
function languageRuns(steps: readonly RunStep[]): Map<string, string> {
  const marks = new Map<string, string>();
  if (new Set(steps.flatMap(step => step.language ? [step.language] : [])).size < 2) return marks;
  let previous: string | undefined;
  for (const step of steps) {
    if (step.language && step.language !== previous) marks.set(step.id, step.language);
    previous = step.language;
  }
  return marks;
}

/** A paused, inspectable run. The time cursor can move independently of the pinned attempt. */
export function RunTimeline({ durationMs, steps, labels, metric, selectedId, onSelect, density, className }: RunTimelineProps) {
  const compact = density === "compact";
  const [selection, setSelection] = useState<string>();
  const [cursor, setCursor] = useState<number>();
  const attempts = steps.flatMap(step => step.attempts);
  const pressed = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLOListElement>(null);
  // An addressed step opens its newest attempt.
  useEffect(() => {
    if (!selectedId) return;
    const step = steps.find(item => item.id === selectedId);
    const attempt = step ? step.attempts.at(-1) : steps.flatMap(item => item.attempts).find(item => item.id === selectedId);
    if (attempt) {
      setSelection(attempt.id);
      setCursor(attempt.intervals[0]?.startMs);
    }
    // A step that never ran has no attempt to press, so the step itself takes focus.
    requestAnimationFrame(() => {
      const target = attempt ? pressed.current : list.current?.querySelector<HTMLElement>(`[data-task="${CSS.escape(selectedId)}"]`);
      target?.scrollIntoView?.({ block: "center" });
      target?.focus({ preventScroll: true });
    });
  }, [selectedId, steps]);
  const selected = selection === undefined ? attempts.find(item => item.status === "failed") ?? (compact ? undefined : attempts[0]) :
    attempts.find(item => item.id === selection);
  const at = Math.min(durationMs, cursor ?? selected?.intervals[0]?.startMs ?? 0);
  const intervals = attempts.flatMap(attempt => attempt.intervals);
  const work = intervals.reduce((sum, span) => span.phase === "work" ? sum + span.endMs - span.startMs : sum, 0);
  const duration = useDurationFormat();
  const time = (ms: number) => duration.exact(ms);
  const position = (ms: number) => ms / (durationMs || 1) * 100 + "%";
  const names = new Map(steps.map(step => [step.id, step.label]));

  function blocker(step: RunStep) {
    // Compact: what a step that ran came after is on its card; for one that did not run it is the reason.
    if (compact && step.status === "passed") return null;
    return step.blockedBy && <span className={css.description}>{labels.status.blockedBy} · {names.get(step.blockedBy) ?? step.blockedBy}</span>;
  }

  // The phases a bar draws, as text, for assistive technology; a page's hover card layer draws the task.
  const phasesText = (attempt: RunAttempt) =>
    attempt.intervals.map(({ phase, startMs, endMs }) => `${labels[phase]} ${time(startMs)} – ${time(endMs)}`).join(" · ");

  function row(attempt: RunAttempt, step: RunStep | undefined, mark: string | undefined) {
    const done = attempt.status === "passed";
    const task = (step ?? steps.find(item => item.attempts.includes(attempt)))?.id ?? attempt.id;
    return (
      <button key={attempt.id} type="button" ref={selected === attempt ? pressed : undefined} aria-pressed={selected === attempt}
        data-eld-card={`task:${task}`} className={css.rowAction}
        onClick={() => {
          setSelection(attempt.id); setCursor(attempt.intervals[0]?.startMs);
          const owner = step ?? steps.find(item => item.attempts.includes(attempt));
          if (owner) onSelect?.(attempt.id, owner.id);
        }}>
        <span className={css.rowLabel}>
          <span>{mark && <LanguageMark language={mark} className={css.language} />}{attempt.label}</span>
          {/* Done is the expected state: it is said, not shown. */}
          <span className={done ? css.srOnly : cn(css.state, statusText[attempt.status])}>{labels.status[attempt.status]}</span>
        </span>
        {step && blocker(step)}
        <span aria-hidden className={css.rowLabelRelativeBlock}>
          {attempt.intervals.map(({ phase, startMs, endMs }) => <span key={phase + startMs}
            className={cn(css.rowLabelAbsoluteHFull, fill[phase])}
            style={{ insetInlineStart: position(startMs), width: position(endMs - startMs) }} />)}
          <span className={css.rowLabelAbsoluteTop05} style={{ insetInlineStart: position(at) }} />
        </span>
        <span className={css.srOnly}>{phasesText(attempt)}</span>
      </button>
    );
  }

  const marks = languageRuns(steps);
  return (
    <div className={cn(css.layout, className)}>
      {metric && <MetricReadout {...metric} />}
      {!compact && (
        <div className={css.layoutFlexFlexWrap}>
          <span><span className={css.totalLabel}>{labels.elapsed}</span> <Measure text={time(durationMs)} /></span>
          <span><span className={css.totalLabel}>{labels.workers}</span> <Measure text={time(work)} /></span>
        </div>
      )}
      <label className={css.label}>
        <span><span className={css.totalLabel}>{labels.cursor}</span> <Measure text={time(at)} /></span>
        <input type="range" className={css.input} min={0} max={durationMs} step="any"
          aria-label={labels.cursor} aria-valuetext={time(at)} value={at} onChange={event => setCursor(event.target.valueAsNumber)} />
      </label>
      <div className={css.layoutFlexFlexWrap2}>
        {/* Only the phases this run has: a legend entry with no bar explains nothing. */}
        {phases.filter(phase => intervals.some(span => span.phase === phase)).map(phase => <span key={phase} className={css.labelFlexItemsCenter}>
          <span aria-hidden className={cn(css.labelSize2RoundedSm, fill[phase])} />{labels[phase]}
        </span>)}
      </div>
      {!steps.length && <p>{labels.empty}</p>}
      <ol ref={list} className={css.list}>
        {steps.map(step => {
          // A step that ran once is its attempt: one row says both.
          const single = step.attempts.length === 1 && step.attempts[0]!.status === step.status;
          const open = selected && step.attempts.includes(selected) ? selected : undefined;
          return <li key={step.id} data-task={step.id} tabIndex={step.attempts.length ? undefined : -1} className={css.py2}>
            {!single && <div className={css.layoutFlexFlexWrap3}>
              <bdi>{marks.get(step.id) && <LanguageMark language={marks.get(step.id)!} className={css.language} />}{step.label}</bdi>
              <span className={step.status === "passed" ? css.srOnly : statusText[step.status]}>{labels.status[step.status]}</span>
            </div>}
            {!single && blocker(step)}
            {step.attempts.map(attempt => row(attempt, single ? step : undefined, single ? marks.get(step.id) : undefined))}
            {/* The selected attempt's evidence opens under its own row. */}
            {open && (!compact || !single || open.log || open.detail || open.link) && <Evidence key={open.id} attempt={open} labels={labels} language={step.language} named={!compact || !single} />}
          </li>;
        })}
      </ol>
    </div>
  );
}
