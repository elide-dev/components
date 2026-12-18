import type * as React from "react";
import {
  frameLanguageLabels, frameRuns, parseStackTrace, remapTrace, splitQualified, traceFromElide, traceLanguages, traceText,
  type ElideExceptionSummary, type FrameLanguage, type ParsedTrace, type SourceMapV3, type StackFrame, type TraceException,
} from "@elide-dev/code-core/stack-trace";
import { Fragment, useMemo, useRef, useState } from "react";
import { stackTraceClasses as css } from "../lib/styles/stack-trace";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { cn, keyed } from "../lib/utils";
import { CopyButton } from "./copy-button";
import { SourcePath } from "./source-path";

export type { ElideExceptionSummary };

export interface StackTraceProps {
  /** The runtime's trace exactly as printed: JavaScript, Python, Ruby, JVM or Elide's tree form. */
  text?: string;
  /** Elide's structured exception. When present it is drawn instead of `text`. */
  exception?: ElideExceptionSummary;
  /** Path or package prefixes that are always the project's own code. */
  appPrefixes?: readonly string[];
  /**
   * Version 3 source maps as JSON text, keyed by the generated file's path as
   * the trace prints it. Mapped frames show and copy their original source.
   */
  sourceMaps?: Readonly<Record<string, string>>;
  className?: string;
  /**
   * "compact" draws each exception's headline, with its type by its own name, and folds its frames behind their
   * count until the reader opens them. Copying still yields the whole trace. Defaults to "full".
   */
  density?: "full" | "compact" | undefined;
  /** In a compact trace, draws the frames open, as for the one trace a host addresses. */
  expanded?: boolean | undefined;
  /** Shown under the first exception's headline, such as an expected and actual diff. */
  children?: React.ReactNode;
}

// Elide's own frames are tagged like a language, in the same code-like form as `ts` or `py`.
const hostTag = "elide";
// Source keywords, shown as the runtime printed them.
const keywords = { async: "async", new: "new" };
const languageNames: Record<FrameLanguage, string> = {
  js: "JavaScript", ts: "TypeScript", python: "Python", ruby: "Ruby", java: "Java", kotlin: "Kotlin", wasm: "WebAssembly",
};

// An assertion is a failure to look at (amber); anything thrown is an error (red).
const isAssertion = (type = "") => /Assert|Expect|ComparisonFailure|opentest4j/.test(type);

function Qualified({ name, className }: { name: string; className?: string }) {
  const [qualifier, leaf] = splitQualified(name);
  return <span className={className}>{qualifier && <span className={css.qualifier}>{qualifier}</span>}{leaf}</span>;
}

/** Parses the maps that are valid version 3 JSON and skips the rest: a broken map leaves its frames as printed. */
function readMaps(maps: Readonly<Record<string, string>>) {
  const out: Record<string, SourceMapV3> = {};
  for (const [file, json] of Object.entries(maps)) {
    try {
      const map = JSON.parse(json) as Partial<SourceMapV3>;
      if (map.version === 3 && Array.isArray(map.sources) && typeof map.mappings === "string") out[file] = map as SourceMapV3;
    } catch { /* skipped */ }
  }
  return out;
}

/** Every element that came from the original text names its lines, so a selection copies them verbatim. */
const lineAttr = (lines: Iterable<number>) => ({ "data-lines": [...lines].join(" ") });
const frameLines = (frame: StackFrame) => frame.lines ? Array.from({ length: frame.lines[1] - frame.lines[0] }, (_, n) => frame.lines![0] + n) : [];

/**
 * A stack trace parsed into frames: the project's own frames in full, library
 * and runtime frames folded, each language labelled when a trace spans more
 * than one. Copying a selection, or the whole trace, yields the runtime's own
 * text in its own order.
 */
export function StackTrace({ text = "", exception, appPrefixes, sourceMaps, className, density, expanded, children }: StackTraceProps) {
  const { stackTrace: m } = useMessages();
  const trace: ParsedTrace = useMemo(() => {
    const options = appPrefixes ? { appPrefixes } : {};
    if (exception) return traceFromElide(exception, options);
    const parsed = parseStackTrace(text, options);
    return sourceMaps ? remapTrace(parsed, readMaps(sourceMaps), options) : parsed;
  }, [text, exception, appPrefixes, sourceMaps]);
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const languages = traceLanguages(trace);
  // Only Elide crosses runtimes; a Node trace through .ts and .js files is still one runtime.
  const polyglot = trace.language === "elide" && languages.length > 1;
  const copy = <CopyButton value={trace.raw} label={m.copy} className={css.copy} />;

  function onCopy(event: React.ClipboardEvent<HTMLDivElement>) {
    const selection = getSelection();
    if (!selection || selection.isCollapsed || !root.current) return;
    const range = selection.getRangeAt(0);
    const lines: number[] = [];
    for (const node of root.current.querySelectorAll<HTMLElement>("[data-lines]")) {
      if (range.intersectsNode(node)) lines.push(...node.dataset["lines"]!.split(" ").filter(Boolean).map(Number));
    }
    if (!lines.length) return;
    event.clipboardData.setData("text/plain", traceText(trace, lines));
    event.preventDefault();
  }

  if (!trace.parsed) {
    return (
      <div ref={root} className={cn(css.root, className)}>
        <div className={css.headline}>{copy}</div>
        {children}
        <pre dir="ltr" className={css.raw}>{trace.raw}</pre>
      </div>
    );
  }

  const compact = density === "compact";
  let deepest = -1;
  trace.exceptions.forEach((item, index) => { if (item.relation === "cause" || item.relation === "context") deepest = index; });
  // Members of an AggregateError or exception group are numbered in the order printed.
  const memberNumbers = trace.exceptions.map((item, index) => item.relation === "member" ? trace.exceptions.slice(0, index + 1).filter(other => other.relation === "member").length : 0);
  const relationLabel = (item: TraceException, index: number) =>
    item.relation === "suppressed" ? m.suppressed : item.relation === "context" ? m.context
      : item.relation === "member" ? formatMessage(m.member, { n: String(memberNumbers[index]) }) : m.cause;
  return (
    <div ref={root} dir="ltr" data-code-tone="adaptive" className={cn(css.root, className)} onCopy={onCopy}>
      {keyed(trace.exceptions, item => `${item.relation ?? ""} ${item.type} ${item.message}`).map(({ item, key }, index) => (
        <Fragment key={key}>
          {index === 0 ? (
            <div className={css.headline} {...lineAttr(item.lines ?? [])}>
              {copy}
              <Headline exception={item} leaf={compact} />
            </div>
          ) : (
            <div className={css.chain} {...lineAttr(item.lines ?? [])}>
              <span className={css.relation}>{relationLabel(item, index)}</span>
              <span className={css.headline}><Headline exception={item} leaf={compact} /></span>
              {index === deepest && <span className={css.tag}>{m.rootCause}</span>}
            </div>
          )}
          {index === 0 && children}
          <Frames exception={item} id={String(index)} polyglot={polyglot} open={open} folded={compact && !expanded}
            toggle={key => setOpen(current => { const next = new Set(current); if (!next.delete(key)) next.add(key); return next; })} />
        </Fragment>
      ))}
    </div>
  );
}

function Headline({ exception, leaf }: { exception: TraceException; leaf?: boolean }) {
  const tone = isAssertion(exception.type) ? css.typeFailure : css.typeError;
  const name = exception.type ? splitQualified(exception.type)[1] : undefined;
  return (
    <>
      {exception.type && (leaf
        // The type by its own name; its package is its hint, focusable to be read without a pointer.
        ? <span className={tone} {...(name === exception.type ? {} : { title: exception.type, tabIndex: 0 })}>{name}</span>
        : <Qualified name={exception.type} className={tone} />)}
      {exception.type && exception.message !== undefined && ": "}
      {exception.message}
    </>
  );
}

type FrameEntry =
  | { kind: "frame"; key: string; frame: StackFrame; dim: boolean; edge: boolean }
  | { kind: "fold"; key: string; open: boolean; frames: readonly StackFrame[] };

/**
 * Frames in order, with runs of library and runtime frames folded unless
 * opened. An open run ends with the button that folds it again. In a polyglot
 * trace a frame marks an edge where the language changes from the frame shown
 * before it.
 */
function frameEntries(frames: readonly StackFrame[], id: string, open: ReadonlySet<string>, polyglot: boolean): FrameEntry[] {
  const out: FrameEntry[] = [];
  let index = 0;
  let previous: FrameLanguage | "host" | undefined;
  for (const [runIndex, run] of frameRuns(frames).entries()) {
    const key = `${id}:${runIndex}`;
    const foldable = run.origin !== "app" && run.frames.length >= 2;
    if (foldable && !open.has(key)) {
      index += run.frames.length;
      out.push({ kind: "fold", key, open: false, frames: run.frames });
      continue;
    }
    for (const frame of run.frames) {
      const language = frame.host ? "host" : frame.language;
      out.push({ kind: "frame", key: String(index++), frame, dim: run.origin !== "app", edge: polyglot && language !== previous });
      previous = language;
    }
    if (foldable) out.push({ kind: "fold", key, open: true, frames: run.frames });
  }
  return out;
}

/** The runtime's tag where a polyglot trace changes language, and an empty cell elsewhere. */
function LanguageTag({ frame, edge }: { frame: StackFrame; edge: boolean }) {
  const { stackTrace: m } = useMessages();
  if (edge && frame.host) return <span className={css.langHost} title={m.host}>{hostTag}</span>;
  if (edge && frame.language) return <span className={css.lang} title={languageNames[frame.language]}>{frameLanguageLabels[frame.language]}</span>;
  return <span />;
}

/** One frame: its name and location, and the source line under it when the trace has one. */
function FrameRow({ frame, dim, edge, first, polyglot }: { frame: StackFrame; dim: boolean; edge: boolean; first: boolean; polyglot: boolean }) {
  const rowClass = dim ? css.frameDim : edge && !first ? css.edge : css.frame;
  return (
    <>
      <div className={rowClass} {...lineAttr(frameLines(frame).slice(0, 1))}>
        {polyglot && <LanguageTag frame={frame} edge={edge} />}
        <FrameName frame={frame} />
        <FrameLocation frame={frame} />
      </div>
      {frame.source !== undefined && (
        <div className={polyglot ? css.sourcePolyglot : css.source} {...lineAttr(frameLines(frame).slice(1))}>
          <Source source={frame.source} mark={frame.mark} />
        </div>
      )}
    </>
  );
}

function Frames({ exception, id, polyglot, open, toggle, folded }: {
  exception: TraceException; id: string; polyglot: boolean; open: ReadonlySet<string>; toggle: (key: string) => void; folded: boolean;
}) {
  const { stackTrace: m } = useMessages();
  const all = `${id}:all`;
  const fold = polyglot ? css.foldPolyglot : css.fold;
  // Folded, the one row stands for every frame and the line that counts those shared with the trace above.
  if (folded && exception.frames.length && !open.has(all)) {
    const lines = [...exception.frames.flatMap(frameLines), ...(exception.omittedLine === undefined ? [] : [exception.omittedLine])];
    return (
      <div className={css.frames}>
        <button type="button" aria-expanded={false} className={css.fold} onClick={() => toggle(all)} {...lineAttr(lines)}>
          ▸ {formatMessage(m.frames, { count: exception.frames.length })}
        </button>
      </div>
    );
  }
  const out: React.ReactNode[] = frameEntries(exception.frames, id, open, polyglot).map(entry => entry.kind === "frame"
    ? <FrameRow key={entry.key} frame={entry.frame} dim={entry.dim} edge={entry.edge} first={entry.key === "0"} polyglot={polyglot} />
    : (
      <button key={entry.key} type="button" aria-expanded={entry.open} className={polyglot ? css.foldPolyglot : css.fold} onClick={() => toggle(entry.key)}
        {...(entry.open ? {} : lineAttr(entry.frames.flatMap(frameLines)))}>
        {entry.open ? <>▾ {m.fewer}</> : <>▸ {formatMessage(m.folded, { count: entry.frames.length })}</>}
      </button>
    ));
  if (exception.omitted) {
    out.push(
      <div key="omitted" className={css.omitted} {...lineAttr(exception.omittedLine === undefined ? [] : [exception.omittedLine])}>
        {formatMessage(m.shared, { count: exception.omitted })}
      </div>,
    );
  }
  if (folded && exception.frames.length) out.push(<button key="all" type="button" aria-expanded className={fold} onClick={() => toggle(all)}>▾ {m.fewer}</button>);
  return <div className={polyglot ? css.framesPolyglot : css.frames}>{out}</div>;
}

function FrameName({ frame }: { frame: StackFrame }) {
  const owner = frame.owner ? splitQualified(frame.owner) : null;
  return (
    <span className={css.fn} title={[frame.owner && `${frame.owner}${frame.separator ?? "."}`, frame.fn ?? "<anonymous>"].filter(Boolean).join("")}>
      {frame.async && <span className={css.modifier}>{keywords.async} </span>}
      {frame.construct && <span className={css.modifier}>{keywords.new} </span>}
      {frame.scope && <span className={css.modifier}>{frame.scope} </span>}
      {owner && <span className={css.owner}>{owner[0]}</span>}
      {owner && <>{owner[1]}{frame.separator ?? "."}</>}
      <span className={css.name}>{frame.fn ?? "<anonymous>"}</span>
    </span>
  );
}

function FrameLocation({ frame }: { frame: StackFrame }) {
  const { stackTrace: m } = useMessages();
  if (!frame.file) return <span className={css.at} />;
  const position = [frame.line, frame.column].filter(value => value !== undefined).join(":") + (frame.endColumn !== undefined ? `-${frame.endColumn}` : "");
  return (
    <span className={css.at} title={frame.generated
      ? `${frame.file}\n${formatMessage(m.generated, { location: [frame.generated.file, frame.generated.line, frame.generated.column].filter(part => part !== undefined).join(":") })}`
      : frame.file}>
      <SourcePath path={frame.file} />
      {position && <>:<span className={css.number}>{position}</span></>}
    </span>
  );
}

function Source({ source, mark }: { source: string; mark?: readonly [number, number] | undefined }) {
  if (!mark) return <>{source}</>;
  return <>{source.slice(0, mark[0])}<span className={css.mark}>{source.slice(mark[0], mark[1])}</span>{source.slice(mark[1])}</>;
}
