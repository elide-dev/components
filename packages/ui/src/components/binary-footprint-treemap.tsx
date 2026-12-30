import { binaryFootprintTreemapClasses as css } from "../lib/styles/binary-footprint-treemap";
import { hierarchy, treemap, treemapBinary } from "d3-hierarchy";
import { useMemo, useRef, useState } from "react";
import { useMessages } from "../i18n/context";
import { useLocale } from "../i18n/locale-context";
import { chartColor } from "../lib/chart";
import { cn } from "../lib/utils";

const metrics = ["disk", "compressed", "transferred"] as const;
type Metric = typeof metrics[number];
type Sizes = Partial<Record<Metric, number>>;

export interface FootprintEntry {
  /** Unique slash-delimited leaf. Include a leaf for unattributed bytes. */
  path: string;
  /** An absent build means the leaf did not exist. An absent metric is unknown. */
  current?: Sizes;
  previous?: Sizes;
}

export interface BinaryFootprintTreemapProps {
  label: string;
  previousLabel?: string;
  entries: readonly FootprintEntry[];
  labels: Record<Metric | "unknown" | "added" | "removed", string>;
  selectedPath?: string | null;
  onSelect?: (path: string) => void;
  className?: string;
}

type Total = number | null | undefined;

function add(total: Total, sizes: Sizes | undefined, metric: Metric): Total {
  if (!sizes) return total;
  const value = sizes[metric];
  if (total === null || value === undefined || !Number.isSafeInteger(value) || value < 0) return null;
  const sum = (total ?? 0) + value;
  return Number.isSafeInteger(sum) ? sum : null;
}

interface Group {
  path: string;
  current: Total;
  previous: Total;
}

function breakdown(entries: readonly FootprintEntry[], prefix: string, metric: Metric) {
  const groups = new Map<string, Group>();
  const total: Group = { path: prefix, current: undefined, previous: undefined };
  for (const entry of entries) {
    if (!entry.path.startsWith(prefix)) continue;
    const slash = entry.path.indexOf("/", prefix.length);
    const path = slash < 0 ? entry.path : entry.path.slice(0, slash + 1);
    const group: Group = groups.get(path) ?? { path, current: undefined, previous: undefined };
    for (const side of ["current", "previous"] as const) {
      group[side] = add(group[side], entry[side], metric);
      total[side] = add(total[side], entry[side], metric);
    }
    groups.set(path, group);
  }
  const rows = [...groups.values()].sort((a, b) => (b.current ?? -1) - (a.current ?? -1));
  const root = hierarchy<Group>(total, node => node === total ? rows.filter(row => row.current) : null)
    .sum(node => node === total ? 0 : node.current!);
  const tiles = treemap<Group>().tile(treemapBinary).size([2, 1])(root).children ?? [];
  return { rows, total, tiles };
}

/** Exact byte totals are unavailable if any contributing leaf lacks the measurement. */
export function BinaryFootprintTreemap({ label, previousLabel, entries, labels, selectedPath, onSelect, className }: BinaryFootprintTreemapProps) {
  const { locale } = useLocale();
  const { breadcrumbs } = useMessages();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [choice, setMetric] = useState<Metric>("disk");
  const available = useMemo(() => metrics.filter(key => entries.some(entry =>
    entry.current?.[key] !== undefined || entry.previous?.[key] !== undefined)), [entries]);
  const metric = available.includes(choice) ? choice : available[0] ?? "disk";
  const [directory, setDirectory] = useState("");
  const [local, setLocal] = useState<string>();
  const trail = useRef<HTMLElement>(null);
  const prefix = directory && entries.some(entry => entry.path.startsWith(directory)) ? directory : "";
  const parts = prefix.split("/").filter(Boolean);
  const selected = selectedPath === undefined ? local : selectedPath;
  const { total, rows, tiles } = useMemo(() => breakdown(entries, prefix, metric), [entries, prefix, metric]);

  function open(path: string) {
    if (!path || path.endsWith("/")) {
      setDirectory(path);
      trail.current?.focus();
    } else {
      if (selectedPath === undefined) setLocal(path);
      onSelect?.(path);
    }
  }
  function bytes(value: Total) {
    return value == null ? labels.unknown : number.format(value) + " B";
  }
  function comparison({ previous, current }: Group) {
    if (current === undefined && previous !== undefined) return labels.removed;
    if (previous === undefined && current !== undefined) return labels.added;
    if (previous == null || current == null) return "";
    return (current > previous ? "+" : "") + bytes(current - previous);
  }

  function change(group: Group) {
    const delta = comparison(group);
    return [group.previous === undefined ? "" : previousLabel + " " + bytes(group.previous), delta].filter(Boolean).join(" · ");
  }

  return (
    <div className={cn(css.layout, className)}>
      {available.length > 1 && <div className={css.layoutFlexFlexWrap}>
        {available.map(key => <button type="button" key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}
          className={css.action}>{labels[key]}</button>)}
      </div>}
      <nav ref={trail} tabIndex={-1} aria-label={breadcrumbs.navLabel} className={css.nav}>
        {[label, ...parts].map((part, i) => {
          const path = parts.slice(0, i).join("/") + (i ? "/" : "");
          return (
            <span key={path}>
              {i > 0 && <span aria-hidden className={css.me2}>/</span>}
              {path === prefix ? <bdi aria-current="location" className={css.fontSemibold}>{part}</bdi>
                : <button type="button" className={css.textButton} onClick={() => open(path)}>{part}</button>}
            </span>
          );
        })}
      </nav>
      <div aria-live="polite" className={css.layoutFlexFlexWrap2}>
        <strong className={css.textLg}>{bytes(total.current)}</strong>
        {previousLabel && <span>{change(total)}</span>}
      </div>
      {tiles.length > 0 && (
        <div className={css.layoutRelativeH56}>
          {tiles.map(({ data, x0, x1, y0, y1 }, index) => {
            const name = data.path.slice(prefix.length);
            return (
              <button type="button" key={data.path} aria-label={name + " " + bytes(data.current)}
                aria-pressed={data.path.endsWith("/") ? undefined : selected === data.path}
                className={css.actionAbsoluteGrid}
                style={{ insetInlineStart: 50 * x0 + "%", top: 100 * y0 + "%", width: 50 * (x1 - x0) + "%", height: 100 * (y1 - y0) + "%",
                  backgroundColor: `color-mix(in oklab, ${chartColor(undefined, index)} 22%, var(--card))` }}
                onClick={() => open(data.path)}>
                <bdi className={css.bdi}>{name}</bdi>
                <span className={css.label}>{bytes(data.current)}</span>
              </button>
            );
          })}
        </div>
      )}
      <ul className={css.list}>
        {rows.map(row => (
          <li key={row.path}>
            <button type="button" aria-pressed={row.path.endsWith("/") ? undefined : selected === row.path}
              className={css.actionFlexMinH10}
              onClick={() => open(row.path)}>
              <bdi className={css.bdiMeAutoFontMono}>{row.path.slice(prefix.length)}</bdi>
              <span className={css.textEnd}>
                <strong>{row.current === undefined ? "—" : bytes(row.current)}</strong>
                {previousLabel && <span className={css.secondaryLabel}>
                  {change(row)}
                </span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
