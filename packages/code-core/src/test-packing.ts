/**
 * Packs a test run's groups, one box of fixed-size cells per test file or class, into a rectangle of a given width.
 *
 * Three tilings were weighed. Cells are discrete squares and a box carries fixed chrome, so none is a continuous
 * treemap: a box of n cells may take any columns x rows that holds them.
 *
 * - Squarified treemap over cell counts. Fills the rectangle, but it sorts by size, which puts the largest group
 *   first where the failing ones belong, and a tile's sides are not multiples of a cell: rounding each to whole
 *   cells leaves a ragged remainder in every tile. One count changing moves every tile after it in both axes.
 * - Guillotine split, halving the ordered list by weight. Keeps order and fills the rectangle, but it needs the
 *   height up front, where here the height is the result, and a cut near the root moves when any count below it
 *   changes, so a live run reshuffles from the top.
 * - Shelves: rows of boxes in priority order, each row one cell-row count tall and justified to the full width.
 *
 * This is the shelf packing. Rows are broken greedily from the top rather than by a whole-list optimum, as
 * Knuth-Plass would: a row reads only the groups it holds and the few after it that it tried, so a count that
 * changes late in the list never moves an earlier row, and the boxes needing attention stay put at the top left.
 * Each row tries every cell-row count and keeps the one that draws the most wanted cells per pixel of height,
 * which weighs a box's fixed chrome against the empty slots a tall row leaves in a small box. Width left over in a
 * row becomes whole columns, given first to boxes that are summarising cells and then in proportion to width; the
 * few pixels under one column are spread as slack inside the boxes, so a full row's boxes span the width exactly.
 *
 * Cost is O(n log n) for the order and O(n * rows * boxes-per-row) for the rows, both factors bounded by the
 * options and the width, not by n; test counts only enter as sums. Waste is the empty slots of the columns added
 * to justify a row and of boxes smaller than their row, and the unfilled end of the last row.
 */

export const testPackingOutcomes = ["errored", "failed", "skipped", "other", "passed"] as const;
export type TestPackingOutcome = typeof testPackingOutcomes[number];
export type TestPackingCounts = Record<TestPackingOutcome, number>;

export interface TestPackingGroup extends TestPackingCounts {
  /** Unique within the run. */
  id: string;
  /** Orders groups of one severity. */
  label: string;
}

export interface TestPackingOptions {
  /** Width to fill, in pixels. Below one box of one cell the box overflows it. */
  width: number;
  /** Height to stay within. Passes are summarised first, then trailing groups collapse into one tile. */
  maxHeight?: number;
  /** Side of a cell and the gap between two cells. */
  cell?: number;
  cellGap?: number;
  /** Height of a box's header, with the space under it. */
  header?: number;
  /** Padding and border on each side of a box, and the gap between two boxes. */
  padding?: number;
  border?: number;
  gap?: number;
  /** Fewest columns in a box, so that its header stays legible. */
  minColumns?: number;
  /** Most cell rows in a box. */
  maxRows?: number;
  /** Cells a box asks for before it summarises the rest. Problems give way only to other problems. */
  maxCells?: number;
  /** Cell positions the count of summarised cells takes at the end of a box's last row. */
  moreSpan?: number;
  /** Groups are already in priority order: keep it. */
  ordered?: boolean;
}

export interface PackedBox {
  id: string;
  /** Position in the groups given. */
  index: number;
  /** Index into the packing's rows. */
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
  columns: number;
  rows: number;
  /** Cells drawn, worst first: the sum of `drawn`. */
  cells: number;
  drawn: TestPackingCounts;
  /** The count of cells not drawn, and the cell positions it takes in the last row. */
  more: { count: number; problems: number; column: number; row: number; span: number } | null;
}

export interface PackedRow {
  /** First box in the packing's boxes, and how many follow it in this row. */
  first: number;
  count: number;
  y: number;
  h: number;
  cellRows: number;
  /** The boxes, with any tile of collapsed groups, span the width exactly. */
  full: boolean;
}

export interface PackedMoreGroups {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Groups collapsed: those after the boxes, in priority order. */
  count: number;
  ids: string[];
  tests: number;
  problems: number;
}

export interface TestPacking {
  width: number;
  height: number;
  /** In priority order, which is reading order: row by row from the top, along each row from the start. */
  boxes: PackedBox[];
  rows: PackedRow[];
  more: PackedMoreGroups | null;
}

const severityOf = (group: TestPackingCounts) => testPackingOutcomes.findIndex(outcome => group[outcome] > 0);

/** Worst outcome first, then by label: the order boxes are read in. */
export function testPackingOrder<T extends TestPackingGroup>(groups: readonly T[]): T[] {
  const rank = (group: T) => {
    const severity = severityOf(group);
    return severity < 0 ? testPackingOutcomes.length : severity;
  };
  return groups.map((group, index) => ({ group, index, rank: rank(group) }))
    .sort((a, b) => a.rank - b.rank || (a.group.label < b.group.label ? -1 : a.group.label > b.group.label ? 1 : a.index - b.index))
    .map(entry => entry.group);
}

const whole = (value: number | undefined, fallback: number, least: number) =>
  value === undefined || Number.isNaN(value) ? fallback : Math.max(least, value === Infinity ? value : Math.floor(value));

export function packTests(groups: readonly TestPackingGroup[], options: TestPackingOptions): TestPacking {
  const W = whole(options.width, 0, 0);
  const H = options.maxHeight === undefined ? Infinity : whole(options.maxHeight, Infinity, 0);
  const cell = whole(options.cell, 15, 1), g = whole(options.cellGap, 2, 0), G = whole(options.gap, 6, 0);
  const inset = 2 * (whole(options.padding, 6, 0) + whole(options.border, 1, 0));
  const X = inset, Y = inset + whole(options.header, 20, 0), p = cell + g;
  const maxRows = Math.min(64, whole(options.maxRows, 6, 1)), maxCells = whole(options.maxCells, 48, 1);
  const moreSpan = whole(options.moreSpan, 3, 1);
  const minCols = Math.max(whole(options.minColumns, 4, 1), moreSpan);
  const columnsIn = (width: number) => Math.floor((width - X + g) / p);
  const heightOf = (rows: number) => Y + rows * p - g;

  const index = new Map(groups.map((group, at) => [group, at]));
  const order = options.ordered ? groups : testPackingOrder(groups);
  const n = order.length;
  const count = (value: number) => Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  const total = new Float64Array(n), problems = new Float64Array(n), want = new Float64Array(n), cols = new Int32Array(n);
  let mostPassed = 0;
  for (let j = 0; j < n; j++) {
    const group = order[j]!;
    const passed = count(group.passed);
    problems[j] = count(group.errored) + count(group.failed) + count(group.skipped) + count(group.other);
    total[j] = problems[j]! + passed;
    mostPassed = Math.max(mostPassed, passed);
  }

  /** Slots each box asks for when it may draw `passCap` passes: its cells, and a count of the rest if any. */
  const ask = (passCap: number) => {
    for (let j = 0; j < n; j++) {
      const all = total[j]!, bad = problems[j]!;
      let cells = Math.min(maxCells, bad + Math.min(all - bad, passCap));
      // The count of the rest takes its slots from passes, never from problems.
      if (cells < all && cells + moreSpan > maxCells) cells = Math.max(Math.min(bad, maxCells), maxCells - moreSpan);
      want[j] = cells < all ? cells + moreSpan : cells;
    }
  };

  // A row's shape at one cell-row count: its boxes' columns are left in `cols`.
  let shapeCount = 0, shapeFilled = 0, shapeSlack = 0;
  const shape = (start: number, rows: number, avail: number, justify: boolean) => {
    const most = Math.max(1, columnsIn(avail)), least = Math.min(minCols, most);
    let used = 0, k = 0;
    for (let j = start; j < n; j++) {
      let columns = Math.max(least, Math.ceil(want[j]! / rows));
      if (!k) columns = Math.min(columns, most);
      const next = used + (k ? G : 0) + X + columns * p - g;
      if (k && next > avail) break;
      cols[j] = columns;
      used = next;
      k++;
    }
    const end = start + k;
    let free = Math.max(0, avail - used);
    if (justify || end < n) {
      let extra = Math.floor(free / p);
      free -= extra * p;
      // Boxes summarising cells take the spare columns first, to draw more of them.
      let need = 0;
      for (let j = start; j < end; j++) need += Math.max(0, Math.ceil(total[j]! / rows) - cols[j]!);
      if (need > 0 && extra > 0) {
        const share = Math.min(extra, need);
        let given = 0;
        for (let j = start; j < end; j++) {
          const short = Math.max(0, Math.ceil(total[j]! / rows) - cols[j]!);
          const add = Math.floor(share * short / need);
          cols[j] = cols[j]! + add;
          given += add;
        }
        for (let j = start; j < end && given < share; j++) {
          if (Math.ceil(total[j]! / rows) > cols[j]!) cols[j] = cols[j]! + 1, given++;
        }
        extra -= share;
      }
      if (extra > 0) {
        let sum = 0, given = 0;
        for (let j = start; j < end; j++) sum += cols[j]!;
        for (let j = start; j < end; j++) {
          const add = Math.floor(extra * cols[j]! / sum);
          cols[j] = cols[j]! + add;
          given += add;
        }
        for (let j = start; given < extra; j++, given++) cols[j] = cols[j]! + 1;
      }
    } else free = 0;
    let filled = 0;
    for (let j = start; j < end; j++) filled += Math.min(want[j]!, cols[j]! * rows);
    shapeCount = k, shapeFilled = filled, shapeSlack = free;
  };

  /** The cell-row count that draws the most wanted slots per pixel of height; then more boxes, then fewer rows. */
  const best = (start: number, limit: number, avail: number, justify: boolean) => {
    const most = Math.max(1, columnsIn(avail));
    const from = Math.min(limit, Math.max(1, Math.ceil(want[start]! / most)));
    let rows = from, filled = -1, k = 0, height = 1;
    for (let r = from; r <= limit; r++) {
      shape(start, r, avail, justify);
      const h = heightOf(r) + G;
      const better = shapeFilled * height - filled * h || shapeCount * height - k * h;
      if (filled < 0 || better > 0) rows = r, filled = shapeFilled, k = shapeCount, height = h;
    }
    return rows;
  };

  const layout = (passCap: number, capped: boolean): TestPacking => {
    ask(passCap);
    const boxes: PackedBox[] = [], rows: PackedRow[] = [];
    let more: PackedMoreGroups | null = null;
    let y = 0, bottom = 0, i = 0;
    const emit = (cellRows: number, full: boolean) => {
      const k = shapeCount, h = heightOf(cellRows);
      let x = 0;
      for (let j = i; j < i + k; j++) {
        const group = order[j]!, columns = cols[j]!, capacity = columns * cellRows, all = total[j]!;
        const slack = full ? Math.floor(shapeSlack / k) + (j - i < shapeSlack % k ? 1 : 0) : 0;
        const w = Math.min(W, X + columns * p - g) + slack;
        const span = Math.min(moreSpan, columns);
        const cells = all <= capacity ? all : Math.max(0, capacity - span);
        const drawn = { errored: 0, failed: 0, skipped: 0, other: 0, passed: 0 };
        let left = cells;
        for (const outcome of testPackingOutcomes) left -= drawn[outcome] = Math.min(left, count(group[outcome]));
        boxes.push({
          id: group.id, index: index.get(group)!, row: rows.length, x, y, w, h, columns, rows: cellRows, cells, drawn,
          more: cells < all ? {
            count: all - cells, problems: Math.max(0, problems[j]! - cells), column: columns - span, row: cellRows - 1, span,
          } : null,
        });
        x += w + G;
      }
      rows.push({ first: boxes.length - k, count: k, y, h, cellRows, full });
      i += k;
      bottom = y + h;
      y = bottom + G;
    };
    const tile = Math.min(W, X + minCols * p - g);
    while (i < n) {
      const limit = capped ? Math.max(1, Math.min(maxRows, Math.floor((H - y - Y + g) / p))) : maxRows;
      let cellRows = best(i, limit, W, false);
      shape(i, cellRows, W, false);
      // The last row the height allows shares its width with a tile for the groups left over.
      if (capped && i + shapeCount < n && y + heightOf(cellRows) + G + heightOf(1) > H) {
        const avail = W - tile - G;
        let collapsed = i;
        if (columnsIn(avail) >= Math.min(minCols, columnsIn(W))) {
          cellRows = best(i, limit, avail, true);
          shape(i, cellRows, avail, true);
          if (i + shapeCount === n) {
            shape(i, cellRows, W, false);
            emit(cellRows, false);
            break;
          }
          emit(cellRows, true);
          collapsed = i;
          more = { x: W - tile, y: rows[rows.length - 1]!.y, w: tile, h: heightOf(cellRows), count: 0, ids: [], tests: 0, problems: 0 };
        } else {
          more = { x: 0, y, w: W, h: heightOf(1), count: 0, ids: [], tests: 0, problems: 0 };
          rows.push({ first: boxes.length, count: 0, y, h: more.h, cellRows: 1, full: true });
          bottom = y + more.h;
        }
        for (let j = collapsed; j < n; j++) {
          more.ids.push(order[j]!.id);
          more.tests += total[j]!;
          more.problems += problems[j]!;
        }
        more.count = more.ids.length;
        break;
      }
      emit(cellRows, i + shapeCount < n);
    }
    return { width: W, height: bottom, boxes, rows, more };
  };

  let packing = layout(Infinity, false);
  if (packing.height <= H) return packing;
  // Over the height: summarise passes, by halves, before any group is collapsed.
  for (let passCap = Math.min(maxCells, mostPassed); passCap > 0;) {
    passCap = Math.floor(passCap / 2);
    packing = layout(passCap, false);
    if (packing.height <= H) return packing;
  }
  return layout(0, true);
}
