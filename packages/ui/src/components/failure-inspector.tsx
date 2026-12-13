import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { SourceInspector, type SourceInspection } from "./source-inspector";
import { OutcomeBadge, type TestOutcome, type TestResult } from "./test-grid";

export interface TestAttempt {
  /** Unique attempt within the run and case, in chronological order. */
  id: string;
  label: string;
  outcome: TestOutcome;
  log?: string;
  logLink?: { href: string; label: string };
  expected?: string;
  actual?: string;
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
  source?: Omit<SourceInspection, "origin">;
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
  const attempts = [{ ...original, outcome: result.outcome }, ...retries];
  const attempt = attempts.find(item => item.id === attemptId) ?? attempts[0];
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <OutcomeBadge outcome={result.outcome} />
        <bdi className="font-semibold text-foreground">{result.label}{result.detail && ` · ${result.detail}`}</bdi>
        <bdi className="font-mono text-xs">{runLabel}</bdi>
        {observation.durationMs != null && <span>{observation.durationMs + " ms"}</span>}
      </div>
      {observation.sourceHref && (
        <a href={observation.sourceHref} className="font-mono text-xs underline underline-offset-2">
          <bdi>{observation.source?.path ?? result.label}</bdi>
        </a>
      )}
      {attempts.length > 1 && (
        <div role="group" aria-label={labels.attempts} className="flex flex-wrap gap-2">
          {attempts.map(item => (
            <button type="button" key={item.id} aria-pressed={attempt.id === item.id}
              className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-border px-2 text-xs font-medium text-foreground hover:bg-muted aria-pressed:border-foreground"
              onClick={() => setAttemptId(item.id)}>
              {item.label} <OutcomeBadge outcome={item.outcome} />
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" className="grid min-w-0 gap-2">
        {(attempt.expected !== undefined || attempt.actual !== undefined) && (
          <dl className="grid grid-cols-2 gap-3">
            {(["expected", "actual"] as const).map(key => (
              <div key={key} className="min-w-0 border-s-2 border-border ps-3">
                <dt className="text-xs">{labels[key]}</dt>
                <dd className={cn("mt-1 font-mono font-semibold whitespace-pre-wrap text-foreground",
                  key === "actual" && attempt.outcome === "failed" && "text-danger-emphasis")}>
                  {attempt[key] ?? "—"}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {attempt.log && <pre dir="ltr" className="max-h-44 overflow-auto rounded-md bg-muted p-3 text-xs leading-5 whitespace-pre-wrap text-foreground" tabIndex={0}>{attempt.log}</pre>}
        {attempt.logLink && <a className="text-primary-emphasis underline" href={attempt.logLink.href}>{attempt.logLink.label}</a>}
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
