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
      for (let i = group.length - 1; i >= 0; i--) stack.push({ span: group[i], depth: depth + 1 });
    }
  }
  return rows;
}

const button = "min-h-9 cursor-pointer rounded-md border border-border px-2 hover:bg-muted disabled:opacity-50";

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
  const layout = "grid grid-cols-1 gap-2 @lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]";

  return (
    <div className={cn("@container grid min-w-0 grid-cols-1 gap-2 text-xs wrap-anywhere", className)}>
      <div className={cn(layout, "sticky top-0 z-10 items-center bg-card py-1")}>
        <button type="button" className={cn(button, "justify-self-start")} disabled={!target} onClick={() => setZoom(undefined)}>{labels.reset}</button>
        <div dir="ltr" className="flex justify-between gap-1 font-mono text-muted-foreground">
          <span>{start + " ms"}</span>
          <span>{Number(((start + end) / 2).toPrecision(10)) + " ms"}</span>
          <span>{Number(end.toPrecision(10)) + " ms"}</span>
        </div>
      </div>
      <ol className="divide-y divide-border">
        {rows.map(({ span, depth, hasChildren }) => {
          const { id, label, logIds, startMs, durationMs } = span;
          const left = position(startMs);
          const right = position(durationMs === undefined ? endMs : startMs + durationMs);
          const selected = active === id;
          const closed = collapsed.has(id);
          const visible = startMs <= end && (durationMs === undefined || startMs + durationMs >= start);
          return (
            <li key={id} aria-level={depth + 1} className="py-2">
              <div className={cn(layout, "items-center")}>
                <div className="flex min-w-0 items-center gap-1" style={{ paddingInlineStart: Math.min(depth * 12, 60) }}>
                  {hasChildren ? (
                    <button type="button" className={cn(button, "min-w-9")} aria-expanded={!closed}
                      aria-label={`${closed ? labels.expand : labels.collapse} ${label}`} onClick={() => {
                        const next = new Set(collapsed);
                        if (closed) next.delete(id);
                        else next.add(id);
                        setCollapsed(next);
                      }}>{closed ? "+" : "−"}</button>
                  ) : <span aria-hidden className="w-9 shrink-0 text-center text-muted-foreground">{depth ? "↳" : "·"}</span>}
                  <button type="button" aria-pressed={selected} className="min-w-0 cursor-pointer rounded-md p-1 text-start hover:bg-muted aria-pressed:bg-muted"
                    onClick={() => {
                      if (selectedId === undefined) setLocal(id);
                      setDetail(undefined);
                      onSelect?.(id);
                    }}>
                    <bdi className="font-semibold">{label}</bdi>
                    <span className="block text-muted-foreground">
                      {labels.start}{" "}{startMs}{" ms · "}
                      {labels.duration}{" "}{durationMs === undefined ? labels.incomplete : durationMs + " ms"}
                    </span>
                  </button>
                </div>
                <div aria-hidden className="relative h-6 overflow-hidden rounded bg-muted">
                  <div className="absolute inset-y-0 left-1/2 border-s border-border" />
                  {visible && <div className={cn("absolute inset-y-1 min-w-0.5 rounded-sm", selected && "ring-1 ring-foreground",
                    durationMs === undefined && "border-2 border-dashed border-foreground")}
                    style={{ left: `min(${left}%, 100% - 2px)`, width: `${right - left}%`, backgroundColor: chartColor(undefined, depth) }} />}
                </div>
              </div>
              {selected && (
                <div className="mt-2 grid gap-2 rounded-lg border border-border p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <bdi className="me-auto font-mono">{id}</bdi>
                    <button type="button" className={button} disabled={!durationMs || target === span} onClick={() => setZoom(id)}>{labels.zoom}</button>
                    <button type="button" className={button} aria-expanded={detail === id}
                      onClick={() => setDetail(detail === id ? undefined : id)}>
                      {detail === id ? common.close : labels.logs} ({logIds.length})
                    </button>
                  </div>
                  {detail === id && (
                    <ul className="grid gap-1 font-mono">
                      {!logIds.length && <li>{labels.missing}</li>}
                      {logIds.map(key => {
                        const log = byId.get(key);
                        return (
                          <li key={key} className="rounded bg-muted p-2">
                            <bdi>{key}</bdi> · {log?.href ? <a href={log.href} className="underline">{log.message}</a> : log?.message ?? labels.missing}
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
