import { useLayoutEffect, useRef, useState } from "react";
import { control, linkStyle, panel } from "../lib/explorer";
import { cn } from "../lib/utils";
import { PackageCoordinate, type PackageCoordinateProps } from "./package-coordinate";

interface Link { label: string; href: string }

export interface DependencyNode {
  id: string;
  label: string;
  version: string;
  root?: boolean;
  coordinate?: PackageCoordinateProps;
}

export interface DependencyEdge {
  id: string;
  /** Consumer ID. The resolver, not the viewer, chooses the target. */
  from: string;
  to: string;
  requested: string;
  reason?: string;
  manifest?: Link;
  lock?: Link;
}

export interface DependencyPathViewerProps {
  nodes: readonly DependencyNode[];
  edges: readonly DependencyEdge[];
  labels: Record<"search" | "paths" | "direct" | "transitive" | "cycle" | "unknown" | "back" | "empty" |
    "requested" | "selected" | "root", string>;
  initialId?: string;
  className?: string;
}

// Keep expansion local to each path. A shared ancestor may occur on either branch.
// Initially expand a shortest route to a root, avoiding unbounded path enumeration.
function routes(nodes: ReadonlyMap<string, DependencyNode>, edges: readonly DependencyEdge[], id: string,
  expanded: ReadonlyMap<string, boolean>) {
  const parents = new Map<string, DependencyEdge[]>();
  for (const edge of edges) {
    const group = parents.get(edge.to) ?? [];
    group.push(edge);
    parents.set(edge.to, group);
  }
  const queue = [id];
  const via = new Map<string, DependencyEdge>();
  const path = new Set<string>();
  for (const node of queue) {
    if (nodes.get(node)?.root) {
      let key = node;
      while (via.has(key)) {
        const edge = via.get(key)!;
        path.add(edge.id);
        key = edge.to;
      }
      break;
    }
    for (const edge of parents.get(node) ?? []) {
      if (edge.from !== id && !via.has(edge.from)) {
        via.set(edge.from, edge);
        queue.push(edge.from);
      }
    }
  }
  const rows = [];
  const stack = [{ node: id, ancestors: new Set([id]), ids: [] as string[], route: true }];
  while (stack.length) {
    const branch = stack.pop()!;
    for (const edge of parents.get(branch.node) ?? []) {
      const ids = [...branch.ids, edge.id];
      const key = JSON.stringify(ids);
      const cycle = branch.ancestors.has(edge.from);
      const root = nodes.get(edge.from)?.root;
      const more = !cycle && !root && parents.has(edge.from);
      const route = branch.route && path.has(edge.id);
      const open = more && (expanded.get(key) ?? route);
      rows.push({ edge, key, cycle, more, open, depth: ids.length, ancestors: branch.ancestors });
      if (open) stack.push({ node: edge.from, ancestors: new Set(branch.ancestors).add(edge.from), ids, route });
    }
  }
  return rows;
}

export function DependencyPathViewer({ nodes, edges, labels, initialId, className }: DependencyPathViewerProps) {
  const [query, setQuery] = useState("");
  const [trail, setTrail] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(new Map<string, boolean>());
  const byId = new Map(nodes.map(node => [node.id, node]));
  const id = trail.at(-1) ?? initialId ?? nodes[0]?.id;
  const selected = byId.get(id);
  const rows = routes(byId, edges, id, expanded);
  const focus = useRef<string | undefined>(undefined);
  const origins = useRef<string[]>([]);
  const links = useRef(new Map<string, HTMLButtonElement>());
  function register(key: string) {
    return (button: HTMLButtonElement | null) => {
      if (button) links.current.set(key, button);
      else links.current.delete(key);
    };
  }
  useLayoutEffect(() => {
    if (focus.current) links.current.get(focus.current)?.focus();
    focus.current = undefined;
  }, [trail]);
  function visit(next: string, key: string) {
    if (next === id) return;
    origins.current.push(key);
    setTrail([...trail, next]);
  }
  const matches = nodes.filter(node => [node.label, node.version, node.coordinate?.purl, node.id]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-xs wrap-anywhere", className)}>
      <div className="flex gap-2">
        {!!trail.length && <button type="button" className={control} onClick={() => {
          focus.current = origins.current.pop();
          setTrail(trail.slice(0, -1));
        }}>{labels.back}</button>}
        <input type="search" className="min-h-9 min-w-0 flex-1 rounded-md border border-border px-3"
          aria-label={labels.search} placeholder={labels.search} value={query} onChange={event => setQuery(event.target.value)} />
      </div>
      <div className="max-h-36 overflow-auto rounded-lg border border-border">
        {!matches.length && <p className="p-2">{labels.empty}</p>}
        {matches.map(node => <button type="button" key={node.id} aria-pressed={id === node.id}
          className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 px-3 text-start hover:bg-muted focus-visible:-outline-offset-2 aria-pressed:bg-info-soft"
          ref={register("node:" + node.id)} onClick={() => visit(node.id, "node:" + node.id)}>
          <code>{node.label}</code><span>{node.root && labels.root + " · "}{node.version}</span>
        </button>)}
      </div>
      {selected?.coordinate ? <PackageCoordinate {...selected.coordinate} /> :
        <strong>{selected?.label ?? id} · {selected?.version ?? labels.unknown}</strong>}
      <strong>{labels.paths}</strong>
      {!rows.length && <p>{selected?.root ? labels.root : labels.empty}</p>}
      {rows.map(({ key, edge, depth, more, open, cycle, ancestors }) => {
        const consumer = byId.get(edge.from);
        return <div key={key} className={cn(panel, "gap-1 text-xs")} style={{ marginInlineStart: Math.min(depth - 1, 4) * 12 }}>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!consumer} className={cn(linkStyle, "min-h-9 cursor-pointer font-mono")}
              ref={register(key)} onClick={() => visit(edge.from, key)}>{consumer?.label ?? edge.from}</button>
            <span>{depth === 1 ? labels.direct : labels.transitive}</span>
            {consumer?.root && <strong>{labels.root}</strong>}
            {cycle && <strong className="text-warning-emphasis">{labels.cycle}</strong>}
            {more && <button type="button" aria-expanded={open} className={cn(control, "ms-auto")}
              onClick={() => setExpanded(new Map(expanded).set(key, !open))}>{labels.paths} {open ? "−" : "+"}</button>}
          </div>
          <code dir="ltr">→ {[...ancestors].reverse().map(parent => byId.get(parent)?.label ?? parent).join(" → ")}</code>
          <div>{labels.requested} <code>{edge.requested}</code> · {labels.selected} <code>{byId.get(edge.to)?.version ?? labels.unknown}</code></div>
          <div className="flex flex-wrap items-center gap-x-3">
            <span className="me-auto text-muted-foreground">{edge.reason ?? labels.unknown}</span>
            {[edge.manifest, edge.lock].map(link => link && <a key={link.href} className={cn(linkStyle, "py-2")} href={link.href}>{link.label}</a>)}
          </div>
        </div>;
      })}
    </div>
  );
}
