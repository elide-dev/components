import type * as React from "react";
import {
  canReplay, caseState, caseStates, failureCues, flooredPercent, remainingMs, replayAt, replayDuration, runSummary, testFailures, testFiles,
  type CaseState, type TestCase, type TestFailure, type TestRunState,
} from "@elide-dev/code-core/test-report";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { testReportClasses as css } from "../lib/styles/test-report";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { useLocale } from "../i18n/locale-context";
import { cn } from "../lib/utils";
import { TestOutput } from "./test-output";
import { useDisplayName } from "../lib/source-names";
import { languageOfPath } from "@elide-dev/code-core/languages";
import { LanguageMark } from "./language-mark";
import { SourcePath } from "./source-path";
import { StackTrace } from "./stack-trace";
import { Measure } from "./measure";
import { type DurationFormat, useDurationFormat } from "../lib/duration";
import { OutcomeMark, ValueDiff } from "./test-outcome";
import { TestGrid, type TestResult } from "./test-grid";
import { usePlayback } from "./use-playback";
import { caseSegments } from "../lib/case-segments";

export type { TestCase, TestFailure, TestRunState };

export interface TestReportProps {
  title: string;
  /** Project or package name, shown beside the title. */
  project?: string;
  state: TestRunState;
  /** In collection order, which rows keep while results arrive. */
  tests: readonly TestCase[];
  /** Time since the run started, updated by the host while it runs. */
  elapsedMs?: number;
  /** ISO 8601 start time, shown once the run finishes. */
  startedAt?: string;
  /** Runtime and platform, such as "bun 1.4.4" and "linux x64". */
  environment?: readonly string[];
  /** Path or package prefixes that are always the project's own code. */
  appPrefixes?: readonly string[];
  /** Version 3 source maps as JSON text, keyed by the generated file's path as traces print it. */
  sourceMaps?: Readonly<Record<string, string>>;
  /** "tile" draws only the verdict, the bar and the newest failure, for dashboards. */
  layout?: "report" | "tile";
  /** The case the host addresses: its group opens, and the case scrolls into view and takes focus. */
  selectedId?: string | null | undefined;
  /** The group (file or class) the host addresses: it opens with every case listed and takes focus. */
  selectedGroup?: string | null | undefined;
  /** The reader picked a case, from the overview or the case list. */
  onSelect?: ((id: string) => void) | undefined;
  /** In a tile, links the newest failure to the full report, which the host addresses. */
  href?: ((caseId: string) => string) | undefined;
  /**
   * What the bar draws: "tests", the default, gives every test the same width; "cases" draws one segment per
   * case (test file or class), as wide as its tests and coloured by its worst result, in the overview's order.
   */
  bar?: "tests" | "cases";
  /** Link to a case by its group, for the segments of a "cases" bar. Without it a segment opens its group here. */
  groupHref?: ((group: string) => string) | undefined;
  /** Link to one test's detail. With it, the addressed case shows its last lines of output and links the rest. */
  testHref?: ((caseId: string) => string) | undefined;
  /**
   * "compact" leaves at rest what judges the run: a failure's frames fold behind their count, a case group shows
   * its outcome as a mark with its tally on its hover card, and a report with no title carries its time and replay
   * on the verdict line. Defaults to "full".
   */
  density?: "full" | "compact" | undefined;
  /** Which case groups show their time: every one, or only those that took at least twice the median. */
  groupTimes?: "all" | "slow" | undefined;
  /** In a tile, whether the newest failure is named under the bar. Defaults to true. */
  latest?: boolean | undefined;
  className?: string;
}

/** Above this many tests the bar draws proportional segments instead of one cell per test, and an overview grid shows each. */
const CELLS = 60;
const SPEEDS = [0.5, 1, 2, 4, 10];
const ANNOUNCE_EVERY = 10_000;

const fills: Record<CaseState, string> = {
  passed: css.fillPassed, failed: css.fillFailed, errored: css.fillErrored,
  skipped: css.fillSkipped, unreported: css.fillSkipped, running: css.fillRunning, pending: css.fillPending,
};
const outcomeLabels = {
  passed: "outcomePassed", failed: "outcomeFailed", errored: "outcomeErrored", skipped: "outcomeSkipped",
  unreported: "outcomeUnreported", pending: "outcomePending", running: "outcomeRunning",
} as const satisfies Record<CaseState, string>;
const order = caseStates;

function Badge({ state }: { state: CaseState }) {
  const { testReport: m } = useMessages();
  return <OutcomeMark state={state} label={m[outcomeLabels[state]]} />;
}


type Duration = DurationFormat;
type Summary = ReturnType<typeof runSummary>;

/**
 * Hides an estimate once it has grown by half: a pace that changes that much
 * is not a pace. The first estimate of a run is remembered after each render
 * and forgotten when the run stops.
 */
function useSteadyEstimate(remaining: number | null, running: boolean) {
  const first = useRef<number | null>(null);
  useEffect(() => {
    if (!running) first.current = null;
    else if (remaining !== null && first.current === null) first.current = remaining;
  }, [running, remaining]);
  const base = first.current ?? remaining;
  return running && remaining !== null && base !== null && remaining <= base * 1.5;
}

/**
 * Announces the first failure at once, progress every ten seconds, and the
 * verdict at the end. It writes to the live region directly: an announcement
 * is a snapshot, and rendering would update it with every result.
 */
function useAnnouncement({ state, replaying, done, firstFailure, progressText, root }: {
  state: TestRunState; replaying: boolean; done: number; firstFailure: string | undefined; progressText: string;
  root: React.RefObject<HTMLDivElement | null>;
}) {
  const { testReport: m } = useMessages();
  const region = useRef<HTMLDivElement>(null);
  const lastAnnounced = useRef(0);
  const announcedFirst = useRef(false);
  useEffect(() => {
    if (replaying) return;
    const setStatus = (text: string) => { if (region.current) region.current.textContent = text; };
    if (state === "finished" || state === "stopped") {
      setStatus(root.current?.querySelector("[data-say]")?.textContent ?? "");
      return;
    }
    if (state !== "running") {
      announcedFirst.current = false;
      return;
    }
    if (firstFailure && !announcedFirst.current) {
      announcedFirst.current = true;
      lastAnnounced.current = Date.now();
      setStatus(formatMessage(m.firstFailure, { name: firstFailure }));
    } else if (Date.now() - lastAnnounced.current >= ANNOUNCE_EVERY && done > 0) {
      lastAnnounced.current = Date.now();
      setStatus(progressText);
    }
  }, [state, done, firstFailure, replaying, progressText, m.firstFailure, root]);
  return region;
}

const join = (parts: React.ReactNode[]) => parts.flatMap((part, index) => index ? [", ", part] : [part]);

/** Failed and errored counts in their inks, for the verdict and for a file. */
function Problems({ counts, strong }: { counts: { failed: number; errored: number }; strong?: boolean }) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const Tag = strong ? "b" : "span";
  return join([
    // In `outcomes` order, as the bar reads.
    counts.errored > 0 && <Tag key="e" className={cn(strong && css.strong, css.erroredInk)}>{formatMessage(m.errored, { count: number.format(counts.errored) })}</Tag>,
    counts.failed > 0 && <Tag key="f" className={cn(strong && css.strong, css.failedInk)}>{formatMessage(m.failed, { count: number.format(counts.failed) })}</Tag>,
  ].filter(Boolean));
}

/** The one-line verdict: progress while running, problems first once finished. */
function Say({ state, summary }: { state: TestRunState; summary: Summary }) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const { counts, total, done } = summary;
  const problems = counts.failed > 0 || counts.errored > 0 ? [<Problems key="p" counts={counts} strong />] : [];
  const skipped = counts.skipped > 0
    // With its comma, so a narrow report can drop it whole; the pass rate's hint keeps the count.
    ? <span key="k" data-skipped="">, <span className={css.muted}>{formatMessage(m.skipped, { count: number.format(counts.skipped) })}</span></span>
    : null;
  const progress = formatMessage(m.progress, { done: number.format(done), total: number.format(total) });
  if (state === "waiting") return <span className={css.subtle}>{m.waiting}</span>;
  if (state === "stopped") {
    return join([...problems, <span key="s" className={css.erroredInk}>{formatMessage(m.stopped, { done: number.format(done), total: number.format(total) })}</span>]);
  }
  if (state !== "finished") return join([<span key="progress" className={css.value}>{progress}</span>, ...problems]);
  if (problems.length) {
    return <>{join(problems)}{skipped}{" "}<span className={css.subtle}>{formatMessage(m.ofTotal, { total: number.format(total) })}</span></>;
  }
  return <><b className={cn(css.strong, css.passedInk)}>{formatMessage(m.allPassed, { count: number.format(total - counts.skipped) })}</b>{skipped}</>;
}

/** The pass rate once finished, or the time left while the estimate is steady. */
function Rate({ state, summary, remaining, steady, duration }: {
  state: TestRunState; summary: Summary; remaining: number | null; steady: boolean; duration: Duration;
}) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const percent = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }), [locale]);
  const whole = useMemo(() => new Intl.NumberFormat(locale, { style: "percent" }), [locale]);
  const rate = summary.passRate;
  if (state === "finished" && rate !== null) {
    return (
      // Not an action: focus lets keyboard readers reach what the rate counts.
      // oxlint-disable-next-line react-doctor/no-noninteractive-tabindex
      <span className={rateClass(summary)} tabIndex={0}
        title={[formatMessage(m.rateTitle, { passed: number.format(summary.counts.passed), ran: number.format(summary.ran) }),
          ...(summary.counts.skipped ? [formatMessage(m.skipped, { count: number.format(summary.counts.skipped) })] : [])].join(" · ")}>
        {rate >= 1 ? whole.format(1) : percent.format(flooredPercent(rate))}
      </span>
    );
  }
  if (steady && remaining !== null) return <>{formatMessage(m.remaining, { time: duration.clock(Math.max(1000, remaining + 999)) })}</>;
  return null;
}

/**
 * The pass rate takes the colour of the tests' part of the verdict: errored, failed, all passed, or neutral when
 * the run did not finish every test.
 */
function rateClass({ counts }: Summary) {
  if (counts.errored) return css.rateErrored;
  if (counts.failed) return css.rateFailed;
  if (counts.running || counts.pending) return css.rate;
  return css.ratePassed;
}

/**
 * The run by case: a segment per case, as wide as its tests, linking to it. One tab stop; the arrow keys move
 * between segments. Segment widths are not the pass proportion, so the description gives cases and tests.
 */
function CaseBar({ state, summary, shown, groupHref, onGroup }: {
  state: TestRunState; summary: Summary; shown: readonly TestCase[];
  groupHref: TestReportProps["groupHref"]; onGroup: (group: string) => void;
}) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const segments = useMemo(() => state === "waiting" ? [] : caseSegments(shown, locale), [state, shown, locale]);
  const [active, setActive] = useState(0);
  const description = useId();
  const cases = segments.reduce((sum, segment) => sum + segment.cases, 0);
  const failing = segments.reduce((sum, segment) => sum + segment.failing, 0);
  const text = [formatMessage(m.casesFailing, { failing: number.format(failing), cases: number.format(cases) }),
    progressLabel(m, number, summary)].join("; ");
  const current = Math.min(active, Math.max(0, segments.length - 1));
  const move = (event: React.KeyboardEvent<HTMLElement>) => {
    const last = segments.length - 1;
    const next = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1, Home: 0, End: last }[event.key];
    if (next === undefined || last < 0) return;
    event.preventDefault();
    const index = Math.max(0, Math.min(last, next));
    setActive(index);
    event.currentTarget.querySelectorAll<HTMLElement>("[data-case-segment]")[index]?.focus();
  };
  return (
    <span role="group" aria-label={m.casesLabel} aria-describedby={description} data-eld-graphic=""
      className={css.track} onKeyDown={move}>
      <span id={description} hidden>{text}</span>
      {segments.map((segment, index) => {
        const label = segment.cases > 1
          ? formatMessage(m.caseRun, { cases: number.format(segment.cases), tests: number.format(segment.tests), state: m[outcomeLabels[segment.state]] })
          : formatMessage(m.caseSegment, { group: segment.group, tests: number.format(segment.tests), state: m[outcomeLabels[segment.state]] });
        const common = {
          // A case's hover card comes from the page's layer; a run of merged cases keeps a plain hint.
          "data-case-segment": "", "aria-label": label, ...(segment.cases > 1 ? { title: label } : { "data-eld-card": `test-group:${segment.group}` }), tabIndex: index === current ? 0 : -1,
          className: cn(css.caseSegment, fills[segment.state]), style: { flexGrow: segment.tests },
          onFocus: () => setActive(index),
        };
        return groupHref
          ? <a key={segment.group} href={groupHref(segment.group)} {...common} />
          : <button key={segment.group} type="button" {...common} onClick={() => onGroup(segment.group)} />;
      })}
    </span>
  );
}

/** One cell per test for small runs, proportional segments for large ones. */
function Bar({ state, summary, shown, label }: { state: TestRunState; summary: Summary; shown: readonly TestCase[]; label: string }) {
  const { testReport: m } = useMessages();
  const { counts, total, done } = summary;
  let content: React.ReactNode = null;
  if (state !== "waiting") {
    content = total <= CELLS
      ? shown.map(test => <span key={test.id} className={cn(css.cell, fills[caseState(test)])} />)
      : order.map(key => counts[key] ? <span key={key} className={cn(css.segment, fills[key])} style={{ flexGrow: counts[key] }} /> : null);
  }
  return (
    <span role="progressbar" aria-label={m.progressLabel} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}
      aria-valuetext={label} title={label} tabIndex={0} data-eld-graphic="" className={css.track}>
      {content}
    </span>
  );
}

function progressLabel(m: ReturnType<typeof useMessages>["testReport"], number: Intl.NumberFormat, summary: Summary) {
  const { counts, total, done } = summary;
  return [formatMessage(m.progress, { done: number.format(done), total: number.format(total) }),
    counts.errored ? formatMessage(m.errored, { count: number.format(counts.errored) }) : "",
    counts.failed ? formatMessage(m.failed, { count: number.format(counts.failed) }) : ""].filter(Boolean).join(", ");
}

/** Replays a finished run at its own pace, with focus moving into the player and back. */
function useReplay(state: TestRunState, tests: readonly TestCase[], elapsedMs: number | undefined) {
  const replayable = state === "finished" && canReplay(tests);
  const length = replayable ? replayDuration(tests) : 0;
  const cues = useMemo(() => (replayable ? failureCues(tests) : []).map(cue => cue / 1000), [replayable, tests]);
  const [replaying, setReplaying] = useState(false);
  const [clock, playback] = usePlayback({ duration: Math.max(length, 1) / 1000, cues });
  const replayButton = useRef<HTMLButtonElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  // Whole milliseconds, so seeking to a failure cue lands on that failure despite floating-point seconds.
  const at = Math.round(clock.time * 1000);

  function open() {
    playback.seek(0);
    playback.play();
    setReplaying(true);
    requestAnimationFrame(() => playButton.current?.focus());
  }
  function close() {
    playback.pause();
    setReplaying(false);
    requestAnimationFrame(() => replayButton.current?.focus());
  }
  useEffect(() => {
    if (!replaying) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  return {
    replayable, length, replaying, clock, playback, replayButton, playButton, open, close,
    shown: replaying ? replayAt(tests, at) : tests,
    shownState: (replaying ? (at >= length ? "finished" : "running") : state) satisfies TestRunState as TestRunState,
    elapsed: replaying ? at : elapsedMs,
  };
}

/**
 * A test run as a locally generated report. It starts empty, grows as results
 * arrive without moving a row, surfaces failures as they happen and settles
 * into its final state. A finished run that recorded start times can be
 * replayed at its own pace.
 */
export function TestReport({
  title, project, state, tests, elapsedMs, startedAt, environment, appPrefixes, sourceMaps, layout = "report", selectedId, selectedGroup,
  onSelect, href, bar: barMode = "tests", groupHref, testHref, density, groupTimes = "all", latest = true,
  className,
}: TestReportProps) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const duration = useDurationFormat();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  const replay = useReplay(state, tests, elapsedMs);
  const { replayable, length, replaying, clock, playback, replayButton, playButton, shown, shownState, elapsed } = replay;

  // Summary ------------------------------------------------------------------
  const summary = runSummary(shown);
  const failures = testFailures(shown);
  // Views mark each case's language only when the run mixes languages.
  const mixed = useMemo(() => new Set(tests.flatMap(test => caseLanguage(test) ?? [])).size > 1, [tests]);
  const finished = shownState === "finished";
  const running = shownState === "running";
  const remaining = running && elapsed !== undefined ? remainingMs(summary, elapsed) : null;
  const steady = useSteadyEstimate(remaining, running);
  const progressText = progressLabel(m, number, summary);

  const groups = useGroups();
  const root = useRef<HTMLDivElement>(null);
  const reveal = groups.reveal;
  useEffect(() => {
    if (selectedId) reveal(tests.find(test => test.id === selectedId), true);
  }, [selectedId, tests, reveal]);
  const revealGroup = groups.revealGroup;
  useEffect(() => {
    if (selectedGroup && tests.some(test => test.file === selectedGroup)) revealGroup(selectedGroup, true);
  }, [selectedGroup, tests, revealGroup]);
  // An addressed case lands on its failure when it has one, else on its row in the open group.
  useEffect(() => {
    if (!groups.moves) return;
    const group = groups.focusGroup;
    const id = groups.focus ? CSS.escape(groups.focus) : undefined;
    const target = group !== undefined
      ? root.current?.querySelector<HTMLElement>(`[data-group-head="${CSS.escape(group)}"]`)
      : id === undefined ? undefined : (root.current?.querySelector<HTMLElement>(`[data-failure="${id}"]`) ?? root.current?.querySelector<HTMLElement>(`[data-case="${id}"]`));
    target?.scrollIntoView?.({ block: "center" });
    target?.focus({ preventScroll: true });
  }, [groups.moves, groups.focus, groups.focusGroup]);
  const pick = (id: string) => {
    groups.reveal(shown.find(test => test.id === id));
    onSelect?.(id);
  };
  const status = useAnnouncement({ state, replaying, done: summary.done, firstFailure: failures[0]?.name, progressText, root });

  // Render -------------------------------------------------------------------
  const compact = density === "compact";
  const say = <Say state={shownState} summary={summary} />;
  const rate = <Rate state={shownState} summary={summary} remaining={remaining} steady={steady} duration={duration} />;
  const bar = barMode === "cases"
    ? <CaseBar state={shownState} summary={summary} shown={shown} groupHref={groupHref} onGroup={file => groups.revealGroup(file, true)} />
    : <Bar state={shownState} summary={summary} shown={shown} label={progressText} />;
  const clockText = elapsed !== undefined ? <span title={m.elapsed}><Measure text={duration.clock(elapsed)} /></span> : null;
  const statusRegion = <div ref={status} role="status" className={css.status} />;

  if (layout === "tile") {
    return (
      <ReportTile rootRef={root} title={title} project={project} className={className} say={say} bar={bar}
        right={tileRight({ finished, rated: summary.passRate !== null, steady, rate, clock: clockText })} latest={newest(latest, failures)} href={href}>
        {statusRegion}
      </ReportTile>
    );
  }

  // The header describes the run, so a replay leaves it as it is; progress shows in the verdict line.
  const meta = state === "finished" ? (
    <FinishedMeta startedAt={startedAt} elapsedMs={elapsedMs} duration={duration}
      replay={replayable ? <ReplayButton buttonRef={replayButton} onOpen={replay.open} compact={compact} /> : null} />
  ) : clockText;

  return (
    <div ref={root} className={cn(css.root, className)}>
      <div className={css.head}>
        <ReportHead title={title} project={project} meta={meta} environment={environment} compact={compact} say={say} bar={bar} rate={rate} />
      </div>

      {shownState !== "waiting" && summary.total > CELLS && (
        <TestGrid layout="overview" label={m.overview} results={shown.map(gridResult)}
          selectedId={groups.focus ?? null} onSelect={pick} onGroup={file => groups.revealGroup(file, true)} />
      )}

      <FailureList failures={failures} appPrefixes={appPrefixes} sourceMaps={sourceMaps} selected={groups.focus} mixed={mixed} compact={compact} />

      {shownState !== "waiting" && (
        <CaseList shown={shown} finished={finished} busy={running} total={summary.total} duration={duration} groups={groups} onPick={pick} mixed={mixed} testHref={testHref} compact={compact} times={groupTimes} />
      )}

      {replaying && (
        <ReplayPlayer clock={clock} playback={playback} length={length} tests={tests} playButton={playButton}
          duration={duration} onClose={replay.close} />
      )}

      {statusRegion}
    </div>
  );
}

/** A tile shows the pass rate when there is one, the time left while it is steady, and the clock otherwise. */
function tileRight({ finished, rated, steady, rate, clock }: {
  finished: boolean; rated: boolean; steady: boolean; rate: React.ReactNode; clock: React.ReactNode;
}) {
  if ((finished && rated) || steady) return rate;
  return finished ? null : clock;
}

function ReportTop({ title, project, meta, environment }: {
  title: string; project: string | undefined; meta: React.ReactNode; environment: readonly string[] | undefined;
}) {
  return (
    <div className={css.top}>
      {title && <h2 className={css.title}>{title}</h2>}
      {project && <span className={css.project}>{project}</span>}
      <span className={css.meta}>{meta}{environment?.length ? <span>{environment.join(" · ")}</span> : null}</span>
    </div>
  );
}

/** The dashboard layout: title, verdict and bar, and the newest failure. */
function ReportTile({ rootRef, title, project, className, say, bar, right, latest, href, children }: {
  rootRef: React.Ref<HTMLDivElement>; title: string; project: string | undefined; className: string | undefined;
  say: React.ReactNode; bar: React.ReactNode; right: React.ReactNode; latest: TestCase | undefined;
  href: TestReportProps["href"]; children: React.ReactNode;
}) {
  return (
    <div ref={rootRef} className={cn(css.tile, className)}>
      {(title || project) && <div className={css.top}>
        {title && <h2 className={css.tileTitle}>{title}</h2>}
        {project && <span className={css.project}>{project}</span>}
      </div>}
      <div className={css.verdict}>
        <span className={css.tileSay} data-say>{say}</span>
        {bar}
        <span className={css.right}>{right}</span>
      </div>
      <TileFailure test={latest} href={href} />
      {children}
    </div>
  );
}

/** A tile's newest failure, where the host wants it named. */
const newest = (shown: boolean, failures: readonly TestCase[]) => shown ? failures.at(-1) : undefined;

/** Opens the replay. In a compact report the mark alone, the word its accessible name. */
function ReplayButton({ buttonRef, onOpen, compact }: { buttonRef: React.Ref<HTMLButtonElement>; onOpen: () => void; compact: boolean }) {
  const { testReport: m } = useMessages();
  return (
    <button ref={buttonRef} type="button" className={css.replay} title={m.replayTitle} onClick={onOpen}
      {...(compact ? { "aria-label": m.replay } : {})}>▶{!compact && ` ${m.replay}`}</button>
  );
}

/** The report's title row and verdict line. A compact report with nothing to title carries its time and replay on the verdict line. */
function ReportHead({ title, project, meta, environment, compact, say, bar, rate }: {
  title: string; project: string | undefined; meta: React.ReactNode; environment: readonly string[] | undefined; compact: boolean;
  say: React.ReactNode; bar: React.ReactNode; rate: React.ReactNode;
}) {
  const inline = compact && !title && !project && !environment?.length;
  return (
    <>
      {!inline && <ReportTop title={title} project={project} meta={meta} environment={environment} />}
      <div className={css.verdict}>
        <span className={css.say} data-say>{say}</span>
        {bar}
        <span className={inline ? css.rightMeta : css.right}>{inline && meta}{rate}</span>
      </div>
    </>
  );
}

/** Every failure with its trace, in the order they happened. */
function FailureList({ failures, appPrefixes, sourceMaps, selected, mixed, compact }: {
  selected: string | undefined; mixed: boolean; compact: boolean;
  failures: readonly TestCase[]; appPrefixes?: readonly string[] | undefined; sourceMaps?: Readonly<Record<string, string>> | undefined;
}) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  if (!failures.length) return null;
  return (
    <section className={css.section}>
      <h3 className={css.heading}>{m.failures}<span className={css.count}>{number.format(failures.length)}</span></h3>
      {failures.map(test => <Failure key={test.id} test={test} appPrefixes={appPrefixes} sourceMaps={sourceMaps} selected={test.id === selected} mixed={mixed} compact={compact} />)}
    </section>
  );
}

/** When a finished run started, how long it took, and the replay button. */
function FinishedMeta({ startedAt, elapsedMs, duration, replay }: {
  startedAt: string | undefined; elapsedMs: number | undefined; duration: Duration; replay: React.ReactNode;
}) {
  const { locale } = useLocale();
  const date = useMemo(() => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), [locale]);
  return (
    <>
      {startedAt && <time dateTime={startedAt}>{date.format(new Date(startedAt))}</time>}
      {elapsedMs !== undefined && <Measure text={duration.exact(elapsedMs)} />}
      {replay}
    </>
  );
}

/** The newest failure on a dashboard tile: its badge, name and file. */
function TileFailure({ test, href }: { test: TestCase | undefined; href: TestReportProps["href"] }) {
  const { testReport: m } = useMessages();
  if (!test) return null;
  const where = test.failure?.file ?? test.file;
  const line = test.failure?.file ? test.failure.line : undefined;
  const full = [...test.suite ?? [], test.name].join(" › ");
  return (
    <div className={css.tileFailure}>
      <span className={css.tileLabel}>{m.latest}</span>
      <span className={css.tileLead}>
        <Badge state={caseState(test)} />
        {caseLanguage(test) && <LanguageMark language={caseLanguage(test)!} />}
      </span>
      {href
        ? <a href={href(test.id)} className={cn(css.tileName, css.tileLink)} data-eld-card={`test:${test.id}`} aria-label={full}>{test.name}</a>
        : <span className={css.tileName} data-eld-card={`test:${test.id}`}>{test.name}</span>}
      {where && <TileLocation test={test} where={where} line={line} />}
    </div>
  );
}

/** Where a tile's failure happened, by its short name. */
function TileLocation({ test, where, line }: { test: TestCase; where: string; line: number | undefined }) {
  const { name } = useDisplayName(where);
  return (
    <bdi dir="ltr" className={css.tileLocation} data-eld-card={`test:${test.id}`}>
      {name}{line !== undefined && `:${line}`}
    </bdi>
  );
}

/** A case's language: as its runner gave it, or from its file. */
const caseLanguage = (test: TestCase) => test.language ?? languageOfPath(test.failure?.file ?? test.file);

/** A result for the overview grid: one cell per test, boxed by its group. */
function gridResult(test: TestCase): TestResult {
  const state = caseState(test);
  return {
    id: test.id, label: [...test.suite ?? [], test.name].join(" › "), group: test.file,
    outcome: state === "running" || state === "pending" ? "unreported" : state,
    ...(state === "running" || state === "pending" ? { pending: true } : {}),
  };
}

/** Which case groups are open, which show every case, and the case the reader jumped to. */
function useGroups() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [full, setFull] = useState<ReadonlySet<string>>(new Set());
  const [focus, setFocus] = useState<string>();
  const [focusGroup, setFocusGroup] = useState<string>();
  // Counts reveals that should also move keyboard focus, so a repeat of the same case still does.
  const [moves, setMoves] = useState(0);
  const reveal = useCallback((test: TestCase | undefined, move = false) => {
    if (!test) return;
    const add = (set: ReadonlySet<string>) => set.has(test.file) ? set : new Set(set).add(test.file);
    setOpen(add);
    setFull(add);
    setFocus(test.id);
    setFocusGroup(undefined);
    if (move) setMoves(count => count + 1);
  }, []);
  const revealGroup = useCallback((file: string, move = false) => {
    const add = (set: ReadonlySet<string>) => set.has(file) ? set : new Set(set).add(file);
    setOpen(add);
    setFull(add);
    setFocusGroup(file);
    if (move) setMoves(count => count + 1);
  }, []);
  return {
    open, full, focus, focusGroup, moves, revealGroup,
    toggle(file: string) {
      setOpen(set => { const next = new Set(set); if (!next.delete(file)) next.add(file); return next; });
    },
    showAll(file: string) { setFull(set => new Set(set).add(file)); },
    /** Opens a case's group with every case listed, and brings the case into view; `move` also focuses it. */
    reveal,
  };
}
type Groups = ReturnType<typeof useGroups>;

const groupBorders: Record<CaseState, string> = {
  errored: css.groupErrored, failed: css.groupFailed, passed: css.groupPassed, skipped: css.groupQuiet,
  unreported: css.groupQuiet, running: css.groupRunning, pending: css.groupQuiet,
};

/** A group's status, as its border draws it: the worst finished outcome, or running while any case runs. */
function groupState(counts: Record<CaseState, number>): CaseState {
  if (counts.errored) return "errored";
  if (counts.failed) return "failed";
  if (counts.running) return "running";
  if (counts.passed) return "passed";
  return counts.pending ? "pending" : "skipped";
}

/**
 * Case groups (files, or classes on the JVM) with their result and time. A group opens on demand; a failing group
 * opens to its failed cases first, and groups with running cases open while the run lasts.
 */
function CaseList({ shown, finished, busy, total, duration, groups, onPick, mixed, testHref, compact, times }: {
  shown: readonly TestCase[]; finished: boolean; busy: boolean; total: number; duration: Duration; groups: Groups; mixed: boolean;
  testHref: TestReportProps["testHref"]; compact: boolean; times: NonNullable<TestReportProps["groupTimes"]>;
  onPick: (id: string) => void;
}) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const files = testFiles(shown);
  const slow = times === "slow" ? slowFrom(files.filter(file => file.done === file.total).map(file => file.durationMs)) : 0;
  const focused = useRef<HTMLDivElement>(null);
  useEffect(() => { focused.current?.scrollIntoView?.({ block: "nearest" }); }, [groups.focus]);
  return (
    <section className={css.section} aria-busy={busy}>
      <h3 className={css.heading}>{m.cases}<span className={css.count}>{number.format(files.length)}</span></h3>
      <div className={css.groups}>
        {files.map(file => {
          const state = groupState(file.counts);
          const expanded = groups.open.has(file.file) || (!finished && (total <= CELLS || file.counts.running > 0));
          const problems = file.tests.filter(test => test.outcome === "failed" || test.outcome === "errored");
          const all = groups.full.has(file.file) || !finished || !problems.length;
          const problemSet = new Set(problems);
          // Problems lead; the rest follow in run order once asked for.
          const listed = !finished || !problems.length ? file.tests
            : all ? [...problems, ...file.tests.filter(test => !problemSet.has(test))] : problems;
          return (
            <div key={file.file} className={cn(css.group, groupBorders[state])}>
              <button type="button" className={css.groupHead} data-group-head={file.file} data-eld-card={`test-group:${file.file}`} aria-expanded={expanded} onClick={() => groups.toggle(file.file)}>
                <span aria-hidden className={css.chevron}>{expanded ? "▾" : "▸"}</span>
                <span className={css.pathCell}>
                  {mixed && file.tests[0] && caseLanguage(file.tests[0]) && <LanguageMark language={caseLanguage(file.tests[0])!} className={css.inlineLanguage} />}
                  <SourcePath path={file.file} className={css.path} />
                </span>
                <span className={css.result}><FileResult file={file} compact={compact} /></span>
                <span className={css.time}>{file.done === file.total && file.durationMs >= slow ? <Measure text={duration.exact(file.durationMs)} /> : ""}</span>
              </button>
              {expanded && (
                <div className={css.cases}>
                  {listed.map(test => test.id === groups.focus ? (
                    <div key={test.id} className={css.opened}>
                      <TestRow test={test} duration={duration} onPick={onPick} rowRef={focused} />
                      {testHref && <TestOutput output={test.output ?? []} tail={10} moreHref={testHref(test.id)} className={css.tail} />}
                    </div>
                  ) : <TestRow key={test.id} test={test} duration={duration} onPick={onPick} />)}
                  {!all && (
                    <button type="button" className={css.more} onClick={() => groups.showAll(file.file)}>
                      {formatMessage(m.showMore, { count: number.format(file.tests.length - problems.length) })}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * The time from which a group counts as slow: twice the median of the finished groups, so only the ones a reader
 * would look into show a time. With too few groups to have a usual time, every one shows.
 */
function slowFrom(times: readonly number[]) {
  if (times.length < 4) return 0;
  const sorted = [...times].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return 2 * (sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2);
}

/** A finished group's result as marks: its worst outcomes with their counts, or the passed mark alone. */
function ResultMarks({ file }: { file: ReturnType<typeof testFiles>[number] }) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const { errored, failed, passed } = file.counts;
  if (!errored && !failed) {
    return passed || !file.counts.skipped
      ? <OutcomeMark state="passed" label={formatMessage(m.passed, { count: number.format(passed) })} />
      : <OutcomeMark state="skipped" label={formatMessage(m.skipped, { count: number.format(file.counts.skipped) })} />;
  }
  return (
    <span className={css.marks}>
      {errored > 0 && <span className={css.marked}><OutcomeMark state="errored" label={formatMessage(m.errored, { count: number.format(errored) })} /><span aria-hidden className={css.erroredInk}>{number.format(errored)}</span></span>}
      {failed > 0 && <span className={css.marked}><OutcomeMark state="failed" label={formatMessage(m.failed, { count: number.format(failed) })} /><span aria-hidden className={css.failedInk}>{number.format(failed)}</span></span>}
    </span>
  );
}

function FileResult({ file, compact }: { file: ReturnType<typeof testFiles>[number]; compact?: boolean }) {
  const { testReport: m } = useMessages();
  const { locale } = useLocale();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  if (!file.started) return <span className={css.subtle}>{formatMessage(m.tests, { count: number.format(file.total) })}</span>;
  if (compact && file.done === file.total) return <ResultMarks file={file} />;
  if (file.counts.failed || file.counts.errored) return <Problems counts={file.counts} />;
  if (file.done === file.total) return <>{formatMessage(m.passed, { count: number.format(file.counts.passed) })}</>;
  return <span className={css.subtle}>{m.running}</span>;
}

function TestRow({ test, duration, rowRef, onPick }: {
  test: TestCase; duration: Duration; rowRef?: React.Ref<HTMLDivElement>; onPick: (id: string) => void;
}) {
  const key = caseState(test);
  const timed = test.outcome && test.outcome !== "skipped" && test.durationMs !== undefined;
  return (
    // Not a <button>, so the name stays selectable; a click that selects no text picks the case.
    // oxlint-disable-next-line react-doctor/prefer-tag-over-role
    <div ref={rowRef} role="button" tabIndex={-1} data-case={test.id} className={css.caseRow} aria-current={rowRef ? "true" : undefined}
      onClick={() => { if (!getSelection()?.toString()) onPick(test.id); }}
      onKeyDown={event => {
        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        onPick(test.id);
      }}>
      <span className={key === "pending" ? css.testPending : css.test}><Badge state={key} /><span className={css.testName}>{test.name}</span></span>
      <span className={css.testTime}>{timed ? <Measure text={duration.exact(test.durationMs ?? 0)} /> : ""}</span>
    </div>
  );
}

/** Replay controls: play, step between failures, scrub with failure ticks, speed and close. */
function ReplayPlayer({ clock, playback, length, tests, playButton, duration, onClose }: {
  clock: ReturnType<typeof usePlayback>[0]; playback: ReturnType<typeof usePlayback>[1]; length: number;
  tests: readonly TestCase[]; playButton: React.RefObject<HTMLButtonElement | null>; duration: Duration; onClose: () => void;
}) {
  const { testReport: m } = useMessages();
  return (
    <div role="group" aria-label={m.replay} data-replay="" className={css.player}>
      <button ref={playButton} type="button" className={css.playerPlay} aria-label={clock.playing ? m.pause : m.play}
        onClick={() => playback.toggle()}>{clock.playing ? "❚❚" : "▶"}</button>
      <span>
        <button type="button" className={css.playerButton} aria-label={m.previous} title={m.previous} onClick={() => playback.step(-1)}>⏮</button>
        <button type="button" className={css.playerButton} aria-label={m.next} title={m.next} onClick={() => playback.step(1)}>⏭</button>
      </span>
      <span className={css.scrub}>
        <input type="range" className={css.range} min={0} max={length} step={10} value={Math.round(clock.time * 1000)}
          aria-label={m.position} aria-valuetext={`${duration.position(clock.time * 1000)} / ${duration.position(length)}`}
          onChange={event => playback.seek(event.currentTarget.valueAsNumber / 1000)} />
        <span className={css.ticks} aria-hidden="true">
          {testFailures(tests).map(test => (
            <span key={test.id} className={test.outcome === "errored" ? css.tickError : css.tick}
              style={{ insetInlineStart: `${(((test.startMs ?? 0) + (test.durationMs ?? 0)) / Math.max(length, 1)) * 100}%` }} />
          ))}
        </span>
      </span>
      <span className={css.playerTime}><Measure text={duration.position(clock.time * 1000)} /> / <Measure text={duration.position(length)} /></span>
      <select className={css.speed} aria-label={m.speed} value={clock.speed} onChange={event => playback.setSpeed(Number(event.currentTarget.value))}>
        {SPEEDS.map(speed => <option key={speed} value={speed}>{speed}×</option>)}
      </select>
      <button type="button" className={css.playerButton} aria-label={m.close} title={m.close} onClick={onClose}>✕</button>
    </div>
  );
}

export function FailureBody({ failure, detail, appPrefixes, sourceMaps, density, expanded }: {
  failure: TestFailure; detail: React.ReactNode;
  appPrefixes?: readonly string[] | undefined; sourceMaps?: Readonly<Record<string, string>> | undefined;
  /** As `StackTrace` takes them: "compact" folds the frames, and `expanded` opens them. */
  density?: "full" | "compact" | undefined; expanded?: boolean | undefined;
}) {
  if (!failure.trace && !failure.exception) {
    return <><div className={css.message}>{failure.type ? `${failure.type}: ` : ""}{failure.message}</div>{detail}</>;
  }
  return (
    <StackTrace
      {...(failure.trace ? { text: failure.trace } : {})}
      {...(failure.exception ? { exception: failure.exception } : {})}
      {...(appPrefixes ? { appPrefixes } : {})}
      {...(sourceMaps ? { sourceMaps } : {})}
      {...(density ? { density, expanded } : {})}>
      {detail}
    </StackTrace>
  );
}

/** A test name that wraps after `_`, `[` and `.` rather than inside a word. */
function breakable(name: string): React.ReactNode {
  const parts = name.split(/(?<=[_[.])/);
  return parts.length < 2 ? name : parts.map((part, i) => <span key={i}>{i > 0 && <wbr />}{part}</span>);
}

function Failure({ test, appPrefixes, sourceMaps, selected, mixed, compact }: {
  selected: boolean; mixed: boolean; compact?: boolean;
  test: TestCase; appPrefixes?: readonly string[] | undefined; sourceMaps?: Readonly<Record<string, string>> | undefined;
}) {
  const failure = test.failure;
  const { testReport: m } = useMessages();
  const hasValues = failure !== undefined && (failure.expected !== undefined || failure.actual !== undefined);
  const detail = hasValues ? <ValueDiff expected={failure.expected} actual={failure.actual} labels={m} /> : null;
  const where = failure?.file ?? test.file;
  const line = failure?.file ? failure.line : undefined;
  return (
    <div className={css.failure} data-failure={test.id} tabIndex={-1} aria-current={selected ? "true" : undefined}>
      <Badge state={caseState(test)} />
      <span className={css.name}>
        {test.suite?.length ? <span className={css.crumb}>{test.suite.join(" › ")} › </span> : null}{breakable(test.name)}
      </span>
      {/* Not an action: focus lets keyboard readers reach the whole path in its hint. */}
      {/* oxlint-disable-next-line react-doctor/no-noninteractive-tabindex */}
      <span className={css.location} tabIndex={0} title={line !== undefined ? `${where}:${line}` : where}>
        {mixed && caseLanguage(test) && <LanguageMark language={caseLanguage(test)!} className={css.inlineLanguage} />}
        <SourcePath path={where} suffix={line !== undefined && `:${line}`} />
      </span>
      <div className={css.body}>
        {failure && <FailureBody failure={failure} detail={detail} appPrefixes={appPrefixes} sourceMaps={sourceMaps}
          {...(compact ? { density: "compact" as const, expanded: selected } : {})} />}
      </div>
    </div>
  );
}
