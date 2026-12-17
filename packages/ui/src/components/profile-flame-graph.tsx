import { profileFlameGraphClasses as css } from "../lib/styles/profile-flame-graph";
import { useMemo, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { formatChartValue } from "../lib/chart";
import { control, linkStyle } from "../lib/explorer-styles";
import { Measure } from "./measure";
import { cn } from "../lib/utils";
import { EmptyState } from "./empty-state";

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
  frame?: ProfileFrame | undefined;
  label: string;
  parent?: Branch | undefined;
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
  return b.inclusive - a.inclusive || a.key.localeCompare(b.key, "en");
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
/** Height of one stack level in pixels. */
const ROW = 24;

/** A frame's fill: the data color, deeper the larger its share of the hottest frame's own time. */
const heat = (share: number) => `color-mix(in oklab, var(--chart-primary) ${Math.round(10 + 55 * Math.min(1, Math.max(0, share || 0)))}%, var(--card))`;

export function ProfileFlameGraph({ unit, frames, samples, labels, className }: ProfileFlameGraphProps) {
  const { locale } = useLocale();
  const [selection, select] = useState("");
  const [zoom, setZoom] = useState("");
  const capture = useMemo(() => aggregate(samples, frames, labels.unknown), [samples, frames, labels.unknown]);
  const scope = capture?.paths.get(zoom) ?? capture?.root;
  const plot = useMemo(() => scope && layout(scope), [scope]);
  if (!capture || !scope || !plot || !capture.root.inclusive) return <EmptyState>{capture ? labels.empty : labels.unknown}</EmptyState>;
  const current = capture.paths.get(selection) ?? plot.rows[0]?.node;
  const hottest = Math.max(1e-9, ...plot.rows.map(row => row.node.self));
  const cost = (value: number) => formatChartValue(value, unit, locale);
  function jump(node: Branch) {
    if (!plot?.rows.some(row => row.node === node)) setZoom("");
    select(node.key);
  }
  const columns = css.columns;
  return (
    <div className={cn(css.layout, className)}>
      <div className={css.layoutFlexFlexWrap}>
        <span className={css.total}>{labels.total} · <Measure text={cost(capture.root.inclusive)} /></span>
        {/* One hue for every frame. Its depth of color is the frame's own time, so hot frames stand out. */}
        <span aria-hidden className={css.legend}><span className={css.ramp} />{labels.self}</span>
        <div className={css.layoutFlexGap2}>
          <button type="button" className={control} disabled={!current?.inclusive || current === scope}
            onClick={() => current && setZoom(current.key)}>{labels.zoom}</button>
          <button type="button" className={control} disabled={!scope.key} onClick={() => setZoom("")}>{labels.reset}</button>
        </div>
      </div>
      <div dir="ltr" className={css.viewport} style={{ height: (plot.depth + 1) * ROW }}>
        {plot.rows.map(({ node, offset, level }) => (
          <button type="button" key={node.key} tabIndex={-1} aria-pressed={node === current}
            className={cn(css.action, !node.frame && css.unknown)}
            style={{ bottom: level * ROW, left: offset / scope.inclusive * 100 + "%", width: node.inclusive / scope.inclusive * 100 + "%",
              backgroundColor: node.frame ? heat(node.self / hottest) : undefined }}
            title={node.label + " · " + cost(node.inclusive)} onClick={() => select(node.key)}>
            <span className={css.px1}>{node.label}</span>
          </button>
        ))}
      </div>
      {/* The selected frame reads as a caption of the graph, not a separate card. */}
      {current && <div className={css.readout}>
        <div role="status" className={css.layoutFlexFlexWrap2}>
          <strong className={css.frame}>{current.label}</strong>
          <span className={css.cost}>{labels.inclusive} <Measure text={cost(current.inclusive)} /> · {labels.self} <Measure text={cost(current.self)} /></span>
          {[current.frame?.source, current.frame?.span].map(link => link &&
            <a key={link.href} className={cn(linkStyle, css.source)} href={link.href}>{link.label}</a>)}
        </div>
        <div className={css.relations}>
        {([["callers", callers(current)], ["callees", [...current.children.values()].sort(rank)]] as const).map(([kind, nodes]) => (
          <div className={css.layoutFlexFlexWrap3} key={kind}>
            <span className={css.textMutedForeground}>{labels[kind]}</span>{!nodes.length && "—"}
            {nodes.map(node => <button key={node.key} type="button" className={cn(linkStyle, css.actionMinH8CursorPointer)}
              onClick={() => jump(node)}>{node.label} · <Measure text={cost(node.inclusive)} /></button>)}
          </div>
        ))}
        </div>
      </div>}
      <div className={css.layoutRoundedLgBorder}>
        <div className={cn(columns, css.secondaryHeading)}>
          <span className={css.textStart}>{labels.frame}</span><span>{labels.inclusive}</span><span>{labels.self}</span>
        </div>
        <div className={css.layoutMaxH64DivideY}>
          {plot.rows.map(({ node }) => {
            const path = [...callers(node), node].map(part => part.label).join(" / ");
            return <button type="button" key={node.key}
              aria-pressed={node === current} className={cn(columns,
              css.actionMinH10WFull)}
              onClick={() => select(node.key)}>
              <span className={css.label}>{path}{" "}</span>
              <span><Measure text={cost(node.inclusive)} />{" "}</span><span><Measure text={cost(node.self)} /></span>
            </button>;
          })}
        </div>
      </div>
    </div>
  );
}
