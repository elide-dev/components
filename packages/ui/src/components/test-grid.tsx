import { SummaryNumber } from "./summary-number";
import { countFormat } from "../i18n/formatters";
import { testGridClasses as css } from "../lib/styles/test-grid";
import { packTests } from "@elide-dev/code-core/test-packing";
import { caseRank, testGroups, testPage, testViewer, updateTestViewer, type TestIntent } from "@elide-dev/code-core/test-report";
import type * as React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatMessage } from "../i18n/format";
import { useMessages } from "../i18n/context";
import { useLocale } from "../i18n/locale-context";
import { splitQualified } from "@elide-dev/code-core/stack-trace";
import { cn } from "../lib/utils";
import { useDisplayName } from "../lib/source-names";
import { mixesLanguages } from "@elide-dev/code-core/languages";
import { LanguageMark } from "./language-mark";
import { Measure } from "./measure";
import { outcomeCell, outcomeGlyphs, tints } from "../lib/outcome";
import { OutcomeMark } from "./test-outcome";
import { SourcePath } from "./source-path";

export type TestOutcome = "passed" | "failed" | "errored" | "skipped" | "unreported";

export interface TestResult {
  /** Unique observation key within this report, including mode and attempt if applicable. */
  id: string;
  label: string;
  outcome: TestOutcome;
  /** Optional formatted context, such as duration or shard. */
  detail?: string;
  /** Group adjacent rows under this label, repeating it at page boundaries. */
  group?: string;
  /** Not reached yet, as in a replay: drawn as an empty cell, not as a missing result. */
  pending?: boolean;
}

export interface TestGridProps {
  results: readonly TestResult[];
  label: string;
  /** Omit for local selection. Pass null to clear a controlled selection. */
  selectedId?: string | null;
  /** Start on a specific outcome when the report contains it. */
  initialFilter?: TestOutcome;
  onSelect?: (id: string) => void;
  /** "overview" packs a box of cells per group, worst groups first, for a whole run at a glance; "list" pages them. */
  layout?: "list" | "overview";
  /** In an overview, the cells a group asks for before it counts the rest. */
  groupCells?: number;
  /** In an overview, the height to stay within: passes are counted first, then trailing groups collapse into a tile. */
  maxHeight?: number;
  /**
   * In an overview, fill the rectangle the overview is given, width and height, exactly: cells take real sizes
   * between 12px and 24px, and what does not fit is counted. The host gives the overview a definite height.
   */
  fill?: boolean;
  /** In an overview, links a group's name and its count of the rest to where the host lists the whole group. */
  groupHref?: ((group: string) => string) | undefined;
  /** In an overview without links, opens a whole group in the host. */
  onGroup?: ((group: string) => void) | undefined;
  className?: string;
}

// Passing is green, a failed assertion amber and only an error, such as a
// crash, red. The word names the outcome; its ink repeats only the problems.
const inks: Record<TestOutcome, string> = {
  passed: css.quietInk, failed: css.failedInk, errored: css.erroredInk, skipped: css.quietInk, unreported: css.quietInk,
};
export function OutcomeBadge({ outcome }: { outcome: TestOutcome }) {
  const { testGrid } = useMessages();
  return (
    <span className={cn(css.outcomeBadgeLabel, inks[outcome])}>
      <OutcomeMark state={outcome} />{testGrid[outcome]}
    </span>
  );
}

/** A group label is usually a folder or suite path: its qualifier is shaded, never spaced. */
function GroupLabel({ group }: { group: string }) {
  if (/[/\\]/.test(group)) return <SourcePath path={group} className={css.group} />;
  const [qualifier, name] = splitQualified(group);
  return <bdi dir="ltr" className={css.group}><span className={css.qualifier}>{qualifier}</span>{name}</bdi>;
}

const control = css.control;

export function TestGrid({ layout = "list", ...props }: TestGridProps) {
  return layout === "overview" ? <TestGridOverview {...props} /> : <TestGridList {...props} />;
}

/** How much a result needs attention: what orders cells within a group and groups within the overview. */
const severity: Record<TestOutcome, number> = caseRank;
/** Cells a group draws before it counts the rest. */
const GROUP_CELLS = 48;
/**
 * The overview's geometry in pixels, which the packing reads and the styles draw: a 15px cell and 2px gap, a box's
 * 16px header and 4px under it, 6px padding inside a 1px border, and 6px between boxes. Keep these and
 * `styles/test-grid.json` in step, or boxes overlap.
 */
const GEOMETRY = { cell: 15, cellGap: 2, header: 20, padding: 6, border: 1, gap: 6 } as const;

interface OverviewGroup {
  group: string;
  /** Worst first: errors, failures, skips, unreported and pending, then passes, each in run order. */
  cells: TestResult[];
  problems: number;
  worst: TestOutcome;
}

const boxTones: Record<TestOutcome, string> = {
  errored: css.boxErrored, failed: css.boxFailed, unreported: css.boxQuiet, skipped: css.boxQuiet, passed: css.boxPassed,
};

/** Size of an element's content box as it changes, or null before it is measured. */
function useSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    // The width is applied a frame later: packing to it resizes what is observed, which in the same frame would be
    // a resize loop.
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSize(current =>
        current && current.width === Math.round(width) && current.height === Math.round(height) ? current
          : width ? { width: Math.round(width), height: Math.round(height) } : null));
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ref]);
  return size;
}

/** Snap a box's edges, not its size, to device pixels, so neighbouring boxes meet without a seam. */
function snapped(x: number, y: number, w: number, h: number): React.CSSProperties {
  const dpr = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const edge = (value: number) => Math.round(value * dpr) / dpr;
  const left = edge(x), top = edge(y);
  return { insetInlineStart: left, insetBlockStart: top, inlineSize: edge(x + w) - left, blockSize: edge(y + h) - top };
}

/** Below this width a tile of collapsed groups has no room for its words. */
const MORE_WORDS = 132;
const failed = (row: TestResult) => !row.pending && (row.outcome === "failed" || row.outcome === "errored");

/**
 * What a box's header has room for beside its mark and count: the language square and the name, the name alone, or,
 * where the name would be cut to a letter or two, the square alone with the name left to the box's hover card.
 */
function headFit(width: number, marked: boolean, counted: boolean): "both" | "name" | "mark" {
  const room = width - 2 * (GEOMETRY.border + GEOMETRY.padding) - (marked ? 18 : 0) - (counted ? 20 : 0);
  return room >= 78 ? "both" : room >= 42 ? "name" : "mark";
}

/** Packing order of a result: the packing draws problems, then unreported and pending results, then passes. */
const rank = (row: TestResult) => row.pending ? 3 : severity[row.outcome];

/**
 * Every result as a cell, in one box per group, packed into justified rows by `packTests`: boxes needing attention
 * lead, each takes the tone of its worst result with that result's glyph and count in its header, and draws its
 * worst cells first. What a box cannot draw is counted as a link to the whole group; groups that do not fit within
 * `maxHeight` collapse into one tile counting them. Arrow keys move between cells, up and down across boxes.
 */
function TestGridOverview({
  results, label, selectedId, onSelect, onGroup, groupHref, groupCells = GROUP_CELLS, maxHeight, fill, className,
}: Omit<TestGridProps, "layout">) {
  const { testGrid: m } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  const [localId, setLocalId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string>();
  const root = useRef<HTMLDivElement>(null);
  const measured = useSize(root);
  // Before it is measured, as on a server or in a test, the overview packs for a typical card.
  const width = measured?.width ?? 640;
  const height = fill && measured && measured.height > 0 ? measured.height : undefined;
  const previous = useRef<ReturnType<typeof packTests>>(undefined);
  const selected = selectedId === undefined ? localId : selectedId;
  const groups = useMemo(() => {
    const byGroup = new Map<string, OverviewGroup>();
    for (const row of results) {
      const group = row.group ?? "";
      const entry = byGroup.get(group) ?? { group, cells: [], problems: 0, worst: "passed" };
      entry.cells.push(row);
      if (!row.pending && row.outcome !== "passed") {
        entry.problems++;
        if (severity[row.outcome] < severity[entry.worst]) entry.worst = row.outcome;
      }
      byGroup.set(group, entry);
    }
    return [...byGroup.values()]
      .map(entry => ({ ...entry, cells: entry.cells.map((row, at) => [row, at] as const)
        .sort(([a, i], [b, j]) => rank(a) - rank(b) || i - j).map(([row]) => row) }))
      .sort((a, b) => severity[a.worst] - severity[b.worst] || a.group.localeCompare(b.group, locale));
  }, [results, locale]);
  const packing = useMemo(() => packTests(groups.map(entry => {
    const counts = { errored: 0, failed: 0, skipped: 0, other: 0, passed: 0 };
    for (const row of entry.cells) {
      if (row.pending || row.outcome === "unreported") counts.other++;
      else counts[row.outcome]++;
    }
    return { id: entry.group, label: entry.group, ...counts };
  }), {
    ...GEOMETRY, width, maxCells: groupCells, ordered: true,
    ...(height !== undefined ? { height, ...(previous.current ? { previous: previous.current } : {}) }
      : maxHeight === undefined ? {} : { maxHeight }),
  }), [groups, width, height, groupCells, maxHeight]);
  // A resize keeps the last shapes while they still fit, so the cells only stretch.
  useLayoutEffect(() => { previous.current = height === undefined ? undefined : packing; }, [height, packing]);
  const drawn = packing.boxes.map(box => groups[box.index]!.cells.slice(0, box.cells));
  const cells = drawn.flat();
  const active = cells.find(row => row.id === cursor) ?? cells.find(row => row.id === selected) ?? cells[0];
  const name = (row: TestResult) => [row.group, row.label, row.detail, m[row.outcome]].filter(Boolean).join(" · ");
  // A page's hover card layer draws the group, or its rest, from the card's key: `test-group:<group>`, or
  // `test-more:<cells drawn>:<group>`, the cells drawn being the group's first, worst first.
  const groupLink = (entry: OverviewGroup, children: React.ReactNode, card: string, className: string = css.groupLink, name?: string) => groupHref
    ? <a href={groupHref(entry.group)} className={className} data-eld-card={card} aria-label={name}>{children}</a>
    : onGroup
      ? <button type="button" className={className} data-eld-card={card} aria-label={name} onClick={() => onGroup(entry.group)}>{children}</button>
      : <span className={cn(className, css.groupText)} data-eld-card={card} aria-label={name}>{children}</span>;
  /** The cell a key moves to from `id`: along the cells, or up and down to the nearest cell in the next row. */
  function step(id: string, key: string, rtl: boolean): TestResult | undefined {
    const from = cells.findIndex(row => row.id === id);
    if (from < 0) return undefined;
    const along = rtl ? -1 : 1;
    if (key === "ArrowRight") return cells[from + along];
    if (key === "ArrowLeft") return cells[from - along];
    if (key === "Home") return cells[0];
    if (key === "End") return cells.at(-1);
    if (key !== "ArrowUp" && key !== "ArrowDown") return undefined;
    const at = packing.boxes.findIndex((_, b) => drawn[b]!.some(row => row.id === id));
    const box = packing.boxes[at]!;
    const k = drawn[at]!.findIndex(row => row.id === id);
    const column = k % box.columns, line = Math.floor(k / box.columns) + (key === "ArrowDown" ? 1 : -1);
    if (line >= 0 && line * box.columns < drawn[at]!.length) return drawn[at]![Math.min(line * box.columns + column, drawn[at]!.length - 1)];
    // Into the next or previous row of boxes, at the box under the cell.
    const row = packing.rows[box.row + (key === "ArrowDown" ? 1 : -1)];
    if (!row) return undefined;
    const x = box.x + GEOMETRY.border + GEOMETRY.padding + column * (GEOMETRY.cell + GEOMETRY.cellGap);
    let best = row.first;
    for (let b = row.first; b < row.first + row.count; b++) if (packing.boxes[b]!.x <= x) best = b;
    const target = packing.boxes[best]!, list = drawn[best]!;
    const col = Math.min(target.columns - 1, Math.max(0, Math.floor((x - target.x - GEOMETRY.border - GEOMETRY.padding) / (GEOMETRY.cell + GEOMETRY.cellGap))));
    const lines = Math.ceil(list.length / target.columns);
    const pick = key === "ArrowDown" ? col : (lines - 1) * target.columns + col;
    return list[Math.min(pick, list.length - 1)];
  }
  if (!results.length) return null;
  const mixed = mixesLanguages(groups.map(entry => entry.group));
  return (
    <div ref={root} className={cn(css.overview, fill && css.fill, className)}>
      <div role="toolbar" aria-label={label} className={css.boxes} style={{ blockSize: packing.height }}
        onKeyDown={event => {
          const id = (event.target as HTMLElement).dataset["id"];
          if (id === undefined) return;
          const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
          const to = step(id, event.key, rtl);
          if (!to) return;
          event.preventDefault();
          setCursor(to.id);
          event.currentTarget.querySelector<HTMLElement>(`[data-id="${CSS.escape(to.id)}"]`)?.focus();
        }}>
        {packing.boxes.map((box, b) => {
          const entry = groups[box.index]!;
          const shown = drawn[b]!;
          // Failures the box could not draw are the only ones its cells do not already count.
          const failing = entry.cells.filter(failed).length;
          const counted = failing > shown.filter(failed).length;
          // Without a language square to stand for it, a name is drawn however short.
          const fit = mixed ? headFit(box.w, entry.problems > 0, counted) : "name";
          return (
            <div key={entry.group} role="group" aria-label={entry.group || undefined} data-group={entry.group}
              className={cn(css.box, boxTones[entry.worst])}
              style={snapped(box.x, box.y, box.w, box.h)}>
              <div className={css.boxHead}>
                {entry.problems > 0 && <span aria-hidden className={cn(css.boxMark, inks[entry.worst])}>{outcomeGlyphs[entry.worst]}</span>}
                {fit === "both" && <GroupLanguage group={entry.group} />}
                {groupLink(entry, <GroupName group={entry.group} marked={fit === "mark"} />, `test-group:${entry.group}`)}
                {counted && <SummaryNumber className={cn(css.boxCount, inks[entry.worst])} value={failing} />}
              </div>
              <div data-eld-graphic="" className={css.cells} style={{
                gridTemplateColumns: `repeat(${box.columns}, ${box.cellW}px)`, gridAutoRows: `${box.cellH}px`,
                gap: packing.cellGap, fontSize: Math.max(8, Math.round(Math.min(box.cellW, box.cellH) * 0.66)),
              }}>
                {shown.map(row => (
                  <button type="button" key={row.id} data-id={row.id} aria-label={name(row)} data-eld-card={`test:${row.id}`}
                    aria-pressed={row.id === selected} tabIndex={row.id === active?.id ? 0 : -1}
                    className={cn(css.dot, row.pending ? css.pending : tints[row.outcome])}
                    onClick={() => {
                      if (selectedId === undefined) setLocalId(row.id);
                      setCursor(row.id);
                      onSelect?.(row.id);
                    }}>
                    <span aria-hidden>{row.pending ? "" : outcomeGlyphs[row.outcome]}</span>
                  </button>
                ))}
                {box.more && (
                  <span className={css.moreSlot} style={{ gridRow: box.more.row + 1, gridColumn: `${box.more.column + 1} / span ${box.more.span}` }}>
                    {/* Three cells' room holds a short count; its words are its name, its tally the hint. */}
                    {groupLink(entry, <>+<SummaryNumber value={box.more.count} embedded={!!(groupHref || onGroup)} /></>, `test-more:${box.cells}:${entry.group}`, css.more,
                      box.more.problems > 0
                        ? formatMessage(m.moreProblems, { count: number.format(box.more.problems), passed: number.format(box.more.count - box.more.problems) })
                        : formatMessage(m.more, { count: number.format(box.more.count) }))}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        {packing.more && (
          // Not an action: focus lets keyboard readers reach the tally and names in its hint.
          // oxlint-disable-next-line react-doctor/no-noninteractive-tabindex
          <div className={cn(css.box, css.boxMore, css.moreGroups)} tabIndex={0}
            title={[formatMessage(m.moreGroupsDetail, {
              tests: number.format(packing.more.tests), problems: number.format(packing.more.problems),
            }), ...packing.more.ids.slice(0, 12), ...(packing.more.ids.length > 12 ? ["…"] : [])].join("\n")}
            style={snapped(packing.more.x, packing.more.y, packing.more.w, packing.more.h)}>
            {/* A narrow tile counts the groups as a box counts its cells; its hint says the rest. */}
            <span className={css.moreGroupsText}>
              {packing.more.w < MORE_WORDS ? `+${number.format(packing.more.count)}` : formatMessage(m.moreGroups, { count: number.format(packing.more.count) })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/** A group's short name: a JVM class by its type, any other file by its name under the display rule. */
function GroupName({ group, marked }: { group: string; marked?: boolean }) {
  const { name, language } = useDisplayName(group);
  // Too narrow for a name worth reading: the language square stands for it, and the name stays the link's text.
  if (marked && language) return <><LanguageMark language={language} className={css.boxLanguage} /><span className={css.srOnly}>{name}</span></>;
  return <bdi className={css.groupName}>{name}</bdi>;
}

/** A group's language square, when the overview mixes languages. */
function GroupLanguage({ group }: { group: string }) {
  const { language } = useDisplayName(group);
  return language ? <LanguageMark language={language} className={css.boxLanguage} /> : null;
}

/** One ordered page drives both the packed overview and the exact list. */
function TestGridList({ results, label, selectedId, initialFilter, onSelect, className }: Omit<TestGridProps, "layout">) {
  const { testGrid: m, pageFooterNav } = useMessages();
  const { locale } = useLocale();
  const number = countFormat(locale);
  const groups = useMemo(() => testGroups(results), [results]);
  const [viewer, setViewer] = useState(() => testViewer(groups, initialFilter));
  const page = testPage(groups, viewer, selectedId);
  const { filters, selected, filtered, last, current, start, visible, active, hiddenIndex } = page;

  function dispatch(intent: TestIntent) {
    const change = updateTestViewer(viewer, page, intent);
    setViewer(change.viewer);
    if (change.select !== undefined) onSelect?.(change.select);
    return change.focus;
  }

  return (
    <div className={cn(css.layout, className)}>
      <div className={css.layoutFlexFlexWrap}>
        {filters.map(key => (
          <button key={key} type="button" className={control} aria-pressed={key === viewer.filter}
            onClick={() => dispatch({ kind: "filter", filter: key })}>
            {key !== "all" && <OutcomeMark state={key} className={css.label} />}
            <span>{m[key]}</span>{" "}<SummaryNumber value={groups[key].length} className={css.count} embedded />
          </button>
        ))}
      </div>
      {hiddenIndex >= 0 && (
        <button type="button" className={cn(control, css.action)}
          onClick={() => dispatch({ kind: "reveal" })}>
          {m.reveal} · <bdi>{[results[hiddenIndex]!.label, results[hiddenIndex]!.detail].filter(Boolean).join(" · ")}</bdi>
        </button>
      )}
      {last > 0 && (
        <div className={css.layoutFlexFlexWrap2}>
          <button type="button" className={control} disabled={current === 0}
            onClick={() => dispatch({ kind: "page", delta: -1 })}>{pageFooterNav.previous}</button>
          <span aria-live="polite">{number.format(start + 1)}–{number.format(start + visible.length)} / {number.format(filtered.length)}</span>
          <button type="button" className={control} disabled={current === last}
            onClick={() => dispatch({ kind: "page", delta: 1 })}>{pageFooterNav.next}</button>
        </div>
      )}
      {visible.length > 0 && (
        <div role="toolbar" aria-label={label} className={css.layoutFlexFlexWrap3}>
          {visible.map(({ id, label, outcome, detail }) => (
            <button type="button" key={id} aria-label={[label, detail, m[outcome]].filter(Boolean).join(" · ")} data-eld-card={`test:${id}`}
              aria-pressed={id === selected} tabIndex={id === active?.id ? 0 : -1}
              className={cn(outcomeCell(outcome), css.cell)}
              onClick={() => dispatch({ kind: "select", id })}
              onKeyDown={event => {
                const target = event.currentTarget;
                const step = getComputedStyle(target).direction === "rtl" ? -1 : 1;
                const to = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? (step === 1 ? -1 : 1)
                  : event.key === "Home" ? "first" : event.key === "End" ? "last" : undefined;
                if (to === undefined) return;
                event.preventDefault();
                const focus = dispatch({ kind: "move", from: id, to });
                const next = visible.findIndex(row => row.id === focus);
                if (next >= 0) (target.parentElement!.children[next] as HTMLButtonElement).focus();
              }}>
              {outcomeGlyphs[outcome]}
            </button>
          ))}
        </div>
      )}
      <ul aria-label={label} className={css.list}>
        {visible.map(({ id, label, outcome, detail, group }, index) => (
          <li key={id}>
            {group && group !== visible[index - 1]?.group && (
              <div className={css.groupRow}>
                <GroupLabel group={group} />
              </div>
            )}
            <button type="button" aria-pressed={id === selected} onClick={() => dispatch({ kind: "select", id })}
              className={css.actionFlexWFull}>
              <OutcomeBadge outcome={outcome} />
              <bdi className={cn(css.bdi, group ? css.bdiFontMonoTextXs : css.textSm)}>{label}</bdi>
              {detail && <bdi className={css.bdiMsAutoFontMono}><Measure text={detail} /></bdi>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
