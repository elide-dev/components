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
 *
 * Given an exact `height`, the packing fills the rectangle the way a treemap does, by interpolating the same
 * ordered shelves: an order-preserving strip treemap. The discrete choices come first: the largest whole cell
 * size in `cellMin`..`cellMax` at which every test is drawn, or at the smallest size the largest per-box budget
 * of cells that fits, passes giving way before problems, and groups collapsing only after no pass is left; rows
 * that count cells they could not draw take whole extra cell rows while there is height for them. Then cells
 * become real-valued: each row's cells widen until its boxes span the width, and every cell takes one aspect
 * ratio, the one at which the rows sum to the height. Chrome keeps its pixel sizes. The ratio stays within
 * 0.8..1.25 and a cell within its size range; a run too small for that is centred with the slack between rows.
 *
 * A caller that passes its last packing as `previous` gets hysteresis: while the groups and their counts are the
 * same, and the previous rows, columns and cell rows still fill the new rectangle exactly with every cell inside
 * its size range and the aspect bounds, that discrete solution is kept and only the interpolation changes. It is
 * solved afresh only on leaving those bounds, so a size on the boundary between two solutions does not flip
 * between them: the way back is held too.
 */

/** `outcomes` from `test-report`, with unreported and unfinished results as `other`. */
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
  /** Height to fill exactly, with the width: cells take real sizes between `cellMin` and `cellMax`. */
  height?: number;
  /** Bounds on a cell's side when filling a height. */
  cellMin?: number;
  cellMax?: number;
  /** The last packing of the same groups: while it still fits, a filled packing keeps its rows and shapes. */
  previous?: TestPacking;
  /** Side of a cell, unless a height is filled, and the gap between two cells. */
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
  /** Size of one cell here. Whole and square unless a height is filled; cells keep the packing's gap. */
  cellW: number;
  cellH: number;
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
  /** Slack above this row, when a filled run is too small for its height: the same above each row and below the last. */
  gap: number;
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
  /** The whole cell size the shapes were chosen at, and the gap between cells. */
  cell: number;
  cellGap: number;
  /** Width over height of every cell: 1 unless a height is filled. */
  aspect: number;
  /** A filled packing kept the rows and shapes of the previous one. */
  held: boolean;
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
  const filling = options.height !== undefined;
  const H = whole(filling ? options.height : options.maxHeight, Infinity, 0);
  const g = whole(options.cellGap, 2, 0), G = whole(options.gap, 6, 0);
  const inset = 2 * (whole(options.padding, 6, 0) + whole(options.border, 1, 0));
  const X = inset, Y = inset + whole(options.header, 20, 0);
  const cellMin = whole(options.cellMin, 12, 1), cellMax = Math.max(cellMin, whole(options.cellMax, 24, 1));
  // The whole cell size shapes are chosen at, and its pitch.
  let cell = whole(options.cell, 15, 1), p = cell + g;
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

  const draw = (box: PackedBox, j: number) => {
    const group = order[j]!, capacity = box.columns * box.rows, all = total[j]!;
    const span = Math.min(moreSpan, box.columns);
    const cells = all <= capacity ? all : Math.max(0, capacity - span);
    let left = box.cells = cells;
    for (const outcome of testPackingOutcomes) left -= box.drawn[outcome] = Math.min(left, count(group[outcome]));
    box.more = cells < all ? {
      count: all - cells, problems: Math.max(0, problems[j]! - cells), column: box.columns - span, row: box.rows - 1, span,
    } : null;
  };

  /** Rows for the slots asked: every row justified when `fill`, groups collapsed at the height when `capped`. */
  const layout = (capped: boolean, fill: boolean): TestPacking => {
    const boxes: PackedBox[] = [], rows: PackedRow[] = [];
    let more: PackedMoreGroups | null = null;
    let y = 0, bottom = 0, i = 0;
    const emit = (cellRows: number, full: boolean) => {
      const k = shapeCount, h = heightOf(cellRows);
      let x = 0;
      for (let j = i; j < i + k; j++) {
        const columns = cols[j]!;
        const slack = full ? Math.floor(shapeSlack / k) + (j - i < shapeSlack % k ? 1 : 0) : 0;
        const w = Math.min(W, X + columns * p - g) + slack;
        const box: PackedBox = {
          id: order[j]!.id, index: index.get(order[j]!)!, row: rows.length, x, y, w, h, columns, rows: cellRows,
          cellW: cell, cellH: cell, cells: 0, drawn: { errored: 0, failed: 0, skipped: 0, other: 0, passed: 0 }, more: null,
        };
        draw(box, j);
        boxes.push(box);
        x += w + G;
      }
      rows.push({ first: boxes.length - k, count: k, y, h, cellRows, full, gap: 0 });
      i += k;
      bottom = y + h;
      y = bottom + G;
    };
    const tile = Math.min(W, X + minCols * p - g);
    while (i < n) {
      const limit = capped ? Math.max(1, Math.min(maxRows, Math.floor((H - y - Y + g) / p))) : maxRows;
      let cellRows = best(i, limit, W, fill);
      shape(i, cellRows, W, fill);
      // The last row the height allows shares its width with a tile for the groups left over.
      if (capped && i + shapeCount < n && y + heightOf(cellRows) + G + heightOf(1) > H) {
        const avail = W - tile - G;
        let collapsed = i;
        if (columnsIn(avail) >= Math.min(minCols, columnsIn(W))) {
          cellRows = best(i, limit, avail, true);
          shape(i, cellRows, avail, true);
          if (i + shapeCount === n) {
            shape(i, cellRows, W, fill);
            emit(cellRows, fill);
            break;
          }
          emit(cellRows, true);
          collapsed = i;
          more = { x: W - tile, y: rows[rows.length - 1]!.y, w: tile, h: heightOf(cellRows), count: 0, ids: [], tests: 0, problems: 0 };
        } else {
          more = { x: 0, y, w: W, h: heightOf(1), count: 0, ids: [], tests: 0, problems: 0 };
          rows.push({ first: boxes.length, count: 0, y, h: more.h, cellRows: 1, full: true, gap: 0 });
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
      emit(cellRows, fill || i + shapeCount < n);
    }
    return { width: W, height: bottom, cell, cellGap: g, aspect: 1, held: false, boxes, rows, more };
  };

  if (!filling) {
    ask(Infinity);
    let packing = layout(false, false);
    if (packing.height <= H) return packing;
    // Over the height: summarise passes, by halves, before any group is collapsed.
    for (let passCap = Math.min(maxCells, mostPassed); passCap > 0;) {
      passCap = Math.floor(passCap / 2);
      ask(passCap);
      packing = layout(false, false);
      if (packing.height <= H) return packing;
    }
    ask(0);
    return layout(true, false);
  }

  /**
   * Interpolates a packing's rows to the rectangle: cells as wide as spans the width, and as tall as one aspect
   * ratio for all of them sums to the height. Leaves that ratio, height over width before it is bounded, in
   * `stretch`, and in `strained` whether a cell is wider than its size range or the rows miss the height.
   */
  let stretch = 1, strained = false;
  const normalise = (packing: TestPacking, extend: boolean) => {
    const { rows, boxes, more } = packing, R = rows.length;
    if (!R) return;
    const widths = new Float64Array(R);
    let cellRows = 0, area = 0;
    strained = false;
    rows.forEach((row, q) => {
      let columns = 0;
      for (let at = row.first; at < row.first + row.count; at++) columns += boxes[at]!.columns;
      const shared = more && q === R - 1 && row.count ? more.w + G : 0;
      const wide = row.count ? (W - shared - row.count * (X - g) - (row.count - 1) * G) / columns - g : cell;
      if (wide < cellMin || wide > cellMax) strained = true;
      widths[q] = Math.max(1, wide);
      cellRows += row.cellRows;
      area += row.cellRows * Math.min(cellMax, widths[q]!);
    });
    const fixed = R * (Y - g) + (R - 1) * G;
    const short = (row: PackedRow) => {
      for (let at = row.first; at < row.first + row.count; at++) if (total[at]! > boxes[at]!.columns * row.cellRows) return true;
      return false;
    };
    // Rows counting cells they could not draw take whole cell rows, top first, while that leaves cells no flatter than square.
    for (let any = extend; any;) {
      any = false;
      rows.forEach((row, q) => {
        const wide = Math.min(cellMax, widths[q]!);
        if (!short(row) || (H - fixed - g * (cellRows + 1)) / (area + wide) < 1) return;
        row.cellRows++;
        cellRows++;
        area += wide;
        any = true;
      });
    }
    // Below the largest cell, height beyond the aspect bound goes to whole cell rows, shortest rows first, not to slack.
    while (extend && cell < cellMax && (H - fixed - g * cellRows) / area > 1.25) {
      let least = -1;
      rows.forEach((row, q) => { if (row.count && (least < 0 || row.cellRows < rows[least]!.cellRows)) least = q; });
      const wide = least < 0 ? 0 : Math.min(cellMax, widths[least]!);
      if (least < 0 || (H - fixed - g * (cellRows + 1)) / (area + wide) < 1) break;
      rows[least]!.cellRows++;
      cellRows++;
      area += wide;
    }
    stretch = (H - fixed - g * cellRows) / area;
    // One ratio for every cell, but for those it would take out of their size range: the ratio at which the rows sum.
    const tall = (ratio: number, wide: number) => Math.max(cellMin, Math.min(cellMax, ratio * Math.min(cellMax, wide)));
    const sum = (ratio: number) => rows.reduce((cells, row, q) => cells + row.cellRows * tall(ratio, widths[q]!), 0);
    let ratio = Math.max(0.8, Math.min(1.25, stretch));
    const room = H - fixed - g * cellRows;
    if (Math.abs(sum(ratio) - room) > 1e-9) {
      let low = 0.8, high = 1.25;
      if (sum(low) >= room) ratio = low;
      else if (sum(high) <= room) ratio = high;
      else for (let step = 0; step < 50; step++) {
        ratio = (low + high) / 2;
        if (sum(ratio) > room) high = ratio;
        else low = ratio;
      }
    }
    const heights = Array.from(widths, wide => tall(ratio, wide));
    let used = fixed;
    rows.forEach((row, q) => { used += row.cellRows * (heights[q]! + g); });
    if (Math.abs(used - H) > 1e-6) strained = true;
    const space = Math.max(0, (H - used) / (R + 1));
    let y = space;
    rows.forEach((row, q) => {
      const wide = widths[q]!, h = Y + row.cellRows * (heights[q]! + g) - g;
      let x = 0;
      for (let at = row.first; at < row.first + row.count; at++) {
        const box = boxes[at]!;
        Object.assign(box, {
          x, y, w: X + box.columns * (wide + g) - g, h, rows: row.cellRows, cellW: Math.min(cellMax, wide), cellH: heights[q]!,
        });
        draw(box, at);
        x += box.w + G;
      }
      Object.assign(row, { y, h, gap: space, full: true });
      if (more && q === R - 1) Object.assign(more, row.count ? { x: W - more.w, y, h } : { x: 0, y, w: W, h });
      y += h + G + space;
    });
    packing.height = used > H + 1e-6 ? used : H;
    packing.aspect = Math.min(cellMax, widths[0]!) / heights[0]!;
  };

  const previous = options.previous;
  hold: if (previous && n && previous.boxes.length + (previous.more?.count ?? 0) === n
    && previous.cell >= cellMin && previous.cell <= cellMax) {
    for (let j = 0; j < n; j++) {
      const box = previous.boxes[j];
      if (box ? box.id !== order[j]!.id || box.cells + (box.more?.count ?? 0) !== total[j] : previous.more!.ids[j - previous.boxes.length] !== order[j]!.id) break hold;
    }
    cell = previous.cell, p = cell + g;
    const held: TestPacking = {
      ...previous, width: W, held: true,
      boxes: previous.boxes.map(box => ({ ...box, drawn: { ...box.drawn } })),
      rows: previous.rows.map(row => ({ ...row })),
      more: previous.more && { ...previous.more },
    };
    normalise(held, false);
    if (!strained) return held;
  }

  const sizes = new Map<number, { packing: TestPacking; fits: boolean; cells: number; stretch: number }>();
  let tests = 0, top = 0;
  for (let j = 0; j < n; j++) tests += total[j]!, top = Math.max(top, total[j]!);
  /** A packing at a whole cell size and a budget of cells a box: its problems up to `maxCells`, then passes up to the budget. */
  const attempt = (size: number, level: number, capped = false) => {
    cell = size, p = size + g;
    for (let j = 0; j < n; j++) {
      const all = total[j]!, cells = Math.min(all, Math.max(Math.min(problems[j]!, maxCells), level));
      want[j] = cells < all ? cells + moreSpan : cells;
    }
    const packing = layout(capped, true);
    normalise(packing, true);
    let cells = 0;
    for (const box of packing.boxes) cells += box.cells;
    return { packing, fits: packing.height <= H + 1e-6, cells, stretch };
  };
  const sized = (size: number) => {
    let fit = sizes.get(size);
    if (!fit) sizes.set(size, fit = attempt(size, top));
    return fit;
  };
  // The largest cell at which every test is drawn; the size under it too, where that distorts cells less.
  let lo = cellMin - 1, hi = cellMax + 1;
  while (hi - lo > 1) {
    const mid = lo + hi >> 1, fit = sized(mid);
    if (fit.fits && fit.cells === tests) lo = mid;
    else hi = mid;
  }
  if (lo >= cellMin) {
    const fit = sized(lo), under = lo > cellMin ? sized(lo - 1) : fit;
    const bend = (stretched: number) => Math.round(Math.abs(Math.log(Math.max(0.8, Math.min(1.25, stretched)))) * 10);
    return under.fits && under.cells === tests && bend(under.stretch) < bend(fit.stretch) ? under.packing : fit.packing;
  }
  // Not everything can be drawn: at the smallest cell, the largest budget that fits, then the fewest groups collapsed.
  let fit = sized(cellMin);
  if (fit.fits) return fit.packing;
  fit = attempt(cellMin, 0);
  if (!fit.fits) return attempt(cellMin, 0, true).packing;
  for (let low = 0, high = top; high - low > 1;) {
    const mid = low + high >> 1, next = attempt(cellMin, mid);
    if (next.fits) low = mid, fit = next;
    else high = mid;
  }
  return fit.packing;
}
