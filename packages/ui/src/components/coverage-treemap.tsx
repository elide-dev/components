import type * as React from "react";
import { countFormat } from "../i18n/formatters";
import { coverageTreemapClasses as css } from "../lib/styles/coverage-treemap";
import { activateCoverage, coverageReport, type CoverageViewer } from "@elide-dev/code-core/coverage";
import { hierarchy, treemap, treemapSquarify, type HierarchyRectangularNode } from "d3-hierarchy";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { coverageMark } from "../lib/coverage-color";
import { summarizeNumber, summarizePair } from "../lib/summary-number";
import { cn } from "../lib/utils";
import { useDisplayName } from "../lib/source-names";
import { languageOfPath, mixesLanguages } from "@elide-dev/code-core/languages";
import { LanguageMark } from "./language-mark";
import type { CoverageThresholds } from "./coverage-meter";
import { SourcePath } from "./source-path";
import { numberMessage } from "../lib/number-message";
import { SummaryNumber } from "./summary-number";

export type { CoverageFile } from "@elide-dev/code-core/coverage";
import type { CoverageFile } from "@elide-dev/code-core/coverage";

/**
 * Which labels the map draws. `auto` draws as many as the map's size allows: folder and
 * file labels on a large map, file labels on a medium one, boxes alone on a small one.
 */
export type CoverageTreemapLabels = "auto" | "all" | "files" | "none";

export interface CoverageTreemapProps {
  label: string;
  files: readonly CoverageFile[];
  selectedPath?: string | null;
  onSelect?: (path: string) => void;
  className?: string;
  /**
   * Where the color turns: below `low` it moves from red toward amber, and from `low` to
   * `high` from amber to green. `high` is the gate: the header reports pass or fail
   * against it and the legend marks it. Omit for 50% and 80%, with no gate.
   */
  thresholds?: CoverageThresholds | undefined;
  /** Which labels the map draws. Defaults to `auto`. */
  labels?: CoverageTreemapLabels | undefined;
  /** What tile area stands for: executable lines (default) or missed lines. */
  size?: "lines" | "missed" | undefined;
  /**
   * `full` (default) draws the header, map, ranked list and unmeasured files. `map` draws only a small map, for a
   * summary beside the figures: a tile selects its file rather than opening its folder.
   */
  variant?: "full" | "map" | undefined;
  /**
   * "compact" leaves the ranked list at what needs attention: files below the target, each with its bar and
   * percentage, and the rest folded behind their count. The missed count a bar draws is left to a host's card.
   * Defaults to "full".
   */
  density?: "full" | "compact" | undefined;
  /** A summary above already gives the report's percentage and counts, so the header leaves them out at the root. */
  summarized?: boolean | undefined;
  /** Whether a hovered or focused tile shows its detail over the list. A host with its own cards passes false. Defaults to true. */
  hoverDetail?: boolean | undefined;
  /** Which labelled tiles show a percentage: every one, or only those below the target. Defaults to "all". */
  tileValues?: "all" | "below" | undefined;
}

interface Node {
  path: string;
  covered: number;
  total: number;
  children?: Node[];
}

type Box = HierarchyRectangularNode<Node>;

const FILE_GAP = 2;
// Folders are set apart by twice the gap between files, at every label level.
const FOLDER_GAP = 2 * FILE_GAP;
const HEADER = 18;
const FALLBACK = { width: 640, height: 256 };
const DEFAULT_STOPS = { low: 0.5, high: 0.8 };

function labelsFor(labels: CoverageTreemapLabels, { width, height }: { width: number; height: number }) {
  if (labels !== "auto") return labels;
  if (width < 320 || height < 140) return "none";
  if (width < 520 || height < 220) return "files";
  return "all";
}

/**
 * Percentages round down, so no file reads as reaching a gate it misses, and only complete
 * coverage reads as 100%. One decimal throughout.
 */
function percentFormatter(locale: string) {
  const tenth = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const whole = new Intl.NumberFormat(locale, { style: "percent" });
  return (fraction: number) => fraction >= 1 ? whole.format(1) : tenth.format(Math.max(0, Math.floor(fraction * 1000 + 1e-9) / 1000));
}

/** A target as it was set: whole where it is whole, so 80% does not read as a measurement. */
const targetPercent = (locale: string, fraction: number) =>
  new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(fraction);

const coverage = coverageMark;

function useSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width && height) setSize(previous => previous?.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** Tile area represents executable lines, or missed lines. The list ranks all descendants by missed lines. */
/** Lays files out as tiles sized by lines or missed lines, grouped under their folders. */
function layoutTiles(report: ReturnType<typeof coverageReport>, files: readonly Node[], size: CoverageTreemapProps["size"],
  box: { width: number; height: number }, headers: boolean) {
  const groups: Node[] = report.groups.map(group => group.path.endsWith("/")
    ? { ...group, children: files.filter(row => row.path.startsWith(group.path)) }
    : group);
  const root = hierarchy<Node>({ path: report.prefix, covered: report.covered, total: report.total, children: groups })
    .sum(node => node.children ? 0 : size === "missed" ? node.total - node.covered : node.total)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return treemap<Node>().tile(treemapSquarify).size([box.width, box.height])
    .paddingInner(node => node.depth ? FILE_GAP : FOLDER_GAP)
    .paddingTop(node => node.depth === 1 && headers ? HEADER : 0)(root)
    .descendants().filter(node => node.depth > 0 && (node.value ?? 0) > 0);
}

/** The report's total coverage, its line counts, and the release gate when thresholds are set. */
function CoverageTotal({ summary, gate, high, stops, brief }: {
  summary: ReturnType<typeof coverageReport>["summary"]; gate: boolean | undefined; high: number; stops: { low: number; high: number };
  /** Leaves out the percentage and counts a summary above the map already gives. */
  brief: boolean;
}) {
  const m = useMessages();
  const t = m.coverageTreemap;
  const { locale } = useLocale();
  const number = countFormat(locale);
  const percent = percentFormatter(locale);
  return (
    <span className={css.total} aria-live="polite">
      {summary.kind === "value" ? <>
        {!brief && <>
          <span className={css.totalValue} style={coverage(summary.fraction, stops)}>{percent(summary.fraction)}</span>
          <span>· {summarizePair(summary.covered, summary.total, locale)
            ? <><SummaryNumber value={summary.covered} /> / <SummaryNumber value={summary.total} /></>
            : `${number.format(summary.covered)} / ${number.format(summary.total)}`}</span>
        </>}
        <span>{!brief && "· "}{numberMessage(t.missed, { count: summary.missed }, locale)}</span>
        {gate !== undefined && <span className={css.target}>· {formatMessage(t.target, { percent: targetPercent(locale, high) })}</span>}
      </> : m.coverageMeter[summary.kind]}
    </span>
  );
}

type Stops = { low: number; high: number };
type Ranks = { rank: ReadonlyMap<string, number>; count: number };
type Hover = (path: string) => Pick<React.DOMAttributes<HTMLElement>, "onPointerEnter" | "onPointerLeave" | "onFocus" | "onBlur">;

/** No hover detail: the host's own cards say what a tile holds. */
const still: Hover = () => ({});

const ratio = (node: Node) => node.covered / node.total;

/** The formatters and phrases every part of the treemap shares, with names relative to the open folder. */
function useCoverageText(prefix: string) {
  const m = useMessages();
  const t = m.coverageTreemap;
  const { locale } = useLocale();
  const number = countFormat(locale);
  const percent = percentFormatter(locale);
  return {
    m, t, number, percent,
    nameOf: (path: string) => path.slice(prefix.length),
    counts: (node: Node) => `${number.format(node.covered)} / ${number.format(node.total)}`,
    missedText: (node: Node) => formatMessage(t.missed, { count: number.format(node.total - node.covered) }),
  };
}

/** The map's tiles: folder headers when labels allow, and a button per file. */
function TreemapTiles({ nodes, box, mode, stops, prefix, selected, variant, ranks, open, hover, mapRef, values }: {
  nodes: Box[]; box: { width: number; height: number }; mode: CoverageTreemapLabels; stops: Stops; prefix: string;
  selected: string | null; variant: CoverageTreemapProps["variant"]; ranks: Ranks; open: (path: string) => void; hover: Hover;
  values: NonNullable<CoverageTreemapProps["tileValues"]>;
  mapRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { t, percent, nameOf, counts, missedText } = useCoverageText(prefix);
  const place = (node: Box) => ({
    insetInlineStart: `${(node.x0 / box.width) * 100}%`, top: `${(node.y0 / box.height) * 100}%`,
    width: `${((node.x1 - node.x0) / box.width) * 100}%`, height: `${((node.y1 - node.y0) / box.height) * 100}%`,
  });
  const describe = (node: Box) => {
    const name = nameOf(node.data.path);
    const place = ranks.rank.get(node.data.path);
    return [`${name} ${percent(ratio(node.data))}`, counts(node.data), missedText(node.data),
      ...(place ? [formatMessage(t.rank, { rank: place, count: ranks.count })] : [])].join(" · ");
  };
  // A folder label reads percentage first, as drawn, so its name starts the same way.
  const describeFolder = (node: Box) => [`${percent(ratio(node.data))} ${nameOf(node.data.path)}`, counts(node.data), missedText(node.data)].join(" · ");
  const mixed = mixesLanguages(nodes.filter(node => !node.children).map(node => node.data.path));
  return (
    <div ref={mapRef} data-eld-graphic="" className={css.map}>
      {nodes.map(node => {
        const folder = !!node.children;
        const fraction = ratio(node.data);
        if (folder) {
          if (mode !== "all") return null;
          return (
            <button type="button" key={node.data.path} data-folder={node.data.path} data-eld-card={`coverage-folder:${node.data.path}`} className={css.group} aria-label={describeFolder(node)}
              style={{ ...place(node), height: `${(HEADER - FILE_GAP) / box.height * 100}%` }}
              onClick={() => open(node.data.path)} {...hover(node.data.path)}>
              <span className={css.groupValue} style={coverage(fraction, stops)}>{percent(fraction)}</span>{" "}
              <bdi className={css.groupName}>{nameOf(node.data.path)}</bdi>
            </button>
          );
        }
        const parent = node.depth === 2 ? node.parent! : undefined;
        return (
          <button type="button" key={node.data.path} data-file={node.data.path} data-eld-card={`coverage-file:${node.data.path}`} aria-label={describe(node)}
            aria-pressed={selected === node.data.path} className={cn(css.tile, (mode === "none" || node.x1 - node.x0 < 16) && css.tileBare)} style={{ ...place(node), ...coverage(fraction, stops) }}
            onClick={event => open(event.shiftKey && parent ? parent.data.path : node.data.path)}
            onKeyDown={event => {
              // A click from the keyboard carries no modifier, so Shift+Enter is read here.
              if (event.key === "Enter" && event.shiftKey && parent) { event.preventDefault(); open(parent.data.path); }
            }} {...(variant === "map" ? {} : hover(node.data.path))}>
            {mode !== "none" && <>
              {/* The file name, which tells tiles apart; the folder is on the card and in the list. */}
              <TileName path={node.data.path} mixed={mixed} />{" "}
              {/* "below": a tile at its target is unremarkable, and says so by showing its name alone. */}
              {(values === "all" || fraction < stops.high) && <span className={css.tileValue}>{percent(fraction)}</span>}
            </>}
          </button>
        );
      })}
    </div>
  );
}

/** The folder trail: the label, then each folder down to the open one, which is not a link. */
function CoverageTrail({ label, prefix, trailRef, open }: {
  label: string; prefix: string; trailRef: React.RefObject<HTMLElement | null>; open: (path: string) => void;
}) {
  const m = useMessages();
  const parts = prefix.split("/").filter(Boolean);
  return (
    <nav ref={trailRef} tabIndex={-1} aria-label={m.breadcrumbs.navLabel} className={css.nav}>
      {[label, ...parts].map((part, i) => {
        const path = i ? parts.slice(0, i).join("/") + "/" : "";
        return (
          <span key={path} className={css.crumb}>
            {i > 0 && <span aria-hidden className={css.sep}>/ </span>}
            {path === prefix ? <bdi aria-current="location" className={css.current}>{part}</bdi> :
              <button type="button" className={css.action} onClick={() => open(path)}>{part}</button>}
          </span>
        );
      })}
    </nav>
  );
}

/** The colour scale from 0 to 100%, with a tick at the gate when thresholds are set. */
function CoverageLegend({ stops, gated }: { stops: Stops; gated: boolean }) {
  const { coverageTreemap: t } = useMessages();
  const { locale } = useLocale();
  const percent = percentFormatter(locale);
  return (
    <span dir="ltr" aria-hidden className={css.legend}>
      0
      <span className={css.scale}>
        {gated && <span className={css.tick} style={{ left: `${stops.high * 100}%` }} title={formatMessage(t.target, { percent: targetPercent(locale, stops.high) })} />}
      </span>
      {percent(1)}
    </span>
  );
}

type MeasuredRow = { path: string; covered: number; total: number; missed: number };

/** A tile's short name, and its language where the map mixes languages and the tile has room for the square. */
function TileName({ path, mixed }: { path: string; mixed: boolean }) {
  const { name, language } = useDisplayName(path);
  return <>
    <bdi className={cn(css.tileName, mixed && language && css.tileNameMarked)}>{name}</bdi>
    {/* Shown by its wrapper, whose display the mark's own class cannot override. */}
    {mixed && language && <span className={css.tileLanguage}><LanguageMark language={language} /></span>}
  </>;
}

/** Every measured file, ranked by missed lines on a scale shared by every row. */
/** Rows a compact list shows before it counts the rest, when no target says which need attention. */
const COMPACT_ROWS = 20;

function RankedList({ rows: all, selected, selectedRow, prefix, stops, open, compact, gated }: {
  rows: readonly MeasuredRow[]; selected: string | null; selectedRow: React.RefObject<HTMLLIElement | null>; prefix: string;
  stops: Stops; open: (path: string) => void; compact: boolean; gated: boolean;
}) {
  const { m, t, number, percent, nameOf } = useCoverageText(prefix);
  const { locale } = useLocale();
  const [unfolded, setUnfolded] = useState(false);
  const maxMissed = Math.max(1, ...all.map(row => row.missed));
  // Compact: files below the target lead, or the worst twenty where there is none; the rest fold behind their count.
  const leads = (row: MeasuredRow, index: number) => !compact || (gated ? row.covered / row.total < stops.high : index < COMPACT_ROWS);
  const lead = all.filter(leads), rest = all.filter((row, index) => !leads(row, index));
  const folded = rest.length > 1 && !unfolded && !rest.some(row => row.path === selected);
  const rows = folded ? lead : [...lead, ...rest];
  // A list that mixes languages marks a row where its language differs from the row above.
  const mixed = mixesLanguages(all.map(row => row.path));
  const languageOf = (index: number) => languageOfPath(rows[index]?.path ?? "");
  const fold = rest.length > 1 && (
    <li key="fold" className={css.foldRow}>
      <button type="button" aria-expanded={!folded} className={css.fold} onClick={() => setUnfolded(folded)}>
        <span aria-hidden>{folded ? "▸" : "▾"}</span>{" "}
        {!gated && "+"}<SummaryNumber value={rest.length} embedded />{gated && ` ≥ ${targetPercent(locale, stops.high)}`}
      </button>
    </li>
  );
  return (
    <ul className={compact ? css.listCompact : css.list} aria-label={t.ranked}>
      {rows.length > 0 && (
        <li aria-hidden className={css.listHead}>
          {compact
            ? <><span /><span>{m.coverageMeter.missed}</span><span className={css.hint}>{m.coverageMeter.covered}</span></>
            : <><span /><span /><span className={css.hint}>{m.coverageMeter.missed}</span><span className={css.hint}>{m.coverageMeter.covered}</span></>}
        </li>
      )}
      {rows.flatMap((row, index) => {
        const name = nameOf(row.path);
        const fraction = row.covered / row.total;
        // The row's file button covers the count, so it owns the exact hint.
        const missed = !compact && summarizeNumber(row.missed, locale)
          ? formatMessage(t.missed, { count: number.format(row.missed) }) : undefined;
        return [
          index === lead.length && fold,
          <li key={row.path} ref={selected === row.path ? selectedRow : undefined} aria-current={selected === row.path ? "true" : undefined}
            className={cn(css.row, css.mark)} style={coverage(fraction, stops)}>
            <span className={css.pathCell}>
              {mixed && languageOf(index) && languageOf(index) !== languageOf(index - 1)
                ? <LanguageMark language={languageOf(index)!} className={css.rowLanguage} />
                : mixed && <span aria-hidden className={css.rowLanguageSpace} />}
              <SourcePath path={name} className={css.path} />
            </span>
            {/* The track draws missed lines on a scale shared by every row, which a native meter cannot. */}
            {/* oxlint-disable-next-line react-doctor/prefer-tag-over-role */}
            <span className={css.track} role="meter" aria-label={row.path} aria-valuemin={0} aria-valuemax={row.total} aria-valuenow={row.covered}
              aria-valuetext={formatMessage(m.coverageMeter.value, { covered: number.format(row.covered), total: number.format(row.total), percent: percent(fraction) })}>
              {row.missed > 0 && <i className={css.fill} style={{ width: `${(row.missed / maxMissed) * 100}%` }} />}
            </span>
            {!compact && <SummaryNumber value={row.missed} className={css.count} embedded />}
            {/* Colour marks a shortfall; a file at or above the target reads as plain text. */}
            <span className={fraction >= stops.high ? css.percentMet : css.percent}>{percent(fraction)}</span>
            <button type="button" data-file={row.path} data-eld-card={`coverage-file:${row.path}`} data-eld-card-side="block" aria-label={row.path} aria-pressed={selected === row.path} className={css.rowAction}
              title={missed} data-eld-hint={missed}
              onClick={() => open(row.path)} />
          </li>,
        ];
      })}
      {folded && fold}
    </ul>
  );
}

/** Files with no coverage data, and files with no executable lines. */
function CoverageGaps({ rows, selected, prefix, open }: {
  rows: ReturnType<typeof coverageReport>["rows"]; selected: string | null; prefix: string; open: (path: string) => void;
}) {
  const m = useMessages();
  const unmeasured = (kind: "missing" | "empty") => rows.filter(row => row.measurement.kind === kind);
  const lines = ([["missing", css.gapUnavailable], ["empty", css.gapEmpty]] as const)
    .map(([kind, tone]) => [kind, tone, unmeasured(kind)] as const).filter(([, , list]) => list.length);
  if (!lines.length) return null;
  return (
    <div className={css.gaps}>
      {lines.map(([kind, tone, list]) => (
        <p key={kind} className={css.gap}>
          <span className={tone}>{m.coverageMeter[kind]}</span>
          {list.map(row => (
            <button type="button" key={row.path} className={css.gapFile} aria-pressed={selected === row.path}
              onClick={() => open(row.path)}><bdi>{row.path.slice(prefix.length)}</bdi></button>
          ))}
        </p>
      ))}
    </div>
  );
}

/** A folder's least covered file, or a file's folder, each in its coverage colour. */
function CardRelatives({ node, prefix, stops }: { node: Box; prefix: string; stops: Stops }) {
  const { t, percent, nameOf, missedText } = useCoverageText(prefix);
  const parent = node.depth === 2 ? node.parent! : undefined;
  const least = node.children?.reduce((a, b) => ratio(a.data) <= ratio(b.data) ? a : b);
  return (
    <>
      {least && least !== node && (
        <div className={css.cardLine}>
          {t.least} <bdi className={css.cardStrong}>{least.data.path.slice(node.data.path.length)}</bdi>{" "}
          <span className={cn(css.mark, css.percent)} style={coverage(ratio(least.data), stops)}>{percent(ratio(least.data))}</span>
        </div>
      )}
      {parent && (
        <div className={css.cardLine}>
          <bdi>{nameOf(parent.data.path)}</bdi>{" "}
          <span className={cn(css.mark, css.percent)} style={coverage(ratio(parent.data), stops)}>{percent(ratio(parent.data))}</span>
          {" · "}{missedText(parent.data)}
        </div>
      )}
    </>
  );
}

/** A tile's detail: the hover card over the list, or the selected file's pinned above it. */
function CoverageCard({ node, pinned = false, report, prefix, ranks, stops }: {
  node: Box; pinned?: boolean; report: ReturnType<typeof coverageReport>; prefix: string; ranks: Ranks; stops: Stops;
}) {
  const { t, number, percent, nameOf, counts, missedText } = useCoverageText(prefix);
  const folder = !!node.children;
  const fraction = ratio(node.data);
  const missed = node.data.total - node.data.covered;
  const totalMissed = report.total - report.covered;
  const parent = node.depth === 2 ? node.parent! : undefined;
  const name = nameOf(node.data.path);
  const folderLength = parent ? parent.data.path.length - prefix.length : folder ? name.length : 0;
  const place = ranks.rank.get(node.data.path);
  const ifCovered = report.total ? (report.covered + missed) / report.total : 1;
  return (
    <div aria-hidden={!pinned} data-coverage-detail={pinned ? node.data.path : undefined}
      className={cn(pinned ? css.detail : css.card, css.mark)} style={coverage(fraction, stops)}>
      <bdi className={css.cardPath}><span className={css.folder}>{name.slice(0, folderLength)}</span>{name.slice(folderLength)}</bdi>
      <div className={css.cardHead}>
        <span className={css.cardValue}>{percent(fraction)}</span>
        <span className={css.cardTrack}><i className={css.fill} style={{ width: `${fraction * 100}%` }} /></span>
      </div>
      <div className={css.cardLine}>
        <span className={css.cardStrong}>{counts(node.data)}</span>
        {" · "}{missedText(node.data)}
        {place ? <>{" · "}{formatMessage(t.rank, { rank: place, count: ranks.count })}</> : folder ? <>{" · "}{formatMessage(t.files, { count: number.format(node.children!.length) })}</> : null}
      </div>
      {missed > 0 && totalMissed > 0 && (
        <div className={css.cardLine}>
          {formatMessage(t.share, { percent: percent(missed / totalMissed) })}
          {" · "}{formatMessage(t.ifCovered, { percent: percent(ifCovered) })}
        </div>
      )}
      <CardRelatives node={node} prefix={prefix} stops={stops} />
      <div className={css.cardHint}>
        {folder ? `↵ ${t.open}` : `↵ ${t.select}`}{parent && ` · ⇧↵ ${t.open} ${nameOf(parent.data.path)}`}
      </div>
    </div>
  );
}

/** The hovered tile's card over the list, never over the map a reader is comparing tiles in; the selected file's stays above it. */
function CoverageDetail({ nodes, active, selected, report, ranks, stops }: {
  nodes: Box[]; active: string | null; selected: string | null; report: ReturnType<typeof coverageReport>; ranks: Ranks; stops: Stops;
}) {
  const activeNode = active ? nodes.find(node => node.data.path === active) : undefined;
  const selectedNode = selected ? nodes.find(node => node.data.path === selected) : undefined;
  const card = { report, prefix: report.prefix, ranks, stops };
  return (
    <>
      {activeNode && activeNode !== selectedNode && <CoverageCard node={activeNode} {...card} />}
      {selectedNode && <CoverageCard node={selectedNode} pinned {...card} />}
    </>
  );
}

export function CoverageTreemap({
  label, files, selectedPath, onSelect, className, thresholds, labels = "auto", size = "lines", variant = "full",
  density, summarized, hoverDetail = true, tileValues = "all",
}: CoverageTreemapProps) {
  const trail = useRef<HTMLElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const measured = useSize(mapRef);
  const box = measured ?? FALLBACK;
  const [viewer, setViewer] = useState<CoverageViewer>({ directory: "", localPath: null });
  const [active, setActive] = useState<string | null>(null);
  const selected = selectedPath === undefined ? viewer.localPath : selectedPath;
  const selectedRow = useRef<HTMLLIElement>(null);
  // A file chosen on the map is shown in the ranked list too.
  useEffect(() => { selectedRow.current?.scrollIntoView?.({ block: "nearest" }); }, [selected]);
  const report = useMemo(() => coverageReport(files, viewer.directory), [files, viewer.directory]);
  const { prefix, rows, summary } = report;
  const mode = labelsFor(labels, box);
  const stops = thresholds && thresholds.low <= thresholds.high ? thresholds : DEFAULT_STOPS;

  const measuredRows = useMemo(() => rows.flatMap(row => row.measurement.kind === "value" && row.measurement.total > 0
    ? [{ path: row.path, covered: row.measurement.covered, total: row.measurement.total, missed: row.measurement.missed }] : []), [rows]);
  const ranks = useMemo(() => ({ rank: new Map(measuredRows.map((row, i) => [row.path, i + 1])), count: measuredRows.length }), [measuredRows]);

  const nodes = useMemo(() => layoutTiles(report, measuredRows, size, box, mode === "all"),
    [report, measuredRows, size, box.width, box.height, mode]);

  function open(path: string) {
    if (variant === "map") {
      onSelect?.(path);
      return;
    }
    const change = activateCoverage(report, viewer, path, selectedPath !== undefined);
    if (!change) return;
    if (change.focus) trail.current?.focus();
    setViewer(change.viewer);
    setActive(null);
    if (change.select !== undefined) onSelect?.(change.select);
  }

  const hover: Hover = path => ({
    onPointerEnter: () => setActive(path), onPointerLeave: () => setActive(current => current === path ? null : current),
    onFocus: () => setActive(path), onBlur: () => setActive(current => current === path ? null : current),
  });

  const gate = thresholds && summary.kind === "value" ? summary.fraction >= stops.high : undefined;

  const map = nodes.length > 0 && (
    <TreemapTiles nodes={nodes} box={box} mode={mode} stops={stops} prefix={prefix} selected={selected} variant={variant}
      ranks={ranks} open={open} hover={hoverDetail ? hover : still} mapRef={mapRef} values={tileValues} />
  );
  const scale = { "--eld-coverage-low-at": stops.low, "--eld-coverage-high-at": stops.high } as React.CSSProperties;
  const escape = (event: React.KeyboardEvent) => { if (event.key === "Escape") setActive(null); };
  if (variant === "map") {
    return (
      <div role="group" aria-label={label} className={cn(css.root, css.mapOnly, className)} style={scale} onKeyDown={escape}>
        {map}
      </div>
    );
  }

  return (
    <div className={cn(css.root, className)} style={scale} onKeyDown={escape}>
      <div className={css.head}>
        <CoverageTrail label={label} prefix={prefix} trailRef={trail} open={open} />
        <CoverageTotal summary={summary} gate={gate} high={stops.high} stops={stops} brief={!!summarized && prefix === ""} />
        {nodes.length > 0 && <CoverageLegend stops={stops} gated={!!thresholds} />}
      </div>
      <div className={css.body}>
        {map}
        <div className={css.side}>
        <CoverageDetail nodes={nodes} active={active} selected={selected} report={report} ranks={ranks} stops={stops} />
        <RankedList rows={measuredRows} selected={selected} selectedRow={selectedRow} prefix={prefix} stops={stops} open={open}
          compact={density === "compact"} gated={!!thresholds} />
        </div>
      </div>
      <CoverageGaps rows={rows} selected={selected} prefix={prefix} open={open} />
    </div>
  );
}
