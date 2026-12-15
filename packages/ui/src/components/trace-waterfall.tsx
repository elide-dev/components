import { traceWaterfallClasses as css } from "../lib/styles/trace-waterfall";
import { useMemo, useState } from "react";
import { useMessages } from "../i18n/context";
import { chartColor } from "../lib/chart";
import { cn } from "../lib/utils";

export interface TraceSpan {
  id: string;
  parentId?: string;
  label: string;
  /** Offset from the start of the trace. */
  startMs: number;
  /** Omit for an unfinished span. Zero is an instantaneous event. */
  durationMs?: number;
  logIds: readonly string[];
}

export interface TraceWaterfallProps {
  /** End of the capture, including any unfinished work. */
  endMs: number;
  spans: readonly TraceSpan[];
  logs: readonly { id: string; message: string; href?: string }[];
  labels: Record<"start" | "duration" | "incomplete" | "logs" | "missing" | "zoom" | "reset" | "expand" | "collapse", string>;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}

function flatten(spans: readonly TraceSpan[], collapsed: Set<string>) {
  const children = new Map<string, TraceSpan[]>();
  const ids = new Set(spans.map(span => span.id));
  const roots: TraceSpan[] = [];
  for (const span of spans) {
    if (span.parentId === undefined || !ids.has(span.parentId)) roots.push(span);
    else {
      const group = children.get(span.parentId) ?? [];
      group.push(span);
      children.set(span.parentId, group);
    }
  }
  const stack = roots.reverse().map(span => ({ span, depth: 0 }));
  const rows = [];
  while (stack.length) {
    const { span, depth } = stack.pop()!;
    const group = children.get(span.id);
    rows.push({ span, depth, hasChildren: !!group });
    if (group && !collapsed.has(span.id)) {
      for (let i = group.length - 1; i >= 0; i--) stack.push({ span: group[i]!, depth: depth + 1 });
    }
  }
  return rows;
}

const button = css.button;

/** Intervals share one scale. Parentage and log correlation come only from IDs. */
export function TraceWaterfall({ endMs, spans, logs, labels, selectedId, onSelect, className }: TraceWaterfallProps) {
  const { common } = useMessages();
  const [local, setLocal] = useState<string>();
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const [zoom, setZoom] = useState<string>();
  const [detail, setDetail] = useState<string>();
  const active = selectedId === undefined ? local : selectedId;
  const rows = useMemo(() => flatten(spans, collapsed), [spans, collapsed]);
  const byId = useMemo(() => new Map(logs.map(log => [log.id, log])), [logs]);
  const target = spans.find(span => span.id === zoom);
  const start = target?.startMs ?? 0;
  const end = target?.durationMs ? start + target.durationMs : endMs;
  const position = (ms: number) => Math.max(0, Math.min(100, (ms - start) * 100 / (end - start || 1)));
  const layout = css.layout;

  return (
    <div className={cn(css.layoutContainerGrid, className)}>
      <div className={cn(layout, css.layoutStickyTop0)}>
        <button type="button" className={cn(button, css.justifySelfStart)} disabled={!target} onClick={() => setZoom(undefined)}>{labels.reset}</button>
        <div dir="ltr" className={css.layoutFlexJustifyBetween}>
          <span>{start + " ms"}</span>
          <span>{Number(((start + end) / 2).toPrecision(10)) + " ms"}</span>
          <span>{Number(end.toPrecision(10)) + " ms"}</span>
        </div>
      </div>
      <ol className={css.list}>
        {rows.map(({ span, depth, hasChildren }) => {
          const { id, label, logIds, startMs, durationMs } = span;
          const left = position(startMs);
          const right = position(durationMs === undefined ? endMs : startMs + durationMs);
          const selected = active === id;
          const closed = collapsed.has(id);
          const visible = startMs <= end && (durationMs === undefined || startMs + durationMs >= start);
          return (
            <li key={id} aria-level={depth + 1} className={css.py2}>
              <div className={cn(layout, css.itemsCenter)}>
                <div className={css.layoutFlexMinW0} style={{ paddingInlineStart: Math.min(depth * 12, 60) }}>
                  {hasChildren ? (
                    <button type="button" className={cn(button, css.minW9)} aria-expanded={!closed}
                      aria-label={`${closed ? labels.expand : labels.collapse} ${label}`} onClick={() => {
                        const next = new Set(collapsed);
                        if (closed) next.delete(id);
                        else next.add(id);
                        setCollapsed(next);
                      }}>{closed ? "+" : "−"}</button>
                  ) : <span aria-hidden className={css.label}>{depth ? "↳" : "·"}</span>}
                  <button type="button" aria-pressed={selected} className={css.action}
                    onClick={() => {
                      if (selectedId === undefined) setLocal(id);
                      setDetail(undefined);
                      onSelect?.(id);
                    }}>
                    <bdi className={css.fontSemibold}>{label}</bdi>
                    <span className={css.secondaryLabel}>
                      {labels.start}{" "}{startMs}{" ms · "}
                      {labels.duration}{" "}{durationMs === undefined ? labels.incomplete : durationMs + " ms"}
                    </span>
                  </button>
                </div>
                <div aria-hidden className={css.layoutRelativeH6}>
                  <div className={css.layoutAbsoluteInsetY0} />
                  {visible && <div className={cn(css.layoutAbsoluteInsetY1, selected && css.layoutRing1RingForeground,
                    durationMs === undefined && css.layoutBorder2BorderDashed)}
                    style={{ left: `min(${left}%, 100% - 2px)`, width: `${right - left}%`, backgroundColor: chartColor(undefined, depth) }} />}
                </div>
              </div>
              {selected && (
                <div className={css.layoutMt2Grid}>
                  <div className={css.layoutFlexFlexWrap}>
                    <bdi className={css.bdi}>{id}</bdi>
                    <button type="button" className={button} disabled={!durationMs || target === span} onClick={() => setZoom(id)}>{labels.zoom}</button>
                    <button type="button" className={button} aria-expanded={detail === id}
                      onClick={() => setDetail(detail === id ? undefined : id)}>
                      {detail === id ? common.close : labels.logs} ({logIds.length})
                    </button>
                  </div>
                  {detail === id && (
                    <ul className={css.listGridGap1}>
                      {!logIds.length && <li>{labels.missing}</li>}
                      {logIds.map(key => {
                        const log = byId.get(key);
                        return (
                          <li key={key} className={css.item}>
                            <bdi>{key}</bdi> · {log?.href ? <a href={log.href} className={css.underline}>{log.message}</a> : log?.message ?? labels.missing}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
