import type * as React from "react";
import { useDeferredValue, useMemo, useState } from "react";
import {
  outputLines, outputStreams, outputTail, outputText, type TestOutputChunk, type TestOutputLine, type TestOutputStream,
} from "@elide-dev/code-core/test-output";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { useLocale } from "../i18n/locale-context";
import { countFormat } from "../i18n/formatters";
import { testOutputClasses as css } from "../lib/styles/test-output";
import { tokenStyleToCss } from "../lib/token-style";
import { cn } from "../lib/utils";
import { renderAnsi, stripAnsi } from "../lib/vt";
import { CopyButton } from "./copy-button";

export type { TestOutputChunk, TestOutputStream };

export interface TestOutputProps {
  /** What the test wrote, in emission order. */
  output: readonly TestOutputChunk[];
  /** The complete log, relative to the page; linked wherever lines were left out, and from the toolbar. */
  href?: string | undefined;
  /** Draw only the last this many lines, without controls, and link `moreHref` for the rest: a glance in a list. */
  tail?: number | undefined;
  /** Where the whole output opens, for a tail. */
  moreHref?: string | undefined;
  className?: string | undefined;
}

type Filter = "all" | TestOutputStream;

const ESCAPE = "\x1b";

/** A line's text with its ANSI colours drawn; plain text stays a string. */
function Ansi({ text }: { text: string }) {
  if (!text.includes(ESCAPE)) return <>{text}</>;
  const tokens = renderAnsi(text)[0]?.tokens ?? [];
  return <>{tokens.map((token, i) => <span key={i} style={tokenStyleToCss(token.style)}>{token.text}</span>)}</>;
}

/** Plain text with every case-insensitive match of `query` marked. */
function Marked({ text, query }: { text: string; query: string }) {
  const lower = text.toLowerCase(), needle = query.toLowerCase();
  const parts: React.ReactNode[] = [];
  let from = 0;
  for (let at = lower.indexOf(needle); at >= 0; at = lower.indexOf(needle, at + needle.length)) {
    parts.push(text.slice(from, at), <mark key={at} className={css.match}>{text.slice(at, at + needle.length)}</mark>);
    from = at + needle.length;
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}

const marks: Record<TestOutputStream, string> = { stdout: css.markOut, stderr: css.markErr, log: css.markLog };
const time = (ms: number) => `+${(ms / 1000).toFixed(3)}`;

function Row({ line, timed, query, href, m }: {
  line: TestOutputLine; timed: boolean; query: string; href: string | undefined; m: ReturnType<typeof useMessages>["testOutput"];
}) {
  const number = countFormat(useLocale().locale);
  if (line.omitted) {
    return (
      <li className={css.omitted} data-omitted={line.omitted}>
        <span aria-hidden className={css.markOut} />
        <span className={css.omittedText}>
          … {formatMessage(m.omitted, { count: number.format(line.omitted) })}
          {href && <> · <a className={css.link} href={href}>{m.openLog}</a></>}
        </span>
      </li>
    );
  }
  const text = query ? <Marked text={stripAnsi(line.text)} query={query} /> : <Ansi text={line.text} />;
  return (
    <li className={line.stream === "stderr" ? css.rowErr : css.row} data-stream={line.stream}>
      <span className={marks[line.stream]} aria-label={line.stream === "stdout" ? undefined : m[line.stream]} role={line.stream === "stdout" ? undefined : "img"} />
      <span aria-hidden className={css.number}>{line.number}</span>
      {timed && <span className={css.time}>{line.atMs !== undefined ? time(line.atMs) : ""}</span>}
      {line.stream === "log" ? (
        <span className={css.text}>
          {line.level && <span className={css.level} data-level={line.level.toLowerCase()}>{line.level}</span>}
          {line.logger && <span className={css.logger}>{line.logger}</span>}
          {text}
        </span>
      ) : <span className={css.text}>{text}</span>}
    </li>
  );
}

/** The filter, search, wrap and copy controls over an output. */
function Toolbar({ streams, filter, onFilter, query, onQuery, wrap, onWrap, copy, matches, href, m }: {
  streams: readonly TestOutputStream[]; filter: Filter; onFilter: (filter: Filter) => void; query: string;
  onQuery: (query: string) => void; wrap: boolean; onWrap: (wrap: boolean) => void; copy: string;
  matches: number | undefined; href: string | undefined; m: ReturnType<typeof useMessages>["testOutput"];
}) {
  const number = countFormat(useLocale().locale);
  return (
    <div className={css.toolbar}>
      {streams.length > 1 && (
        <div role="group" aria-label={m.streams} className={css.segments}>
          {(["all", ...streams] as const).map(key => (
            <button key={key} type="button" aria-pressed={filter === key} className={css.segment} onClick={() => onFilter(key)}>
              {m[key]}
            </button>
          ))}
        </div>
      )}
      <input type="search" className={css.search} placeholder={m.search} aria-label={m.search} value={query}
        onChange={event => onQuery(event.currentTarget.value)} />
      {matches !== undefined && <span role="status" className={css.count}>{formatMessage(m.matches, { count: number.format(matches) })}</span>}
      <span className={css.spacer} />
      <button type="button" aria-pressed={wrap} className={css.segment} onClick={() => onWrap(!wrap)}>{m.wrap}</button>
      <CopyButton value={copy} label={m.copyAll} className={css.segment} />
      {href && <a className={css.link} href={href}>{m.openLog}</a>}
    </div>
  );
}

/**
 * A test's output: stdout, stderr and log records in the order it wrote them, each line marked by its stream and
 * numbered as in the complete log, with ANSI colours drawn. Filter by stream, search, wrap and copy; where an
 * embedded copy left lines out, a marker says how many and links the complete log. With `tail`, the last few lines
 * alone, for a glance in a list.
 */
export function TestOutput({ output, href, tail, moreHref, className }: TestOutputProps) {
  const { testOutput: m } = useMessages();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [wrap, setWrap] = useState(true);
  const query = useDeferredValue(search.trim());
  const lines = useMemo(() => tail ? outputTail(output, tail) : outputLines(output), [output, tail]);
  const streams = useMemo(() => outputStreams(output), [output]);
  if (!lines.length) return <p className={cn(css.empty, className)}>{m.empty}</p>;
  const timed = !tail && lines.some(line => line.atMs !== undefined);
  const shown = lines.filter(line => (filter === "all" || line.omitted || line.stream === filter)
    && (!query || (!line.omitted && stripAnsi(line.text).toLowerCase().includes(query.toLowerCase()))));
  return (
    <div className={cn(css.layout, className)}>
      {!tail && (
        <Toolbar streams={streams} filter={filter} onFilter={setFilter} query={search} onQuery={setSearch} wrap={wrap}
          onWrap={setWrap} copy={outputText(lines, stripAnsi)} matches={query ? shown.length : undefined} href={href} m={m} />
      )}
      <ol className={cn(css.lines, wrap ? css.wrap : css.nowrap)} aria-label={m.output}>
        {shown.map(line => <Row key={line.number} line={line} timed={timed} query={query} href={href} m={m} />)}
      </ol>
      {tail && moreHref && <a className={css.more} href={moreHref}>{m.openFull}</a>}
    </div>
  );
}
