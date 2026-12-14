import { useMemo, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { chartColor, formatChartValue } from "../lib/chart";
import { control, linkStyle, panel } from "../lib/explorer";
import { cn } from "../lib/utils";

interface Link { label: string; href: string }
export interface ProfileFrame {
  id: string;
  name: string;
  source?: Link;
  span?: Link;
}

export interface ProfileSample {
  /** Root first, retaining repeated frame IDs for recursion. */
  stack: readonly string[];
  weight: number;
}

export interface ProfileFlameGraphProps {
  unit: string;
  frames: readonly ProfileFrame[];
  samples: readonly ProfileSample[];
  labels: Record<"total" | "frame" | "self" | "inclusive" | "unknown" | "callers" | "callees" | "zoom" | "reset" | "empty", string>;
  className?: string;
}

interface Branch {
  key: string;
  frame?: ProfileFrame;
  label: string;
  parent?: Branch;
  children: Map<string | null, Branch>;
  self: number;
  inclusive: number;
}

function aggregate(samples: readonly ProfileSample[], frames: readonly ProfileFrame[], unknown: string) {
  const dictionary = new Map(frames.map(frame => [frame.id, frame]));
  const root: Branch = { key: "", label: "", children: new Map(), self: 0, inclusive: 0 };
  const paths = new Map<string, Branch>();
  for (const { stack, weight } of samples) {
    if (!Number.isFinite(weight) || weight < 0) return;
    root.inclusive += weight;
    if (!Number.isFinite(root.inclusive)) return;
    let node = root;
    for (const id of stack.length ? stack : [null]) {
      let child = node.children.get(id);
      if (!child) {
        const frame = id === null ? undefined : dictionary.get(id);
        const key = node.key + "/" + JSON.stringify(id);
        child = { key, frame, label: frame?.name ?? (id === null ? unknown : unknown + " · " + id),
          parent: node === root ? undefined : node, self: 0, inclusive: 0, children: new Map() };
        node.children.set(id, child);
        paths.set(key, child);
      }
      child.inclusive += weight;
      node = child;
    }
    node.self += weight;
  }
  return { root, paths };
}

function rank(a: Branch, b: Branch) {
  return b.inclusive - a.inclusive || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}

function layout(root: Branch) {
  const stack = [{ node: root, offset: 0, level: root.key ? 0 : -1 }];
  const rows = [];
  let depth = 0;
  while (stack.length) {
    const { node, offset, level } = stack.pop()!;
    if (level >= 0) rows.push({ node, offset, level });
    depth = Math.max(depth, level);
    let start = offset;
    for (const child of [...node.children.values()].sort(rank)) {
      stack.push({ node: child, offset: start, level: level + 1 });
      start += child.inclusive;
    }
  }
  return { rows: rows.sort((a, b) => rank(a.node, b.node)), depth };
}

function callers(node: Branch) {
  const ancestors = [];
  for (let parent = node.parent; parent; parent = parent.parent) ancestors.push(parent);
  return ancestors.reverse();
}

/** Stack prefixes are distinct call sites. The horizontal axis is aggregate weight. */
export function ProfileFlameGraph({ unit, frames, samples, labels, className }: ProfileFlameGraphProps) {
  const { locale } = useLocale();
  const [selection, select] = useState("");
  const [zoom, setZoom] = useState("");
  const capture = useMemo(() => aggregate(samples, frames, labels.unknown), [samples, frames, labels.unknown]);
  const scope = capture?.paths.get(zoom) ?? capture?.root;
  const plot = useMemo(() => scope && layout(scope), [scope]);
  if (!capture || !scope || !plot || !capture.root.inclusive) return <p role="status">{capture ? labels.empty : labels.unknown}</p>;
  const current = capture.paths.get(selection) ?? plot.rows[0]?.node;
  const cost = (value: number) => formatChartValue(value, unit, locale);
  function jump(node: Branch) {
    if (!plot?.rows.some(row => row.node === node)) setZoom("");
    select(node.key);
  }
  const columns = "grid grid-cols-[minmax(0,1fr)_minmax(0,22%)_minmax(0,22%)] items-center gap-2 px-2 py-2 text-end";
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere tabular-nums", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <strong className="me-auto">{labels.total} · {cost(capture.root.inclusive)}</strong>
        <div className="flex gap-2">
          <button type="button" className={control} disabled={!current?.inclusive || current === scope}
            onClick={() => setZoom(current.key)}>{labels.zoom}</button>
          <button type="button" className={control} disabled={!scope.key} onClick={() => setZoom("")}>{labels.reset}</button>
        </div>
      </div>
      <div dir="ltr" className="relative overflow-hidden" style={{ height: (plot.depth + 1) * 30 }}>
        {plot.rows.map(({ node, offset, level }) => (
          <button type="button" key={node.key} tabIndex={-1} aria-pressed={node === current}
            className="absolute h-[30px] cursor-pointer truncate rounded-sm border border-card text-start font-mono aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-foreground"
            style={{ bottom: level * 30, left: offset / scope.inclusive * 100 + "%", width: node.inclusive / scope.inclusive * 100 + "%",
              backgroundColor: "color-mix(in oklab," + chartColor(node.frame ? undefined : "neutral", level) + " 22%,var(--card))" }}
            title={node.label + " · " + cost(node.inclusive)} onClick={() => select(node.key)}>
            <span className="px-1">{node.label}</span>
          </button>
        ))}
      </div>
      {current && <div className={cn(panel, "gap-1 text-xs")}>
        <div role="status" className="flex flex-wrap justify-between gap-1">
          <strong>{current.label}</strong>
          <span>{labels.inclusive} {cost(current.inclusive)} · {labels.self} {cost(current.self)}</span>
        </div>
        {([["callers", callers(current)], ["callees", [...current.children.values()].sort(rank)]] as const).map(([kind, nodes]) => (
          <div className="flex flex-wrap items-center gap-x-3" key={kind}>
            <span className="text-muted-foreground">{labels[kind]}</span>{!nodes.length && "—"}
            {nodes.map(node => <button key={node.key} type="button" className={cn(linkStyle, "min-h-8 cursor-pointer")}
              onClick={() => jump(node)}>{node.label} · {cost(node.inclusive)}</button>)}
          </div>
        ))}
        {[current.frame?.source, current.frame?.span].map(link => link &&
          <a key={link.href} className={cn(linkStyle, "py-2")} href={link.href}>{link.label}</a>)}
      </div>}
      <div className="rounded-lg border border-border">
        <div className={cn(columns, "font-medium text-muted-foreground")}>
          <span className="text-start">{labels.frame}</span><span>{labels.inclusive}</span><span>{labels.self}</span>
        </div>
        <div className="max-h-64 divide-y divide-border overflow-auto">
          {plot.rows.map(({ node }) => {
            const path = [...callers(node), node].map(part => part.label).join(" / ");
            return <button type="button" key={node.key}
              aria-pressed={node === current} className={cn(columns,
              "min-h-10 w-full cursor-pointer hover:bg-muted focus-visible:-outline-offset-2 aria-pressed:bg-info-soft")}
              onClick={() => select(node.key)}>
              <span className="text-start font-mono">{path}{" "}</span>
              <span>{cost(node.inclusive)}{" "}</span><span>{cost(node.self)}</span>
            </button>;
          })}
        </div>
      </div>
    </div>
  );
}
