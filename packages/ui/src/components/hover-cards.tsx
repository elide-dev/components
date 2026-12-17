import { caseStates, type CaseState } from "@elide-dev/code-core/test-report";
import type * as React from "react";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { countFormat, shareFormat } from "../i18n/formatters";
import { useLocale } from "../i18n/locale-context";
import { coverageMark } from "../lib/coverage-color";
import { CircleAlert, Info, TriangleAlert } from "../lib/icons";
import { Quantity } from "../lib/quantity";
import { hoverCardClasses as css } from "../lib/styles/hover-card";
import { hoverCardCoverageClasses as tone } from "../lib/styles/hover-card-coverage";
import { cn } from "../lib/utils";
import { ByteSize, Duration } from "./measure";
import { SourcePath } from "./source-path";
import { OutcomeMark } from "./test-outcome";

/** Every word a hover card draws itself, in English; the locale's catalog has them under `hoverCard`. */
export const hoverCardLabels = {
  passed: "Passed",
  failed: "Failed",
  errored: "Errored",
  skipped: "Skipped",
  pending: "Pending",
  running: "Running",
  unreported: "Not reported",
  duration: "Duration",
  slow: "slow",
  attempt: "Attempt",
  attemptOf: "{attempt} of {attempts}",
  retries: "Retries",
  runner: "Runner",
  expected: "Expected",
  actual: "Actual",
  open: "Click to open",
  tests: "Tests",
  slowest: "Slowest",
  hidden: "{count} more",
  hiddenProblems: "{problems} need attention",
  opensGroup: "Click to list all of {target}",
  opensList: "Click to list them all",
  lines: "Lines",
  branches: "Branches",
  functions: "Functions",
  ratio: "{covered} / {total}",
  belowTarget: "{points} pts below {target} target",
  aboveTarget: "{points} pts above {target} target",
  atTarget: "At {target} target",
  missed: "Missed lines",
  missedShare: "{share} of all missed",
  uncovered: "Uncovered",
  moreRanges: "+{count} more",
  files: "Files",
  worst: "Worst file",
  unmeasured: "No executable lines",
  error: "Error",
  warning: "Warning",
  note: "Note",
  rule: "Rule",
  location: "Location",
  state: "State",
  new: "New",
  existing: "Existing",
  resolved: "Resolved",
  occurrences: "Occurrences",
  succeeded: "Succeeded",
  taskFailed: "Failed",
  taskRunning: "Running",
  queued: "Queued",
  taskSkipped: "Skipped",
  canceled: "Canceled",
  waited: "Waited",
  after: "After",
  cache: "Cache",
  cacheHit: "hit",
  cacheMiss: "miss",
  output: "Output",
} as const;

export type HoverCardLabels = { -readonly [K in keyof typeof hoverCardLabels]: string };

/** One test. Only `id` is required: a card draws what it is given. */
export interface TestCardModel {
  kind: "test";
  id: string;
  name?: string | undefined;
  outcome?: CaseState | undefined;
  /** The file or class the test belongs to. A path is shaded by segment. */
  category?: string | undefined;
  line?: number | undefined;
  durationMs?: number | undefined;
  /** Flagged as slow by the runner or the host. */
  slow?: boolean | undefined;
  /** Which attempt this result is, from 1, and how many there were. */
  attempt?: number | undefined;
  attempts?: number | undefined;
  retries?: number | undefined;
  /** A failure's message. Its first line is drawn. */
  message?: string | undefined;
  expected?: string | undefined;
  actual?: string | undefined;
  language?: string | undefined;
  runner?: string | undefined;
  /** False where a click on the target does nothing. */
  opens?: boolean | undefined;
}

export type OutcomeCounts = Partial<Record<CaseState, number>>;

/** A box of tests: a file, a class or a suite. */
export interface TestGroupCardModel {
  kind: "test-group";
  id: string;
  name?: string | undefined;
  counts?: OutcomeCounts | undefined;
  durationMs?: number | undefined;
  slowest?: { name: string; durationMs?: number | undefined } | undefined;
  opens?: boolean | undefined;
}

/** The count of what a box could not draw. */
export interface TestMoreCardModel {
  kind: "test-more";
  id: string;
  /** The hidden tests, by outcome. */
  counts?: OutcomeCounts | undefined;
  /** What a click lists, such as the group's name. */
  target?: string | undefined;
  opens?: boolean | undefined;
}

export interface CoverageCount {
  covered: number;
  total: number;
}

interface CoverageFacts {
  id: string;
  path?: string | undefined;
  lines?: CoverageCount | undefined;
  branches?: CoverageCount | undefined;
  functions?: CoverageCount | undefined;
  /** The covered fraction the report asks for, 0 to 1. */
  gate?: number | undefined;
  /** The covered fraction below which coverage counts as low, 0 to 1. */
  low?: number | undefined;
  /** Missed lines across the whole report, for this one's share of them. */
  missedInReport?: number | undefined;
  /** Uncovered line ranges, inclusive, in source order. The first few are drawn. */
  uncovered?: readonly (readonly [start: number, end: number])[] | undefined;
  opens?: boolean | undefined;
}

export interface CoverageFileCardModel extends CoverageFacts {
  kind: "coverage-file";
}

export interface CoverageFolderCardModel extends CoverageFacts {
  kind: "coverage-folder";
  files?: number | undefined;
  worst?: ({ path: string } & CoverageCount) | undefined;
}

export interface FindingCardModel {
  kind: "finding";
  id: string;
  severity?: "error" | "warning" | "note" | undefined;
  rule?: string | undefined;
  tool?: string | undefined;
  message?: string | undefined;
  path?: string | undefined;
  line?: number | undefined;
  endLine?: number | undefined;
  status?: "new" | "existing" | "resolved" | undefined;
  /** How many findings this row stands for when it is rolled up. */
  count?: number | undefined;
  opens?: boolean | undefined;
}

export type TaskState = "succeeded" | "failed" | "running" | "queued" | "skipped" | "canceled";

export interface TaskCardModel {
  kind: "task";
  id: string;
  name?: string | undefined;
  state?: TaskState | undefined;
  durationMs?: number | undefined;
  /** Time between becoming ready and starting. */
  waitMs?: number | undefined;
  /** The tasks this one runs after. */
  after?: readonly string[] | undefined;
  cache?: "hit" | "miss" | undefined;
  artifact?: { name: string; bytes?: number | undefined } | undefined;
  opens?: boolean | undefined;
}

export type HoverCardModel = TestCardModel | TestGroupCardModel | TestMoreCardModel | CoverageFileCardModel
  | CoverageFolderCardModel | FindingCardModel | TaskCardModel;
export type HoverCardKind = HoverCardModel["kind"];

interface CardProps<Model> {
  model: Model;
  /** Translations of any of `hoverCardLabels`. */
  labels?: Partial<HoverCardLabels> | undefined;
  className?: string | undefined;
}

/** The locale's words, with any the host passes over them. */
function useWords(labels: Partial<HoverCardLabels> | undefined): HoverCardLabels {
  const { hoverCard } = useMessages();
  return labels ? { ...hoverCard, ...labels } : hoverCard;
}
const firstLine = (text: string) => text.trim().split(/\r?\n/, 1)[0] ?? "";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <><dt className={css.label}>{label}</dt><dd className={css.value}>{children}</dd></>;
}

const Dot = () => <span className={css.sep}> · </span>;

/** A name that is a path is shaded by segment; any other identifier is drawn whole. */
function Name({ name, line, className = css.where }: { name: string; line?: number | undefined; className?: string }) {
  const suffix = line !== undefined ? `:${line}` : undefined;
  if (/[/\\]/.test(name)) return <span className={className}><SourcePath path={name} suffix={suffix} title="" /></span>;
  return <bdi dir="ltr" className={className}>{name}{suffix && <span className={css.muted}>{suffix}</span>}</bdi>;
}

const order = caseStates;
const fills: Record<CaseState, string> = {
  errored: css.fillErrored, failed: css.fillFailed, skipped: css.fillQuiet, unreported: css.fillQuiet,
  pending: css.fillQuiet, running: css.fillQuiet, passed: css.fillPassed,
};
const stateInk: Partial<Record<CaseState, string>> = { failed: css.caution, errored: css.error };

/** Counts per outcome, worst first, as one bar cut in proportion and the numbers under it. */
function Tally({ counts, m }: { counts: OutcomeCounts; m: HoverCardLabels }) {
  const number = countFormat(useLocale().locale);
  const shown = order.filter(key => (counts[key] ?? 0) > 0);
  const total = shown.reduce((sum, key) => sum + counts[key]!, 0);
  if (!total) return null;
  // No segment is drawn thinner than 2% of the bar, so one failure among thousands still shows.
  const widths = shown.map(key => Math.max(2, counts[key]! / total * 100));
  const scale = 100 / widths.reduce((sum, width) => sum + width, 0);
  let x = 0;
  return (
    <>
      <svg className={css.bar} aria-hidden="true" focusable="false">
        {shown.map((key, index) => {
          const width = widths[index]! * scale, at = x;
          x += width;
          return <rect key={key} className={fills[key]} x={`${at}%`} y="0" width={`${Math.max(0.5, width - 0.6)}%`} height="100%" rx="1" />;
        })}
      </svg>
      <ul className={css.tally}>
        {shown.map(key => (
          <li key={key} className={css.tallyItem}>
            <OutcomeMark state={key} />
            <data value={counts[key]} className={css.number}>{number.format(counts[key]!)}</data>
            <span className={css.quiet}>{m[key]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Foot({ opens, children }: { opens: boolean | undefined; children: React.ReactNode }) {
  return opens === false ? null : <div className={css.foot}>{children}</div>;
}

export function TestCard({ model, labels, className }: CardProps<TestCardModel>) {
  const m = useWords(labels);
  const number = countFormat(useLocale().locale);
  const { outcome, name, category, durationMs, attempt, attempts, retries, message, expected, actual } = model;
  const failed = outcome === "failed" || outcome === "errored";
  const detail = failed && (message || expected !== undefined || actual !== undefined);
  const runner = [model.runner, model.language].filter(Boolean);
  const facts = durationMs !== undefined || attempt !== undefined || !!retries || runner.length > 0;
  return (
    <div className={cn(css.card, className)} data-card="test">
      {outcome && (
        <div className={css.head}>
          <OutcomeMark state={outcome} />
          <span className={cn(css.state, stateInk[outcome])}>{m[outcome]}</span>
        </div>
      )}
      {name && <bdi dir="ltr" className={css.title}>{name}</bdi>}
      {category && <Name name={category} line={model.line} />}
      {detail && (
        <div className={css.section}>
          {message && <bdi dir="ltr" className={css.message}>{firstLine(message)}</bdi>}
          {(expected !== undefined || actual !== undefined) && (
            <div className={css.diff}>
              {expected !== undefined && <>
                <span className={css.diffSign} aria-hidden="true">−</span>
                <bdi dir="ltr" className={cn(css.diffValue, css.diffExpected)}><span className={css.srOnly}>{m.expected}: </span>{firstLine(expected)}</bdi>
              </>}
              {actual !== undefined && <>
                <span className={css.diffSignActual} aria-hidden="true">+</span>
                <bdi dir="ltr" className={css.diffValue}><span className={css.srOnly}>{m.actual}: </span>{firstLine(actual)}</bdi>
              </>}
            </div>
          )}
        </div>
      )}
      {facts && (
        <dl className={cn(css.facts, css.section)}>
          {durationMs !== undefined && (
            <Fact label={m.duration}>
              <Duration ms={durationMs} />
              {model.slow && <><Dot /><span className={css.caution}>{m.slow}</span></>}
            </Fact>
          )}
          {attempt !== undefined && (
            <Fact label={m.attempt}>
              <span className={css.number}>
                {attempts !== undefined ? formatMessage(m.attemptOf, { attempt: number.format(attempt), attempts: number.format(attempts) }) : number.format(attempt)}
              </span>
            </Fact>
          )}
          {attempt === undefined && !!retries && <Fact label={m.retries}><data value={retries} className={css.number}>{number.format(retries)}</data></Fact>}
          {runner.length > 0 && <Fact label={m.runner}>{runner.join(" · ")}</Fact>}
        </dl>
      )}
      <Foot opens={model.opens}>{m.open}</Foot>
    </div>
  );
}

export function TestGroupCard({ model, labels, className }: CardProps<TestGroupCardModel>) {
  const m = useWords(labels);
  const number = countFormat(useLocale().locale);
  const { counts, durationMs, slowest } = model;
  const total = counts ? order.reduce((sum, key) => sum + (counts[key] ?? 0), 0) : 0;
  return (
    <div className={cn(css.card, className)} data-card="test-group">
      <Name name={model.name ?? model.id} />
      {counts && total > 0 && <Tally counts={counts} m={m} />}
      {(total > 0 || durationMs !== undefined || slowest) && (
        <dl className={cn(css.facts, css.section)}>
          {total > 0 && <Fact label={m.tests}><data value={total} className={css.number}>{number.format(total)}</data></Fact>}
          {durationMs !== undefined && <Fact label={m.duration}><Duration ms={durationMs} /></Fact>}
          {slowest && (
            <Fact label={m.slowest}>
              {slowest.durationMs !== undefined && <><Duration ms={slowest.durationMs} /><Dot /></>}
              <bdi dir="ltr" className={css.code}>{slowest.name}</bdi>
            </Fact>
          )}
        </dl>
      )}
      <Foot opens={model.opens}>{m.open}</Foot>
    </div>
  );
}

export function TestMoreCard({ model, labels, className }: CardProps<TestMoreCardModel>) {
  const m = useWords(labels);
  const number = countFormat(useLocale().locale);
  const counts = model.counts ?? {};
  const total = order.reduce((sum, key) => sum + (counts[key] ?? 0), 0);
  const problems = (counts.errored ?? 0) + (counts.failed ?? 0);
  return (
    <div className={cn(css.card, className)} data-card="test-more">
      {total > 0 && (
        <div className={css.head}>
          <span className={css.state}>{formatMessage(m.hidden, { count: number.format(total) })}</span>
          {problems > 0 && <span className={cn(css.aside, css.caution)}>{formatMessage(m.hiddenProblems, { problems: number.format(problems) })}</span>}
        </div>
      )}
      <Tally counts={counts} m={m} />
      <Foot opens={model.opens}>
        {model.target ? formatMessage(m.opensGroup, { target: model.target.slice(Math.max(model.target.lastIndexOf("/"), model.target.lastIndexOf("\\")) + 1) }) : m.opensList}
      </Foot>
    </div>
  );
}

/** Percentages round down to a tenth, so nothing reads as reaching a gate it misses; only complete coverage reads 100%. */
function percentFormats(locale: string) {
  const tenth = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const whole = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const floor = (fraction: number) => Math.max(0, Math.floor(fraction * 1000 + 1e-9) / 1000);
  return { tenth, whole, floor, points: new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) };
}

const fractionOf = (count: CoverageCount | undefined) => count && count.total > 0 ? Math.min(1, Math.max(0, count.covered / count.total)) : undefined;

/** The stops the treemap colours by, so a card and its tile show one colour for one value. */
const stopsOf = ({ gate, low }: Pick<CoverageFacts, "gate" | "low">) => ({ low: low ?? 0.5, high: gate ?? 0.8 });

/** A share in its coverage colour, the treemap's, deepened toward the text colour to read on the card. */
function Share({ fraction, model, className }: { fraction: number; model: Pick<CoverageFacts, "gate" | "low">; className?: string | undefined }) {
  const { tenth, whole, floor } = percentFormats(useLocale().locale);
  const rest = className ? { className } : {};
  return (
    <span className={cn(tone.mark, css.ink)} style={coverageMark(fraction, stopsOf(model))}>
      {fraction >= 1 ? <Quantity format={whole} value={1} {...rest} /> : <Quantity format={tenth} value={floor(fraction)} {...rest} />}
    </span>
  );
}

function Ratio({ count, m }: { count: CoverageCount; m: HoverCardLabels }) {
  const number = countFormat(useLocale().locale);
  return <span className={cn(css.number, css.muted)}>{formatMessage(m.ratio, { covered: number.format(count.covered), total: number.format(count.total) })}</span>;
}

/** A measured card's start edge in its tile's colour, tying the card to the tile it describes. */
const tiered = (model: CoverageFacts) => fractionOf(model.lines) !== undefined ? cn(tone.mark, css.tiered) : undefined;
const edge = (model: CoverageFacts) => {
  const fraction = fractionOf(model.lines);
  return fraction === undefined ? undefined : coverageMark(fraction, stopsOf(model));
};

function CoverageBody({ model, m, children }: { model: CoverageFacts; m: HoverCardLabels; children?: React.ReactNode }) {
  const { locale } = useLocale();
  const number = countFormat(locale);
  const { whole, floor, points } = percentFormats(locale);
  const { lines, branches, functions, gate, uncovered } = model;
  const fraction = fractionOf(lines);
  const missed = lines ? Math.max(0, lines.total - lines.covered) : undefined;
  // Against the gate in the figures the card prints, so the distance and the percentage agree.
  const distance = fraction !== undefined && gate !== undefined ? Math.round((floor(fraction) - gate) * 1000) / 10 : undefined;
  const target = gate !== undefined ? whole.format(gate) : "";
  const ranges = uncovered?.slice(0, 4) ?? [];
  const secondary = ([["branches", branches], ["functions", functions]] as const).filter(([, count]) => count && count.total > 0);
  return (
    <>
      {lines && fraction === undefined && <div className={css.quiet}>{m.unmeasured}</div>}
      {lines && fraction !== undefined && (
        <>
          <div className={css.lead}>
            <Share fraction={fraction} model={model} className={css.figure} />
            <span className={css.quiet}>{m.lines}</span>
            <span className={css.leadRest}><Ratio count={lines} m={m} /></span>
          </div>
          <svg className={cn(css.bar, tone.mark)} style={coverageMark(fraction, stopsOf(model))} role="img"
            aria-label={`${m.lines} ${whole.format(floor(fraction))}`} focusable="false">
            <rect className={css.track} x="0" y="0" width="100%" height="100%" rx="1" />
            {fraction > 0 && <rect className={css.fillMark} x="0" y="0" width={`${fraction * 100}%`} height="100%" rx="1" />}
            {gate !== undefined && <rect className={css.tick} x={`${gate * 100}%`} y="-3" width="2" height="12" rx="0.5" transform="translate(-1 0)" />}
          </svg>
          {distance !== undefined && (
            // Below the gate in the treemap's low or partial ink, at or above it in the good signal; the words say which.
            <div className={cn(css.distance, distance >= 0 ? css.good : model.low !== undefined && fraction < model.low ? css.error : css.caution)}>
              {distance === 0 ? formatMessage(m.atTarget, { target })
                : formatMessage(distance < 0 ? m.belowTarget : m.aboveTarget, { points: points.format(Math.abs(distance)), target })}
            </div>
          )}
        </>
      )}
      {(secondary.length > 0 || !!missed || ranges.length > 0 || children) && (
        <dl className={cn(css.facts, css.section)}>
          {secondary.map(([key, count]) => (
            <Fact key={key} label={m[key]}>
              <Share fraction={fractionOf(count)!} model={model} className={css.number} /> <Ratio count={count!} m={m} />
            </Fact>
          ))}
          {!!missed && (
            <Fact label={m.missed}>
              <data value={missed} className={css.number}>{number.format(missed)}</data>
              {!!model.missedInReport && (
                <>
                  <Dot />
                  <svg className={cn(css.share, tone.mark)} style={coverageMark(fraction ?? 0, stopsOf(model))} aria-hidden="true" focusable="false">
                    <rect className={css.track} x="0" y="0" width="100%" height="100%" rx="1" />
                    <rect className={css.fillMissed} x="0" y="0" width={`${Math.max(2, Math.min(1, missed / model.missedInReport) * 100)}%`} height="100%" rx="1" />
                  </svg>
                  <span className={css.muted}>{formatMessage(m.missedShare, { share: shareFormat(locale).format(Math.min(1, missed / model.missedInReport)) })}</span>
                </>
              )}
            </Fact>
          )}
          {ranges.length > 0 && (
            <Fact label={m.uncovered}>
              <span className={css.number}>{ranges.map(([start, end]) => end > start ? `${start}–${end}` : `${start}`).join(", ")}</span>
              {uncovered!.length > ranges.length && <span className={css.muted}> {formatMessage(m.moreRanges, { count: number.format(uncovered!.length - ranges.length) })}</span>}
            </Fact>
          )}
          {children}
        </dl>
      )}
      <Foot opens={model.opens}>{m.open}</Foot>
    </>
  );
}

export function CoverageFileCard({ model, labels, className }: CardProps<CoverageFileCardModel>) {
  const m = useWords(labels);
  return (
    <div className={cn(css.card, tiered(model), className)} data-card="coverage-file" style={edge(model)}>
      <Name name={model.path ?? model.id} />
      <CoverageBody model={model} m={m} />
    </div>
  );
}

export function CoverageFolderCard({ model, labels, className }: CardProps<CoverageFolderCardModel>) {
  const m = useWords(labels);
  const number = countFormat(useLocale().locale);
  const { files, worst } = model;
  const path = model.path ?? model.id;
  const worstShare = fractionOf(worst);
  return (
    <div className={cn(css.card, tiered(model), className)} data-card="coverage-folder" style={edge(model)}>
      <Name name={/[/\\]$/.test(path) ? path : `${path}/`} />
      <CoverageBody model={model} m={m}>
        {files !== undefined && <Fact label={m.files}><data value={files} className={css.number}>{number.format(files)}</data></Fact>}
        {worst && (
          <Fact label={m.worst}>
            {worstShare !== undefined && <><Share fraction={worstShare} model={model} className={css.number} /><Dot /></>}
            <bdi dir="ltr" className={css.code}>{worst.path.slice(worst.path.lastIndexOf("/") + 1)}</bdi>
          </Fact>
        )}
      </CoverageBody>
    </div>
  );
}

const severities = {
  error: { icon: CircleAlert, ink: css.error },
  warning: { icon: TriangleAlert, ink: css.caution },
  note: { icon: Info, ink: css.muted },
};

export function FindingCard({ model, labels, className }: CardProps<FindingCardModel>) {
  const m = useWords(labels);
  const number = countFormat(useLocale().locale);
  const { severity, rule, tool, message, path, line, endLine, status, count } = model;
  const level = severity && severities[severity];
  const span = line === undefined ? undefined : endLine !== undefined && endLine > line ? `:${line}–${endLine}` : `:${line}`;
  return (
    <div className={cn(css.card, className)} data-card="finding">
      {(level || tool) && (
        <div className={css.head}>
          {level && <span className={cn(css.icon, level.ink)}><level.icon className={css.glyph} /></span>}
          {severity && <span className={cn(css.state, severity !== "note" && level?.ink)}>{m[severity]}</span>}
          {tool && <span className={css.aside}>{tool}</span>}
        </div>
      )}
      {rule && <bdi dir="ltr" className={css.title}>{rule}</bdi>}
      {message && <div className={css.prose}>{message}</div>}
      {(path || status || (count ?? 0) > 1) && (
        <dl className={cn(css.facts, css.section)}>
          {path && <Fact label={m.location}><span className={css.code}><SourcePath path={path} suffix={span} title="" /></span></Fact>}
          {status && <Fact label={m.state}>{m[status]}</Fact>}
          {count !== undefined && count > 1 && <Fact label={m.occurrences}><data value={count} className={css.number}>{number.format(count)}</data></Fact>}
        </dl>
      )}
      <Foot opens={model.opens}>{m.open}</Foot>
    </div>
  );
}

const taskMarks: Record<TaskState, CaseState> = {
  succeeded: "passed", failed: "failed", running: "running", queued: "pending", skipped: "skipped", canceled: "skipped",
};
const taskWords: Record<TaskState, keyof HoverCardLabels> = {
  succeeded: "succeeded", failed: "taskFailed", running: "taskRunning", queued: "queued", skipped: "taskSkipped", canceled: "canceled",
};

export function TaskCard({ model, labels, className }: CardProps<TaskCardModel>) {
  const m = useWords(labels);
  const number = countFormat(useLocale().locale);
  const { state, durationMs, waitMs, cache, artifact } = model;
  const after = model.after ?? [];
  const facts = durationMs !== undefined || waitMs !== undefined || after.length > 0 || cache || artifact;
  return (
    <div className={cn(css.card, className)} data-card="task">
      {state && (
        <div className={css.head}>
          <OutcomeMark state={taskMarks[state]} />
          <span className={cn(css.state, state === "failed" && css.caution)}>{m[taskWords[state]]}</span>
        </div>
      )}
      <bdi dir="ltr" className={css.title}>{model.name ?? model.id}</bdi>
      {facts && (
        <dl className={cn(css.facts, css.section)}>
          {durationMs !== undefined && <Fact label={m.duration}><Duration ms={durationMs} /></Fact>}
          {waitMs !== undefined && <Fact label={m.waited}><Duration ms={waitMs} /></Fact>}
          {after.length > 0 && (
            <Fact label={m.after}>
              <bdi dir="ltr" className={css.code}>{after.slice(0, 2).join(", ")}</bdi>
              {after.length > 2 && <span className={css.muted}> {formatMessage(m.moreRanges, { count: number.format(after.length - 2) })}</span>}
            </Fact>
          )}
          {cache && <Fact label={m.cache}>{cache === "hit" ? m.cacheHit : m.cacheMiss}</Fact>}
          {artifact && (
            <Fact label={m.output}>
              {artifact.bytes !== undefined && <><ByteSize bytes={artifact.bytes} /><Dot /></>}
              <bdi dir="ltr" className={css.code}>{artifact.name}</bdi>
            </Fact>
          )}
        </dl>
      )}
      <Foot opens={model.opens}>{m.open}</Foot>
    </div>
  );
}

/** The card for a model, by its kind. */
export function HoverCard({ model, labels, className }: CardProps<HoverCardModel>) {
  switch (model.kind) {
    case "test": return <TestCard model={model} labels={labels} className={className} />;
    case "test-group": return <TestGroupCard model={model} labels={labels} className={className} />;
    case "test-more": return <TestMoreCard model={model} labels={labels} className={className} />;
    case "coverage-file": return <CoverageFileCard model={model} labels={labels} className={className} />;
    case "coverage-folder": return <CoverageFolderCard model={model} labels={labels} className={className} />;
    case "finding": return <FindingCard model={model} labels={labels} className={className} />;
    case "task": return <TaskCard model={model} labels={labels} className={className} />;
    default: return null;
  }
}
