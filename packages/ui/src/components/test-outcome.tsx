import { parseStackTrace } from "@elide-dev/code-core/stack-trace";
import type { CaseState } from "@elide-dev/code-core/test-report";
import type * as React from "react";
import { useMemo } from "react";
import { testOutcomeClasses as css } from "../lib/styles/test-outcome";
import { outcomeGlyphs, runningGlyph, tints } from "../lib/outcome";
import { cn, keyed } from "../lib/utils";
import { StackTrace } from "./stack-trace";

/** The tinted outcome square. `label` names the outcome for assistive technology. */
export function OutcomeMark({ state, label, size = "badge", className }: {
  state: CaseState; label?: string; size?: "badge" | "cell"; className?: string;
}) {
  const accessible = label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label, title: label };
  return (
    <span {...accessible} className={cn(size === "cell" ? css.badgeCell : css.badge, tints[state], className)}>
      {state === "running" ? <><span className={css.spinner} /><span className={css.reducedGlyph}>{runningGlyph}</span></> : outcomeGlyphs[state]}
    </span>
  );
}

/** Marks the words that differ between expected and actual, or all of each value when their shapes differ. */
function diffParts(a: string, b: string): [React.ReactNode, React.ReactNode] {
  const left = a.split(/(\W)/), right = b.split(/(\W)/);
  const whole = (value: string) => <mark className={css.diffMark}>{value}</mark>;
  if (left.length !== right.length) return [whole(a), whole(b)];
  const mark = (xs: string[], ys: string[]) => keyed(xs, x => x).map(({ item: x, key }, i) => x !== ys[i] && /\w/.test(x) ? <mark key={key} className={css.diffMark}>{x}</mark> : x);
  return [mark(left, right), mark(right, left)];
}

/**
 * Expected over actual, with a neutral −/+ gutter and only the differing words
 * marked. Values wrap rather than truncate, so nothing hides behind a tooltip,
 * and each row names itself for assistive technology.
 */
export function ValueDiff({ expected, actual, labels }: {
  expected: string | undefined; actual: string | undefined; labels: { expected: string; actual: string };
}) {
  const [left, right] = expected !== undefined && actual !== undefined ? diffParts(expected, actual) : [expected ?? "—", actual ?? "—"];
  return (
    <div className={css.diff}>
      <span className={css.diffSign} aria-hidden="true">−</span>
      <span className={cn(css.diffValue, css.diffExpected)}><span className={css.srOnly}>{labels.expected}: </span>{left}</span>
      <span className={css.diffSignActual} aria-hidden="true">+</span>
      <span className={css.diffValue}><span className={css.srOnly}>{labels.actual}: </span>{right}</span>
    </div>
  );
}

/** A test's log: drawn as a stack trace when it reads as one, otherwise as written. `children`, such as a diff, follow the message. */
export function TestLog({ text, appPrefixes, children }: { text: string; appPrefixes?: readonly string[] | undefined; children?: React.ReactNode }) {
  const isTrace = useMemo(() => parseStackTrace(text).parsed, [text]);
  if (isTrace) return <StackTrace text={text} {...(appPrefixes ? { appPrefixes } : {})}>{children}</StackTrace>;
  return <><pre dir="ltr" className={css.log} tabIndex={0}>{text}</pre>{children}</>;
}
