/** Inclusive, one-based coordinates within one immutable repository snapshot. */
export interface ReviewRange {
  repository: string;
  revision: string;
  path: string;
  start: number;
  end: number;
}

interface CaseInputs {
  run: string;
  artifact: string;
  caseId: string;
  mode: string;
  /** Canonical producer key for all case parameters, e.g. "{}". */
  parameters: string;
  environment: string;
}

export interface ReviewProposal {
  id: string;
  origin: CaseInputs & { source: ReviewRange };
  base: string;
  candidate: ReviewRange;
  artifact: string;
}

export interface ReviewObservation extends CaseInputs {
  proposalId: string;
  suiteRevision: string;
  /** Host-confirmed artifact provenance. Omit when unknown. */
  builtFrom?: string | undefined;
  outcome: string;
}

export function locationText(range: ReviewRange) {
  return range.repository + "@" + range.revision + " / " + range.path + "#" + lines(range);
}

export function lines({ start, end }: Pick<ReviewRange, "start" | "end">) {
  return "L" + start + (start === end ? "" : "–L" + end);
}

function valid(range: ReviewRange) {
  return range.repository && range.revision && range.path && Number.isSafeInteger(range.start) &&
    Number.isSafeInteger(range.end) && range.start > 0 && range.end >= range.start;
}

/** The original failure never changes. Only a new matching pass can verify this proposal. */
export function verdict({ id, origin, candidate, artifact, base }: ReviewProposal, result: ReviewObservation) {
  if (!id || !origin.run || !origin.artifact || !origin.caseId || !origin.environment || !origin.mode ||
    !origin.parameters || !artifact || !base || !valid(origin.source) || !valid(candidate) || !result.run ||
    !result.builtFrom) return "missing";
  if (result.proposalId !== id || result.run === origin.run) return "mismatch";
  if (result.mode !== origin.mode || result.caseId !== origin.caseId || result.parameters !== origin.parameters ||
    result.suiteRevision !== origin.source.revision || result.environment !== origin.environment) return "wrongCase";
  if (result.artifact !== artifact || result.builtFrom !== candidate.revision ||
    artifact === origin.artifact || candidate.revision === base) return "wrongBuild";
  return result.outcome === "passed" ? "verified" : "unverified";
}
