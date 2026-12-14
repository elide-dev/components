import { useState } from "react";
import { control, panel } from "../lib/explorer";
import { locationText, verdict, type ReviewObservation, type ReviewProposal, type ReviewRange } from "../lib/review";
import { cn } from "../lib/utils";

export interface HandoffRequest {
  proposal: ReviewProposal;
  /** Reviewed, shareable text. Local logs and drafts belong outside this request. */
  question: string;
  constraints: readonly string[];
  excerpt?: string;
}

export interface EvidenceHandoffProps {
  request: HandoffRequest;
  observations: readonly ReviewObservation[];
  labels: Record<"failed" | "proposed" | "verified" | "unverified" | "include" | "preview" | "approve" |
    "constraints" | "reruns" | "expired" | "denied" | "mismatch" | "wrongBuild" | "wrongCase" | "missing", string>;
  /** Receiver's access check. Blocks excerpt display and export. */
  unavailable?: "expired" | "denied";
  /** Receives the exact JSON shown in the preview. No transport or execution is implied. */
  onApprove?: (json: string) => void;
  className?: string;
}

function range({ repository, revision, path, start, end }: ReviewRange): ReviewRange {
  return { repository, revision, path, start, end };
}

// Explicit projection at every level. Never spread the host's evidence or local UI state into the payload.
function snapshot({ proposal, question, constraints, excerpt }: HandoffRequest, include: boolean) {
  const { id, base, artifact, origin, candidate } = proposal;
  const { run, caseId, mode, parameters, environment, source } = origin;
  return JSON.stringify({
    proposal: {
      id, base, artifact, candidate: range(candidate),
      origin: { run, caseId, mode, parameters, environment, source: range(source), artifact: origin.artifact },
    },
    question, constraints: constraints.map(text => text), excerpt: include ? excerpt : undefined,
  } satisfies HandoffRequest, null, 2);
}

function Approval({ request, labels, onApprove }: Pick<EvidenceHandoffProps, "request" | "labels" | "onApprove">) {
  const [include, setInclude] = useState(false);
  const json = snapshot(request, include);
  return <>
    {request.excerpt && <div className={panel}>
      <label className="flex min-h-9 cursor-pointer items-center gap-2">
        <input type="checkbox" checked={include} onChange={event => setInclude(event.target.checked)} />
        {labels.include}
      </label>
      <pre dir="ltr" className="rounded bg-muted p-2 text-xs whitespace-pre-wrap">{request.excerpt}</pre>
    </div>}
    <details>
      <summary className="cursor-pointer py-2 font-medium">{labels.preview}</summary>
      <pre dir="ltr" tabIndex={0} aria-label={labels.preview} role="region" className="max-h-80 overflow-auto bg-muted p-3 text-xs whitespace-pre-wrap">{json}</pre>
    </details>
    {onApprove && <button type="button" className={control} onClick={() => onApprove(json)}>{labels.approve}</button>}
  </>;
}

export function EvidenceHandoff({ request, observations, labels, unavailable, onApprove, className }: EvidenceHandoffProps) {
  const { proposal, question, constraints } = request;
  const { origin, candidate } = proposal;
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-sm wrap-anywhere", className)}>
      <strong dir="auto">{question}</strong>
      <div className="grid gap-1 border-s-2 border-danger ps-3 text-xs">
        <strong className="text-danger-emphasis">{labels.failed} · {origin.mode} · {origin.environment}</strong>
        {origin.caseId !== origin.source.path && <code dir="ltr">{origin.caseId}</code>}
        <code dir="ltr">{locationText(origin.source)} · {origin.parameters}</code>
        <details>
          <summary className="cursor-pointer py-1 font-mono"><bdi>{origin.artifact}</bdi></summary>
          <code dir="ltr">{origin.run}</code>
        </details>
      </div>
      <div className="grid gap-1 border-s-2 border-info ps-3 text-xs">
        <strong dir="auto">{labels.proposed} · {proposal.id} · {proposal.base} → {candidate.revision}</strong>
        <code dir="ltr">{locationText(candidate)}</code>
        <code dir="ltr">{proposal.artifact}</code>
      </div>
      {unavailable ? <p role="status">{labels[unavailable]}</p> : <>
        <div>
          <strong className="text-xs">{labels.constraints}</strong>
          <ul className="list-disc ps-5">{constraints.map(text => <li key={text}><bdi>{text}</bdi></li>)}</ul>
        </div>
        <Approval key={snapshot(request, true)} request={request} labels={labels} onApprove={onApprove} />
        <div aria-live="polite" className="grid gap-2 border-t border-border pt-3 text-xs">
          <strong>{labels.reruns} · {observations.length}</strong>
          {!observations.length && <p>{labels.unverified}</p>}
          {observations.map(result => {
            const reason = verdict(proposal, result);
            return <div key={result.run} className="flex flex-wrap items-start justify-between gap-1">
              <code dir="ltr">{result.run} · {result.mode} · {result.artifact} · {result.outcome}</code>
              {reason === "verified" ? <strong className="text-success-emphasis">{labels.verified}</strong>
                : <span>{labels.unverified}{reason !== "unverified" && " · " + labels[reason]}</span>}
            </div>;
          })}
        </div>
      </>}
    </div>
  );
}
