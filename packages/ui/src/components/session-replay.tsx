import { useMemo, useRef, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { control, panel } from "../lib/explorer";
import { cn } from "../lib/utils";
import { usePlayback } from "./use-playback";

type Kind = "call" | "partial" | "progress" | "result" | "error" | "message";
export interface SessionRecord {
  id: string;
  /** Nondecreasing elapsed milliseconds. Array order breaks ties. */
  atMs: number;
  kind: Kind;
  /** Unique to a recorded invocation, including retries. */
  callId?: string;
  text: string;
  source?: { path: string; revision: string; startLine: number; code: string };
}

export interface SessionReplayProps {
  /** Change for a different immutable recording. */
  sessionId: string;
  records: readonly SessionRecord[];
  labels: Record<Kind | "missingCall" | "missingResult" | "previous" | "next" | "failure" | "empty" | "transcript", string>;
  className?: string;
}

// Seeking includes all records at the requested time. A paused journal position can
// also address the empty prefix and individual entries sharing that timestamp.
function through(records: readonly SessionRecord[], seconds: number) {
  let low = 0;
  let high = records.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (records[mid].atMs / 1000 <= seconds) low = mid + 1;
    else high = mid;
  }
  return low;
}

interface Exchange {
  call?: SessionRecord;
  result?: SessionRecord;
  source?: SessionRecord["source"];
}

function transcript(records: readonly SessionRecord[], count: number) {
  const exchanges = new Map<string, Exchange>();
  const visible = records.slice(0, count);
  for (const item of visible) {
    if (!item.callId) continue;
    const exchange = exchanges.get(item.callId) ?? {};
    if (item.kind === "call" || item.kind === "partial") exchange.call = item;
    if (item.kind === "result" || item.kind === "error") exchange.result = item;
    if (item.source) exchange.source = item.source;
    exchanges.set(item.callId, exchange);
  }
  return { exchanges, visible };
}

/** The final transcript renders without JS. Only an explicit user action starts playback. */
export function SessionReplay(props: SessionReplayProps) {
  return <Recording key={props.sessionId} {...props} />;
}

const speeds = [0.01, 0.1, 0.5, 1, 2, 4];

function Recording({ records, labels, className }: SessionReplayProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const { locale } = useLocale();
  const time = useMemo(() => new Intl.NumberFormat(locale, { style: "unit", unit: "millisecond" }), [locale]);
  const endMs = records.at(-1)?.atMs ?? 0;
  const duration = endMs / 1000;
  const [state, playback] = usePlayback({ duration, time: duration, viewport });
  const [position, setPosition] = useState<number>();
  const count = position ?? through(records, state.time);
  const { exchanges, visible } = useMemo(() => transcript(records, count), [records, count]);
  const failure = records.findIndex(item => item.kind === "error");
  const current = visible.at(-1);
  const source = current?.source ?? (current?.callId && exchanges.get(current.callId)?.source);
  const m = useMessages().terminal;

  function step(to: number) {
    playback.pause();
    playback.seek((records[to - 1]?.atMs ?? 0) / 1000);
    setPosition(to);
  }

  return (
    <div ref={viewport} className={cn("grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere tabular-nums", className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={control} disabled={!duration} onClick={() => {
          setPosition(undefined);
          playback.toggle();
        }}>{state.playing ? m.pause : m.play}</button>
        <button type="button" className={control} disabled={!count} onClick={() => step(count - 1)}>{labels.previous}</button>
        <button type="button" className={control} disabled={count === records.length} onClick={() => step(count + 1)}>{labels.next}</button>
        <select className={control} value={state.speed} aria-label={formatMessage(m.speed, { speed: state.speed + "×" })}
          onChange={event => playback.setSpeed(Number(event.target.value))}>
          {speeds.map(speed => <option value={speed} key={speed}>{speed}×</option>)}
        </select>
        <button type="button" className={cn(control, "ms-auto")} disabled={failure < 0} onClick={() => step(failure + 1)}>{labels.failure}</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span>{time.format(Math.round(state.time * 1000))} / {time.format(endMs)}</span>
        <input type="range" className="min-h-6 min-w-20 flex-1 accent-primary" min={0} max={endMs} step="any"
          disabled={!duration} aria-label={m.seek} value={state.time * 1000} onChange={event => {
            playback.pause();
            setPosition(undefined);
            playback.seek(event.target.valueAsNumber / 1000);
          }} />
        <span>{count} / {records.length}</span>
      </div>
      {current && <div className={cn(panel, "gap-2 text-xs")}>
        <strong>{current.id} · {labels[current.kind]} {current.callId}</strong>
        <code dir="ltr" className="whitespace-pre-wrap">{current.text}</code>
        {source && <div className="grid gap-1 border-t border-border pt-2">
          <code>{source.path}@{source.revision} · {"L" + source.startLine}</code>
          <pre dir="ltr" className="rounded bg-muted p-2 whitespace-pre-wrap">{source.code}</pre>
        </div>}
      </div>}
      {!visible.length && <p>{labels.empty}</p>}
      <ol aria-label={labels.transcript} className="max-h-96 divide-y divide-border overflow-auto">
        {visible.map((item, index) => {
          const pair = item.callId ? exchanges.get(item.callId) : undefined;
          const call = item.kind === "call" || item.kind === "partial";
          const result = item.kind === "result" || item.kind === "error";
          return <li key={item.id}>
            <button type="button" className="grid min-h-10 w-full cursor-pointer grid-cols-1 gap-1 rounded-md p-2 text-start hover:bg-muted focus-visible:-outline-offset-2 aria-pressed:bg-info-soft"
              aria-pressed={item === current} onClick={() => step(index + 1)}>
              <span className="flex flex-wrap gap-x-2">
                <span className="text-muted-foreground">{time.format(item.atMs)}</span>
                <strong className={cn(item.kind === "error" && "text-danger-emphasis")}>{labels[item.kind]} {item.callId}</strong>
                <span className="ms-auto">{item.id}</span>
              </span>
              <code dir="ltr" className="whitespace-pre-wrap">{item.text}</code>
              {call && <span className="text-muted-foreground">{pair?.result ? "→ " + pair.result.id : labels.missingResult}</span>}
              {result && <span className="text-muted-foreground">{pair?.call ? "← " + pair.call.id : labels.missingCall}</span>}
            </button>
          </li>;
        })}
      </ol>
    </div>
  );
}
