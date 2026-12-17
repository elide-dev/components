import { explorerClasses as css } from "./styles/explorer";
import { memo, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Search } from "lucide-react";
import { QualifiedName } from "./qualified-name";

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
  /** A symbol for the kind, shown before the label in place of the kind's name (which stays for search and assistive tech). */
  glyph?: ReactNode;
  /** A short state to look at, such as "Unresolved", shown in caution ink. */
  note?: string | undefined;
  stat?: string | undefined;
  /** The stat is zero or empty: shown quieter. */
  statQuiet?: boolean | undefined;
  disabled?: boolean | undefined;
  action?: boolean;
}

interface Node {
  key: string;
  label: string;
  parent?: string | undefined;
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
    let parent: string | undefined;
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
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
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
    if (score >= 0) buckets[score]!.push({ item, key: item.id, label: item.label, depth: 0 });
  }
  return buckets.flat();
}

const revealClass = css.linkStyle + " " + css.actionMsAutoCursorPointer;
const itemLabel = css.labelMinW0Flex1 + " " + css.fontMono;
const groupLabel = css.labelMinW0Flex1 + " " + css.fontSemibold;
const symbolGroupLabel = css.labelMinW0Flex1 + " " + css.fontMono;

/** An item's glyph, label, its groups while searching, and its note, kind and stat columns. */
function ItemRow({ node, item, searching }: { node: Node; item: ExplorerItem; searching: boolean }) {
  return (
    <>
      {item.glyph ? <span className={css.glyph}>{item.glyph}</span> : null}
      <span className={itemLabel}>
        <bdi>{node.label}</bdi>
        {searching && <bdi className={css.bdiBlockTextMutedForeground}>{item.groups.join(" / ")}</bdi>}
      </span>
      {item.note ? <span className={css.note}>{item.note}</span> : null}
      {item.kind && !item.glyph && !item.note && <span className={css.labelW20TextMutedForeground}>{item.kind}</span>}
      {(item.kind || item.stat) && <span className={item.statQuiet ? css.labelW10TextEnd + " " + css.statZero : css.labelW10TextEnd}>{item.stat}</span>}
    </>
  );
}

// The tree owns the handlers. A cursor or selection move only changes the
// two affected rows, even when the host supplies a fresh onSelect callback.
const TreeRow = memo(function TreeRow({ node, index, open, selected, current, searching, symbols }: {
  node: Node;
  index: number;
  open: boolean;
  selected: boolean;
  current: boolean;
  searching: boolean;
  symbols: boolean;
}) {
  const { depth, item } = node;
  return (
    <button type="button" role="treeitem" data-index={index} aria-level={depth + 1}
      aria-expanded={item ? undefined : open} aria-selected={item && !item.action ? selected : undefined}
      aria-disabled={item?.disabled} tabIndex={current ? 0 : -1}
      className={css.actionFlexMinH9}
      style={{ paddingInlineStart: 8 + Math.min(48, depth * 14) }}>
      {!item && <ChevronRight size={14} aria-hidden className={css.shrink0 + " " + (open ? css.rotate90 : css.chevronRight)} />}
      {item ? <ItemRow node={node} item={item} searching={searching} /> : (
        <span className={symbols ? symbolGroupLabel : groupLabel}>
          {symbols ? <QualifiedName name={node.label} /> : <bdi>{node.label}</bdi>}
        </span>
      )}
    </button>
  );
});

function rowIndex(target: EventTarget) {
  return target instanceof Element ? Number(target.closest<HTMLElement>('[role="treeitem"]')?.dataset["index"]) : NaN;
}

/** Tree expansion, search and keyboard focus are local. The parent owns the exact selected ID. */
export function Explorer({ items, labels, selectedId, onSelect, symbols = false }: {
  items: readonly ExplorerItem[];
  /** Groups are code symbols (modules, packages, types): set them as code, highlighted like a signature. */
  symbols?: boolean;
  labels: ExplorerLabels;
  selectedId?: string | null | undefined;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const selected = useMemo(() => selectedId == null ? undefined : items.find(item => item.id === selectedId), [items, selectedId]);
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
    <div className={css.layout}>
      <div className={css.layoutFlexFlexWrap}>
        <label className={css.label}>
          <Search size={14} aria-hidden />
          <input type="search" className={css.input} aria-label={labels.search} placeholder={labels.search}
            value={query} onChange={event => { setCursor(undefined); setQuery(event.target.value); setSearching(!!event.target.value); }}
            onKeyDown={event => {
              if (!event.nativeEvent.isComposing && (event.key === "ArrowDown" || event.key === "Enter")) {
                event.preventDefault();
                list.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
              }
            }} />
        </label>
        <span className={css.segment}>
          <button type="button" className={css.control} aria-pressed={!searching} onClick={() => setSearching(false)}>{labels.tree}</button>
          <button type="button" className={css.control} aria-pressed={searching} onClick={() => setSearching(true)}>{labels.results}</button>
        </span>
      </div>
      {selected ? (
        <div className={css.layoutFlexFlexWrap2}>
          {selected.groups.map((part, i) => (
            <span key={groupKey(selected.groups.slice(0, i + 1))}>
              <button type="button" className={symbols ? css.action + " " + css.fontMono : css.action} onClick={() => reveal(selected, i + 1)}>{symbols ? <QualifiedName name={part} /> : part}</button> /
            </span>
          ))}
          <bdi className={css.bdi}>{selected.label}</bdi>
          <button type="button" className={revealClass} onClick={() => reveal(selected)}>{labels.reveal}</button>
        </div>
      ) : selectedId != null && <p role="status">{labels.missing} · <bdi>{selectedId}</bdi></p>}
      {!nodes.length ? <p role="status">{labels.empty}</p> : (
        <div role="tree" ref={list} aria-label={searching ? labels.results : labels.tree}
          className={css.layoutMaxH80OverflowYAuto}
          onFocus={event => {
            const node = nodes[rowIndex(event.target)];
            if (node) setCursor(node.key);
          }}
          onClick={event => {
            const node = nodes[rowIndex(event.target)];
            if (!node) return;
            setCursor(node.key);
            if (!node.item) toggle(node.key);
            else if (!node.item.disabled) onSelect(node.item.id);
          }}
          onKeyDown={event => {
            const index = rowIndex(event.target);
            const node = nodes[index];
            if (!node) return;
            const { key, item } = node;
            const open = expanded.has(key);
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
          {nodes.map((node, index) => (
            <TreeRow key={node.key} node={node} index={index} open={expanded.has(node.key)}
              selected={node.key === selectedId} current={current === node} searching={searching} symbols={symbols} />
          ))}
        </div>
      )}
    </div>
  );
}
