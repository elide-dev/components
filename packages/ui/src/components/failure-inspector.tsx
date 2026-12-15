import { failureInspectorClasses as css } from "../lib/styles/failure-inspector";
import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { SourceInspector, type SourceInspection } from "./source-inspector";
import { OutcomeBadge, type TestOutcome, type TestResult } from "./test-grid";

export interface TestAttempt {
  /** Unique attempt within the run and case, in chronological order. */
  id: string;
  label: string;
  outcome: TestOutcome;
  log?: string | undefined;
  logLink?: { href: string; label: string };
  expected?: string | undefined;
  actual?: string | undefined;
}

export interface TestObservation {
  /** Immutable run key including build and suite revision. */
  runId: string;
  runLabel: string;
  /** Original attempt duration, when reported. */
  durationMs?: number;
  /** Exact original observation. The ID must distinguish case modes. */
  result: TestResult;
  original: Omit<TestAttempt, "outcome">;
  /** Same case, mode and source snapshot. A retry never replaces the original. */
  retries?: readonly TestAttempt[];
  /** Link to the exact upstream path and revision. */
  sourceHref?: string;
  source?: Omit<SourceInspection, "origin"> | undefined;
}

export interface FailureInspectorProps {
  /** Pass null to display the originating grid or comparison. */
  observation: TestObservation | null;
  onBack: () => void;
  labels: { back: string; expected: string; actual: string; attempts: string };
  children?: ReactNode;
}

function Evidence({ observation, labels }: {
  observation: TestObservation;
  labels: FailureInspectorProps["labels"];
}) {
  const { runLabel, result, original, retries = [] } = observation;
  const [attemptId, setAttemptId] = useState(original.id);
  const first = { ...original, outcome: result.outcome };
  const attempts = [first, ...retries];
  const attempt = attempts.find(item => item.id === attemptId) ?? first;
  return (
    <div className={css.evidenceLayout}>
      <div className={css.evidenceLayoutFlexFlexWrap}>
        <OutcomeBadge outcome={result.outcome} />
        <bdi className={css.bdi}>{result.label}{result.detail && ` · ${result.detail}`}</bdi>
        <bdi className={css.bdiFontMonoTextXs}>{runLabel}</bdi>
        {observation.durationMs != null && <span>{observation.durationMs + " ms"}</span>}
      </div>
      {observation.sourceHref && (
        <a href={observation.sourceHref} className={css.evidenceLink}>
          <bdi>{observation.source?.path ?? result.label}</bdi>
        </a>
      )}
      {attempts.length > 1 && (
        <div role="group" aria-label={labels.attempts} className={css.evidenceLayoutFlexFlexWrap2}>
          {attempts.map(item => (
            <button type="button" key={item.id} aria-pressed={attempt.id === item.id}
              className={css.evidenceAction}
              onClick={() => setAttemptId(item.id)}>
              {item.label} <OutcomeBadge outcome={item.outcome} />
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" className={css.evidenceLayoutGridMinW0}>
        {(attempt.expected !== undefined || attempt.actual !== undefined) && (
          <dl className={css.dl}>
            {(["expected", "actual"] as const).map(key => (
              <div key={key} className={css.evidenceLayoutMinW0BorderS2}>
                <dt className={css.textXs}>{labels[key]}</dt>
                <dd className={cn(css.dd,
                  key === "actual" && attempt.outcome === "failed" ? css.textDangerEmphasis : css.normalValue)}>
                  {attempt[key] ?? "—"}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {attempt.log && <pre dir="ltr" className={css.pre} tabIndex={0}>{attempt.log}</pre>}
        {attempt.logLink && <a className={css.sourceLink} href={attempt.logLink.href}>{attempt.logLink.label}</a>}
      </div>
    </div>
  );
}

/** Keep the report mounted so the exact filtered row and focus survive a source visit. */
export function FailureInspector({ observation, onBack, labels, children }: FailureInspectorProps) {
  const [mark, setMark] = useState<{ key: string; id: string }>();
  const key = observation && JSON.stringify([observation.runId, observation.result.id, observation.original.id]);
  const source = observation?.source;
  return (
    <SourceInspector inspection={observation && {
      path: observation.result.label, revision: null, code: null, marks: [],
      ...source,
      activeId: mark?.key === key ? mark.id : source?.activeId ?? "",
      origin: <Evidence key={key} observation={observation} labels={labels} />,
    }} onSelect={id => { if (key) setMark({ key, id }); }}
      onBack={() => { setMark(undefined); onBack(); }} backLabel={labels.back}>
      {children}
    </SourceInspector>
  );
}
