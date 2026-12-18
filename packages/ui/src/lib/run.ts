import { runClasses as css } from "./styles/run";
export type RunStatus = "passed" | "failed" | "blocked" | "missing";
export type RunPhase = "queue" | "work" | "approval";
export type RunLabels = Record<RunStatus | "blockedBy", string>;

export interface RunInterval {
  phase: RunPhase;
  /** Half-open, measured from the run start. */
  startMs: number;
  endMs: number;
}

export interface RunAttempt {
  /** Unique within the run, including retries. */
  id: string;
  label: string;
  status: RunStatus;
  intervals: readonly RunInterval[];
  detail?: string;
  log?: string;
  link?: { href: string; label: string };
}

export interface RunStep {
  id: string;
  label: string;
  status: RunStatus;
  attempts: readonly RunAttempt[];
  /** Producer-confirmed upstream step. Dependencies alone do not imply failure. */
  blockedBy?: string;
  /** The language the step compiles or checks, as Elide names it, such as `kotlin`. */
  language?: string;
  /** Whether the step's output came from the build cache. */
  cache?: "hit" | "miss";
}

export const statusText = {
  passed: css.textSuccessEmphasis,
  failed: css.textDangerEmphasis,
  blocked: css.textWarningEmphasis,
  missing: css.textMutedForeground,
};
