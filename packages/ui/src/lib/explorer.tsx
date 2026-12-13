import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { cn } from "./utils";

export interface ExplorerLabels {
  search: string;
  tree: string;
  results: string;
  reveal: string;
  empty: string;
  missing: string;
}

export interface ExplorerItem {
  id: string;
  groups: readonly string[];
  label: string;
  kind?: string;
  stat?: string;
  disabled?: boolean;
  action?: boolean;
}

interface Node {
  key: string;
  label: string;
  parent?: string;
  depth: number;
  item?: ExplorerItem;
}

function groupKey(parts: readonly string[]) {
  return "\0group" + JSON.stringify(parts);
}

function tree(items: readonly ExplorerItem[], expanded: Set<string>) {
  const groups = new Map<string, Node[]>();
  const roots: Node[] = [];
  for (const item of items) {
    let parent = groupKey([]);
    let siblings = roots;
    item.groups.forEach((label, index) => {
      const key = groupKey(item.groups.slice(0, index + 1));
      let children = groups.get(key);
      if (!children) {
        children = [];
        groups.set(key, children);
        siblings.push({ key, parent, depth: index, label });
      }
      parent = key;
      siblings = children;
    });
    siblings.push({ item, key: item.id, label: item.label, parent, depth: item.groups.length });
  }
  const rows: Node[] = [];
  const stack = roots.reverse();
  while (stack.length) {
    const row = stack.pop()!;
    rows.push(row);
    if (!row.item && expanded.has(row.key)) {
      const children = groups.get(row.key) ?? [];
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
    }
  }
  return rows;
}

function ranked(items: readonly ExplorerItem[], query: string): Node[] {
  const q = query.trim().toLowerCase();
  const buckets: Node[][] = [[], [], [], []];
  for (const item of items) {
    if (item.action) continue;
    const label = item.label.toLowerCase();
    const score = label === q ? 0 : label.startsWith(q) ? 1 : label.includes(q) ? 2 :
      [...item.groups, item.label, item.kind].join("/").toLowerCase().includes(q) ? 3 : -1;
    if (score >= 0) buckets[score].push({ item, key: item.id, label: item.label, depth: 0 });
  }
  return buckets.flat();
}

export const control = "min-h-9 min-w-0 cursor-pointer rounded-md border border-border bg-card px-2 text-xs font-medium hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted disabled:opacity-50";
export const linkStyle = "text-primary-emphasis underline underline-offset-4";
export const panel = "grid min-w-0 grid-cols-1 gap-3 rounded-lg border border-border bg-card p-3 text-sm wrap-anywhere";

/** Tree expansion, search and keyboard focus are local. The parent owns the exact selected ID. */
export function Explorer({ items, labels, selectedId, onSelect }: {
  items: readonly ExplorerItem[];
  labels: ExplorerLabels;
  selectedId?: string | null;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const selected = items.find(item => item.id === selectedId);
  const [expanded, setExpanded] = useState(() => new Set(
    (selected?.groups ?? items[0]?.groups ?? []).map((_, i, parts) => groupKey(parts.slice(0, i + 1))),
  ));
  const [cursor, setCursor] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const focus = useRef(false);
  const nodes = useMemo(() => searching ? ranked(items, query) : tree(items, expanded), [items, searching, query, expanded]);
  const current = nodes.find(node => node.key === cursor) ??
    (searching ? nodes[0] : nodes.find(node => node.item && node.item === selected) ?? nodes[0]);
  useLayoutEffect(() => {
    if (focus.current) list.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    focus.current = false;
  });

  function reveal(item: ExplorerItem, depth = item.groups.length) {
    const next = new Set(expanded);
    for (let i = 1; i <= depth; i++) next.add(groupKey(item.groups.slice(0, i)));
    setExpanded(next);
    setSearching(false);
    setCursor(depth === item.groups.length ? item.id : groupKey(item.groups.slice(0, depth)));
    focus.current = true;
  }

  function toggle(key: string) {
    const next = new Set(expanded);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpanded(next);
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 text-xs wrap-anywhere">
      <div className="flex flex-wrap gap-1.5">
        <label className="flex min-w-0 flex-1 basis-44 items-center gap-2 rounded-md border border-border px-2">
          <Search size={14} aria-hidden />
          <input type="search" className="min-h-9 min-w-0 flex-1" aria-label={labels.search} placeholder={labels.search}
            value={query} onChange={event => { setCursor(undefined); setQuery(event.target.value); setSearching(!!event.target.value); }}
            onKeyDown={event => {
              if (!event.nativeEvent.isComposing && (event.key === "ArrowDown" || event.key === "Enter")) {
                event.preventDefault();
                list.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
              }
            }} />
        </label>
        <button type="button" className={control} aria-pressed={!searching} onClick={() => setSearching(false)}>{labels.tree}</button>
        <button type="button" className={control} aria-pressed={searching} onClick={() => setSearching(true)}>{labels.results}</button>
      </div>
      {selected ? (
        <div className="flex flex-wrap items-center gap-x-1 text-muted-foreground">
          {selected.groups.map((part, i) => (
            <span key={groupKey(selected.groups.slice(0, i + 1))}>
              <button type="button" className="cursor-pointer py-1 underline" onClick={() => reveal(selected, i + 1)}>{part}</button> /
            </span>
          ))}
          <bdi className="font-mono text-foreground">{selected.label}</bdi>
          <button type="button" className={cn(linkStyle, "ms-auto cursor-pointer py-2")} onClick={() => reveal(selected)}>{labels.reveal}</button>
        </div>
      ) : selectedId != null && <p role="status">{labels.missing} · <bdi>{selectedId}</bdi></p>}
      {!nodes.length ? <p role="status">{labels.empty}</p> : (
        <div role="tree" ref={list} aria-label={searching ? labels.results : labels.tree}
          className="max-h-80 overflow-y-auto rounded-lg border border-border p-1">
          {nodes.map((node, index) => {
            const { key, depth, item } = node;
            const open = expanded.has(key);
            return (
              <button type="button" role="treeitem" key={key} aria-level={depth + 1}
                aria-expanded={item ? undefined : open} aria-selected={item && !item.action ? item.id === selectedId : undefined}
                aria-disabled={item?.disabled} tabIndex={current === node ? 0 : -1}
                className="flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-md py-1.5 pe-2 text-start hover:bg-muted focus-visible:-outline-offset-2 aria-selected:bg-info-soft aria-disabled:cursor-default"
                style={{ paddingInlineStart: 8 + Math.min(48, depth * 14) }}
                onFocus={() => setCursor(key)}
                onClick={() => {
                  setCursor(key);
                  if (!item) toggle(key);
                  else if (!item.disabled) onSelect(item.id);
                }}
                onKeyDown={event => {
                  let next: number;
                  switch (event.key) {
                    case "ArrowDown": next = index + 1; break;
                    case "ArrowUp": next = index - 1; break;
                    case "Home": next = 0; break;
                    case "End": next = nodes.length - 1; break;
                    case "ArrowRight":
                      if (item) return;
                      if (!open) { toggle(key); next = index; }
                      else next = index + 1;
                      break;
                    case "ArrowLeft":
                      if (!item && open) { toggle(key); next = index; }
                      else next = nodes.findIndex(other => other.key === node.parent);
                      break;
                    default: return;
                  }
                  event.preventDefault();
                  (list.current?.children[next] as HTMLElement | undefined)?.focus();
                }}>
                {!item && <ChevronRight size={14} aria-hidden className={cn("shrink-0", open ? "rotate-90" : "rtl:rotate-180")} />}
                <span className={cn("min-w-0 flex-1", item ? "font-mono" : "font-semibold")}>
                  <bdi>{node.label}</bdi>
                  {searching && item && <bdi className="block text-muted-foreground">{item.groups.join(" / ")}</bdi>}
                </span>
                {item?.kind && <span className="w-20 text-muted-foreground">{item.kind}</span>}
                {(item?.kind || item?.stat) && <span className="w-10 text-end tabular-nums">{item.stat}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
