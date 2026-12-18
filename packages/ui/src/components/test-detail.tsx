import type * as React from "react";
import { caseState, type TestCase } from "@elide-dev/code-core/test-report";
import { languageOfPath } from "@elide-dev/code-core/languages";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { useLocale } from "../i18n/locale-context";
import { countFormat } from "../i18n/formatters";
import { useDurationFormat } from "../lib/duration";
import { testDetailClasses as css } from "../lib/styles/test-detail";
import { cn } from "../lib/utils";
import { LanguageMark } from "./language-mark";
import { Measure } from "./measure";
import { SourcePath } from "./source-path";
import { OutcomeMark, ValueDiff } from "./test-outcome";
import { FailureBody } from "./test-report";
import { TestOutput } from "./test-output";

/** A further section of a test's detail, such as its trace or profile; drawn only when a host has one to give. */
export interface TestDetailSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

export interface TestDetailProps {
  test: TestCase;
  /** Every attempt at this test, first to last, this one among them; more than one lets the reader pick. */
  attempts?: readonly TestCase[] | undefined;
  onAttempt?: ((id: string) => void) | undefined;
  /** The runner and its version, such as `vitest 3.2.4`. */
  runner?: string | undefined;
  /** Where Back goes: the list the reader came from. */
  backHref?: string | undefined;
  appPrefixes?: readonly string[] | undefined;
  sourceMaps?: Readonly<Record<string, string>> | undefined;
  /** Sections after Result and Output, such as Trace or Profile. */
  sections?: readonly TestDetailSection[] | undefined;
  className?: string | undefined;
}

const outcomeWords = {
  passed: "outcomePassed", failed: "outcomeFailed", errored: "outcomeErrored", skipped: "outcomeSkipped",
  unreported: "outcomeUnreported", pending: "outcomePending", running: "outcomeRunning",
} as const;

/** The attempts as a row of choices, when the test ran more than once. */
function Attempts({ attempts, current, onAttempt }: {
  attempts: readonly TestCase[]; current: string; onAttempt: ((id: string) => void) | undefined;
}) {
  const { testDetail: m, testReport: r } = useMessages();
  const number = countFormat(useLocale().locale);
  return (
    <div role="group" aria-label={m.attempts} className={css.attempts}>
      {attempts.map((attempt, i) => (
        <button key={attempt.id} type="button" aria-pressed={attempt.id === current} className={css.attempt}
          onClick={() => onAttempt?.(attempt.id)}>
          <OutcomeMark state={caseState(attempt)} label={r[outcomeWords[caseState(attempt)]]} />
          {formatMessage(m.attempt, { n: number.format(i + 1) })}
        </button>
      ))}
    </div>
  );
}

/** The case, its language, the time it took and the runner. */
function Facts({ test, runner }: { test: TestCase; runner: string | undefined }) {
  const { testDetail: m } = useMessages();
  const duration = useDurationFormat();
  const where = test.failure?.file ?? test.file;
  const line = test.failure?.file ? test.failure.line : undefined;
  const language = test.language ?? languageOfPath(where);
  return (
    <dl className={css.facts}>
      <div className={css.fact}>
        <dt>{m.case}</dt>
        <dd>{language && <LanguageMark language={language} className={css.language} />}<SourcePath path={where} suffix={line !== undefined && `:${line}`} /></dd>
      </div>
      {test.durationMs !== undefined && <div className={css.fact}><dt>{m.duration}</dt><dd><Measure text={duration.exact(test.durationMs)} /></dd></div>}
      {runner && <div className={css.fact}><dt>{m.runner}</dt><dd>{runner}</dd></div>}
    </dl>
  );
}

/** A failure's message, values and stack, or the outcome in a word. */
function Result({ test, appPrefixes, sourceMaps }: Pick<TestDetailProps, "test" | "appPrefixes" | "sourceMaps">) {
  const { testReport: r } = useMessages();
  const failure = test.failure;
  if (!failure) return <p className={css.quiet}>{r[outcomeWords[caseState(test)]]}</p>;
  const values = failure.expected !== undefined || failure.actual !== undefined
    ? <ValueDiff expected={failure.expected} actual={failure.actual} labels={r} /> : null;
  return <div className={css.failure}><FailureBody failure={failure} detail={values} appPrefixes={appPrefixes} sourceMaps={sourceMaps} /></div>;
}

/**
 * One test, all the way down: its outcome, name, case and language, timing, attempts and runner; for a failure its
 * message, values and stack; then everything it wrote. A host adds sections such as a trace or a profile when it has
 * them, and none when it does not.
 */
export function TestDetail({ test, attempts, onAttempt, runner, backHref, appPrefixes, sourceMaps, sections, className }: TestDetailProps) {
  const { testDetail: m, testReport: r } = useMessages();
  const state = caseState(test);
  return (
    <article className={cn(css.layout, className)} data-test={test.id}>
      {backHref && <a className={css.back} href={backHref}>{m.back}</a>}
      <header className={css.head}>
        <OutcomeMark state={state} label={r[outcomeWords[state]]} />
        <h2 tabIndex={-1} className={css.name}>
          {test.suite?.length ? <span className={css.crumb}>{test.suite.join(" › ")} › </span> : null}{test.name}
        </h2>
      </header>
      <Facts test={test} runner={runner} />
      {attempts && attempts.length > 1 && <Attempts attempts={attempts} current={test.id} onAttempt={onAttempt} />}
      <section className={css.section} aria-labelledby={`${test.id}-result`}>
        <h3 id={`${test.id}-result`} className={css.heading}>{m.result}</h3>
        <Result test={test} appPrefixes={appPrefixes} sourceMaps={sourceMaps} />
      </section>
      <section className={css.section} aria-labelledby={`${test.id}-output`}>
        <h3 id={`${test.id}-output`} className={css.heading}>{m.output}</h3>
        <TestOutput output={test.output ?? []} href={test.outputHref} />
      </section>
      {sections?.map(section => (
        <section key={section.id} className={css.section} aria-labelledby={`${test.id}-${section.id}`}>
          <h3 id={`${test.id}-${section.id}`} className={css.heading}>{section.title}</h3>
          {section.content}
        </section>
      ))}
    </article>
  );
}
