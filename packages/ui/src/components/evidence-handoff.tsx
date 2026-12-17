import { evidenceHandoffClasses as css } from "../lib/styles/evidence-handoff";
import { useState } from "react";
import { control, panel } from "../lib/explorer-styles";
import { locationText, verdict, type ReviewObservation, type ReviewProposal, type ReviewRange } from "../lib/review";
import { Disclosure } from "../lib/disclosure";
import { cn } from "../lib/utils";

export interface HandoffRequest {
  proposal: ReviewProposal;
  /** Reviewed, shareable text. Local logs and drafts belong outside this request. */
  question: string;
  constraints: readonly string[];
  excerpt?: string | undefined;
}

export interface EvidenceHandoffProps {
  request: HandoffRequest;
  observations: readonly ReviewObservation[];
  labels: Record<"failed" | "proposed" | "verified" | "unverified" | "include" | "preview" | "approve" |
    "constraints" | "reruns" | "expired" | "denied" | "mismatch" | "wrongBuild" | "wrongCase" | "missing", string>;
  /** Receiver's access check. Blocks excerpt display and export. */
  unavailable?: "expired" | "denied";
  /** Receives the exact JSON shown in the preview. No transport or execution is implied. */
  onApprove?: ((json: string) => void) | undefined;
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
      <label className={css.label}>
        <input type="checkbox" checked={include} onChange={event => setInclude(event.target.checked)} />
        {labels.include}
      </label>
      <pre dir="ltr" className={css.pre}>{request.excerpt}</pre>
    </div>}
    <Disclosure summary={labels.preview}>
      <pre dir="ltr" tabIndex={0} aria-label={labels.preview} role="region" className={css.preMaxH80OverflowAuto}>{json}</pre>
    </Disclosure>
    {onApprove && <button type="button" className={control} onClick={() => onApprove(json)}>{labels.approve}</button>}
  </>;
}

export function EvidenceHandoff({ request, observations, labels, unavailable, onApprove, className }: EvidenceHandoffProps) {
  const { proposal, question, constraints } = request;
  const { origin, candidate } = proposal;
  return (
    <div className={cn(css.layout, className)}>
      <strong dir="auto">{question}</strong>
      <div className={css.layoutGridGap1}>
        <strong className={css.textDangerEmphasis}>{labels.failed} · {origin.mode} · {origin.environment}</strong>
        {origin.caseId !== origin.source.path && <code dir="ltr">{origin.caseId}</code>}
        <code dir="ltr">{locationText(origin.source)} · {origin.parameters}</code>
        <Disclosure summary={<bdi>{origin.artifact}</bdi>} summaryClassName={css.summaryCursorPointerPy1}>
          <code dir="ltr">{origin.run}</code>
        </Disclosure>
      </div>
      <div className={css.layoutGridGap12}>
        <strong dir="auto">{labels.proposed} · {proposal.id} · {proposal.base} → {candidate.revision}</strong>
        <code dir="ltr">{locationText(candidate)}</code>
        <code dir="ltr">{proposal.artifact}</code>
      </div>
      {unavailable ? <p role="status">{labels[unavailable]}</p> : <>
        <div>
          <strong className={css.textXs}>{labels.constraints}</strong>
          <ul className={css.list}>{constraints.map(text => <li key={text}><bdi>{text}</bdi></li>)}</ul>
        </div>
        <Approval key={snapshot(request, true)} request={request} labels={labels} onApprove={onApprove} />
        <div aria-live="polite" className={css.layoutGridGap2}>
          <strong>{labels.reruns} · {observations.length}</strong>
          {!observations.length && <p>{labels.unverified}</p>}
          {observations.map(result => {
            const reason = verdict(proposal, result);
            return <div key={result.run} className={css.layoutFlexFlexWrap}>
              <code dir="ltr">{result.run} · {result.mode} · {result.artifact} · {result.outcome}</code>
              {reason === "verified" ? <strong className={css.textSuccessEmphasis}>{labels.verified}</strong>
                : <span>{labels.unverified}{reason !== "unverified" && " · " + labels[reason]}</span>}
            </div>;
          })}
        </div>
      </>}
    </div>
  );
}
