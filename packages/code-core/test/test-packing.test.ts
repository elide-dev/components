import { expect, test } from "bun:test"
import {
  packTests, testPackingOrder, testPackingOutcomes, type PackedBox, type TestPacking, type TestPackingGroup,
  type TestPackingOptions,
} from "../src/test-packing.ts"
import { caseRank, caseStates, outcomes } from "../src/test-report.ts"

// The defaults of packTests: a 15px cell and 2px gap, 7px of padding and border a side, a 20px header, 6px between boxes.
const P = 17, GAP = 2, X = 14, Y = 34, G = 6

function random(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

/** Groups of skewed sizes with exact totals; problems land on a few groups, the first of them errored. */
function fixture(seed: number, groups: number, tests: number, problems: number, problemGroups: number): TestPackingGroup[] {
  const next = random(seed)
  const weights = Array.from({ length: groups }, () => 0.15 + next() ** 3 * 4)
  const sum = weights.reduce((a, b) => a + b, 0)
  const sizes = weights.map(weight => Math.max(1, Math.floor(weight / sum * tests)))
  for (let at = 0, left = tests - sizes.reduce((a, b) => a + b, 0); left !== 0; at = (at + 1) % groups) {
    if (left > 0) sizes[at]!++, left--
    else if (sizes[at]! > 1) sizes[at]!--, left++
  }
  const out = sizes.map((size, at): TestPackingGroup => ({
    id: `g${at}`, label: `src/${String.fromCharCode(97 + (at * 7) % 26)}${at}.test.ts`, errored: 0, failed: 0, skipped: 0, other: 0, passed: size,
  }))
  const step = Math.max(1, Math.floor(groups / problemGroups))
  for (let left = problems, at = 0, stuck = 0; left > 0 && stuck < groups; at = (at + step) % groups) {
    const group = out[at % (problemGroups * step) % groups]!
    if (!group.passed) { stuck++; continue }
    stuck = 0
    group.passed--
    if (at === 0 && !group.errored) group.errored++
    else group.failed++
    left--
  }
  return out
}

const small = () => fixture(1, 19, 369, 9, 4)
const medium = () => fixture(2, 250, 5000, 40, 12)
const failing = () => fixture(3, 60, 1500, 300, 25)

const totalOf = (group: TestPackingGroup) => testPackingOutcomes.reduce((sum, outcome) => sum + group[outcome], 0)
const problemsOf = (group: TestPackingGroup) => totalOf(group) - group.passed

function randomCase(seed: number): [TestPackingGroup[], TestPackingOptions] {
  const next = random(seed)
  const pick = (most: number) => Math.floor(next() * (most + 1))
  const groups = Array.from({ length: pick(60) }, (_, at): TestPackingGroup => ({
    id: `g${at}`, label: `f${pick(40)}`, errored: next() < 0.1 ? pick(3) : 0, failed: next() < 0.2 ? pick(next() < 0.2 ? 90 : 6) : 0,
    skipped: next() < 0.2 ? pick(4) : 0, other: next() < 0.1 ? pick(2) : 0, passed: pick(next() < 0.15 ? 400 : 30),
  }))
  const options: TestPackingOptions = { width: 120 + pick(1400) }
  if (next() < 0.4) options.maxHeight = 60 + pick(900)
  if (next() < 0.3) options.maxCells = 1 + pick(120)
  if (next() < 0.3) options.maxRows = 1 + pick(9)
  if (next() < 0.2) options.minColumns = 1 + pick(7)
  return [groups, options]
}

interface Rect { x: number; y: number; w: number; h: number }
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const rects = (packing: TestPacking): Rect[] => packing.more ? [...packing.boxes, packing.more] : packing.boxes

test("no box overlaps another or leaves the width, over seeded inputs", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const [groups, options] = randomCase(seed)
    const packing = packTests(groups, options)
    const all = rects(packing)
    for (let a = 0; a < all.length; a++) {
      const rect = all[a]!
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.y).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.w).toBeLessThanOrEqual(options.width)
      expect(rect.y + rect.h).toBeLessThanOrEqual(packing.height)
      for (let b = a + 1; b < all.length; b++) expect(overlaps(rect, all[b]!)).toBe(false)
    }
    if (options.maxHeight !== undefined) expect(packing.height).toBeLessThanOrEqual(options.maxHeight)
  }
})

test("a box holds its cells, and every test is drawn, counted in its box, or counted in the tile", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const [groups, options] = randomCase(seed)
    const packing = packTests(groups, options)
    let tests = packing.more?.tests ?? 0
    for (const box of packing.boxes) {
      const group = groups[box.index]!
      expect(box.id).toBe(group.id)
      expect(box.w).toBeGreaterThanOrEqual(X + box.columns * P - GAP)
      expect(box.h).toBe(Y + box.rows * P - GAP)
      expect(testPackingOutcomes.reduce((sum, outcome) => sum + box.drawn[outcome], 0)).toBe(box.cells)
      expect(box.cells + (box.more?.span ?? 0)).toBeLessThanOrEqual(box.columns * box.rows)
      expect(box.cells + (box.more?.count ?? 0)).toBe(totalOf(group))
      if (box.more) {
        // The count of the rest ends the last row, right after the last cell drawn.
        expect(box.more.row).toBe(box.rows - 1)
        expect(box.more.column + box.more.span).toBe(box.columns)
        expect(box.cells).toBe(Math.max(0, box.columns * box.rows - box.more.span))
        expect(box.more.problems).toBe(problemsOf(group) - (box.cells - box.drawn.passed))
      }
      // A pass is drawn only once every problem is.
      if (box.drawn.passed) expect(box.cells - box.drawn.passed).toBe(problemsOf(group))
      tests += totalOf(group)
    }
    expect(tests).toBe(groups.reduce((sum, group) => sum + totalOf(group), 0))
    expect(packing.boxes.length + (packing.more?.count ?? 0)).toBe(groups.length)
  }
})

test("boxes read in priority order: worst outcome first, then by label, row by row from the top left", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const [groups, options] = randomCase(seed)
    const packing = packTests(groups, options)
    const order = testPackingOrder(groups).map(group => group.id)
    expect([...packing.boxes.map(box => box.id), ...packing.more?.ids ?? []]).toEqual(order)
    const worst = (box: PackedBox) => testPackingOutcomes.findIndex(outcome => groups[box.index]![outcome] > 0)
    for (let at = 1; at < packing.boxes.length; at++) {
      const before = packing.boxes[at - 1]!, box = packing.boxes[at]!
      expect(box.y > before.y || box.y === before.y && box.x > before.x).toBe(true)
      if (worst(box) >= 0) expect(worst(box)).toBeGreaterThanOrEqual(worst(before))
    }
  }
  const packing = packTests(small(), { width: 600 })
  const first = packing.boxes[0]!
  expect([first.x, first.y, first.drawn.errored]).toEqual([0, 0, 1])
  // The boxes with problems are the first ones, in the first rows.
  expect(packing.boxes.map(box => box.cells > box.drawn.passed ? box.row : "-").join("")).toBe("00001112-----------")
  expect(packTests(small().reverse(), { width: 600, ordered: true }).boxes[0]!.id).toBe("g18")
})

test("every problem is drawn unless a box's budget is smaller than its problems", () => {
  for (const [groups, maxCells] of [[small(), 48], [medium(), 48], [failing(), 48], [failing(), 12], [failing(), 4]] as const) {
    const packing = packTests(groups, { width: 900, maxCells })
    expect(packing.more).toBeNull()
    for (const box of packing.boxes) {
      const problems = problemsOf(groups[box.index]!)
      expect(box.cells - box.drawn.passed).toBeGreaterThanOrEqual(Math.min(problems, maxCells))
      if (problems > maxCells) expect(box.more?.problems ?? 0).toBe(Math.max(0, problems - box.cells))
    }
  }
  // 47 problems and 10 passes under a budget of 48: the count of the rest displaces passes, not problems.
  const [box] = packTests([{ id: "a", label: "a", errored: 0, failed: 47, skipped: 0, other: 0, passed: 10 }], { width: 900 }).boxes
  expect(box!.drawn.failed).toBe(47)
  expect(box!.more).toMatchObject({ problems: 0, span: 3 })
})

test("passes follow the problems while there is room, and spare columns draw more of them", () => {
  const packing = packTests(small(), { width: 600, maxCells: Infinity })
  expect(packing.boxes.reduce((sum, box) => sum + box.cells, 0)).toBe(369)
  expect(packing.boxes.every(box => !box.more)).toBe(true)
  const one = packTests([{ id: "a", label: "a", errored: 1, failed: 2, skipped: 0, other: 0, passed: 500 }], { width: 600, maxCells: 48 })
  // Alone, it is the last row, so it keeps the shape it asked for: 48 slots, three of them the count.
  expect(one.boxes[0]).toMatchObject({ columns: 24, rows: 2, cells: 45, drawn: { errored: 1, failed: 2, passed: 42 }, more: { count: 458, problems: 0 } })
  // In a full row, the columns that justify it go to the boxes with cells left to draw.
  const big = (id: string) => ({ id, label: id, errored: 0, failed: 0, skipped: 0, other: 0, passed: 500 })
  const full = packTests(["a", "b", "c", "d", "e"].map(big), { width: 600 })
  expect(full.boxes.map(box => [box.x, box.w, box.columns, box.rows, box.cells])).toEqual([
    [0, 202, 11, 5, 52], [208, 202, 11, 5, 52], [416, 184, 10, 5, 47], [0, 284, 16, 3, 45], [290, 284, 16, 3, 45],
  ])
})

test("a full row spans the width exactly at one height", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const [groups, options] = randomCase(seed)
    const packing = packTests(groups, options)
    packing.rows.forEach((row, at) => {
      const boxes = packing.boxes.slice(row.first, row.first + row.count)
      const tile = packing.more && at === packing.rows.length - 1 ? [packing.more] : []
      const span = [...boxes, ...tile].reduce((sum, rect) => sum + rect.w + G, -G)
      for (const rect of [...boxes, ...tile]) expect([rect.y, rect.h]).toEqual([row.y, row.h])
      for (const box of boxes) expect(box.rows).toBe(row.cellRows)
      // Only a box too wide for the width itself may pass it: the precondition on width.
      if (row.full && options.width >= X + P - GAP) expect(span).toBe(options.width)
      else if (options.width >= X + P - GAP) expect(span).toBeLessThanOrEqual(options.width)
      // Only the last row may fall short.
      if (!row.full) expect(at).toBe(packing.rows.length - 1)
    })
  }
})

test("the same groups pack the same way, whatever order they arrive in", () => {
  const groups = medium()
  const packing = packTests(groups, { width: 1000 })
  expect(packTests(groups, { width: 1000 })).toEqual(packing)
  const strip = (packed: TestPacking) => packed.boxes.map(({ index: _, ...box }) => box)
  expect(strip(packTests([...groups].reverse(), { width: 1000 }))).toEqual(strip(packing))
})

/** Boxes a row holds at most: how far past its own first group a row's shape can depend on. */
const reach = (width: number) => Math.floor((width + G) / (X + 4 * P - GAP + G))

test("one more test never moves a row that ends well before its group", () => {
  const width = 1000
  const stability: string[] = []
  for (const groups of [small(), medium(), failing()]) {
    const order = testPackingOrder(groups)
    const before = packTests(order, { width, ordered: true })
    let moved = 0, trials = 0, boxes = 0
    for (let at = 0; at < order.length; at += 3) {
      const grown = order.map((group, j) => j === at ? { ...group, passed: group.passed + 1 } : group)
      const after = packTests(grown, { width, ordered: true })
      for (const row of before.rows) {
        if (row.first + reach(width) >= at) break
        expect(after.boxes.slice(row.first, row.first + row.count)).toEqual(before.boxes.slice(row.first, row.first + row.count))
      }
      trials++
      const same = (a: PackedBox, b: PackedBox | undefined) => !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
      const changed = before.boxes.filter((box, j) => !same(box, after.boxes[j])).length
      if (changed) moved++
      boxes += changed
    }
    stability.push(`${moved}/${trials} ${boxes}/${trials * order.length}`)
  }
  // Most arrivals land in a slot already there and move nothing: trials that moved a box, and boxes moved in all.
  expect(stability).toEqual(["1/7 1/133", "14/84 914/21000", "6/20 114/1200"])
})

test("a cell more or less of width keeps the order and moves a box by at most two rows", () => {
  for (const groups of [small(), medium(), failing()]) {
    const at = packTests(groups, { width: 1000 })
    for (const width of [1000 - P, 1000 + P]) {
      const near = packTests(groups, { width })
      expect(near.boxes.map(box => box.id)).toEqual(at.boxes.map(box => box.id))
      expect(Math.max(...near.boxes.map((box, j) => Math.abs(box.row - at.boxes[j]!.row)))).toBeLessThanOrEqual(2)
      expect(Math.abs(near.rows.length - at.rows.length)).toBeLessThanOrEqual(1)
    }
  }
})

test("over the height, passes are summarised before any group collapses", () => {
  const groups = failing()
  const free = packTests(groups, { width: 1000 })
  const tight = packTests(groups, { width: 1000, maxHeight: free.height - 60 })
  expect(tight.height).toBeLessThanOrEqual(free.height - 60)
  expect(tight.more).toBeNull()
  expect(tight.boxes.length).toBe(60)
  expect(tight.boxes.reduce((sum, box) => sum + box.cells - box.drawn.passed, 0)).toBe(300)
  expect(tight.boxes.reduce((sum, box) => sum + box.drawn.passed, 0)).toBeLessThan(free.boxes.reduce((sum, box) => sum + box.drawn.passed, 0))
})

test("groups the height has no room for collapse into one tile that ends the last row", () => {
  const groups = medium(), order = testPackingOrder(groups)
  const packing = packTests(groups, { width: 1000, maxHeight: 300 })
  const more = packing.more!
  expect(packing.height).toBeLessThanOrEqual(300)
  expect(more.count).toBe(250 - packing.boxes.length)
  expect(more.count).toBeGreaterThan(0)
  expect(more.ids).toEqual(order.slice(packing.boxes.length).map(group => group.id))
  expect(more.tests).toBe(order.slice(packing.boxes.length).reduce((sum, group) => sum + totalOf(group), 0))
  // Groups with problems lead, so none of them is among the collapsed here, and every problem is still a cell.
  expect(more.problems).toBe(0)
  expect(packing.boxes.reduce((sum, box) => sum + box.cells - box.drawn.passed, 0)).toBe(40)
  const last = packing.rows[packing.rows.length - 1]!
  expect([more.x + more.w, more.y, more.h, last.full]).toEqual([1000, last.y, last.h, true])
  const end = packing.boxes[packing.boxes.length - 1]!
  expect(end.x + end.w + G).toBe(more.x)
  // With room for everything there is no tile.
  expect(packTests(groups, { width: 1000, maxHeight: 100000 }).more).toBeNull()
  // Too narrow to share a row, the tile takes one of its own.
  const narrow = packTests(groups, { width: 100, maxHeight: 200 })
  expect(narrow.more).toMatchObject({ x: 0, w: 100 })
  expect(narrow.more!.count + narrow.boxes.length).toBe(250)
})

test("nothing to pack is an empty packing", () => {
  const empty = { width: 600, height: 0, cell: 15, cellGap: 2, aspect: 1, held: false, boxes: [], rows: [], more: null }
  expect(packTests([], { width: 600 })).toEqual(empty)
  expect(packTests([], { width: 600, height: 400 })).toEqual({ ...empty, cell: 24 })
})

/** The flow-wrap overview: boxes up to 16 cells across and three rows deep, wrapped in order at their own widths. */
function flow(groups: readonly TestPackingGroup[], width: number) {
  const columns = Math.max(4, Math.min(16, Math.floor((width - X + GAP) / P)))
  const boxes: (Rect & { filled: number; inner: number })[] = []
  let x = 0, y = 0, tall = 0
  for (const group of testPackingOrder(groups)) {
    const cells = Math.min(totalOf(group), columns * 3)
    const across = Math.max(4, Math.min(cells, columns)), rows = Math.max(1, Math.ceil(cells / columns))
    // A box counting the rest carries a line of text for it, which is content, not waste.
    const w = X + across * P - GAP, h = Y + rows * P - GAP + (cells < totalOf(group) ? 18 : 0)
    if (x && x + w > width) x = 0, y += tall + G, tall = 0
    boxes.push({ x, y, w, h, filled: cells, inner: across * rows })
    x += w + G
    tall = Math.max(tall, h)
  }
  return { height: y + tall, boxes }
}

/** Empty cell slots inside boxes and holes between them, as a fraction of the rectangle used. Gaps are not waste. */
function waste(width: number, height: number, boxes: readonly (Rect & { filled: number; inner?: number })[]) {
  const area = (width + G) * (height + G)
  let covered = 0, empty = 0
  for (const box of boxes) {
    covered += (box.w + G) * (box.h + G)
    empty += (box.inner === undefined ? (box.w - X + GAP) * (box.h - Y + GAP) : box.inner * P * P) - box.filled * P * P
  }
  return (area - covered + empty) / area
}
const packedWaste = (packing: TestPacking) => waste(packing.width, packing.height, [
  ...packing.boxes.map(box => ({ ...box, filled: box.cells + (box.more?.span ?? 0) })),
  ...packing.more ? [{ ...packing.more, filled: 0, inner: 0 }] : [],
])

function ascii(packing: TestPacking) {
  const sx = 6, sy = 14
  const grid = Array.from({ length: Math.ceil(packing.height / sy) + 1 }, () => Array<string>(Math.ceil(packing.width / sx) + 1).fill(" "))
  const frame = (rect: Rect) => {
    const x0 = Math.round(rect.x / sx), x1 = Math.round((rect.x + rect.w) / sx) - 1
    const y0 = Math.round(rect.y / sy), y1 = Math.round((rect.y + rect.h) / sy) - 1
    for (let x = x0; x <= x1; x++) grid[y0]![x] = grid[y1]![x] = "-"
    for (let y = y0; y <= y1; y++) grid[y]![x0] = grid[y]![x1] = y === y0 || y === y1 ? "+" : "|"
    return [x0, y0, x1] as const
  }
  for (const box of packing.boxes) {
    const [x0, y0, x1] = frame(box)
    const marks = [..."E".repeat(box.drawn.errored), ..."F".repeat(box.drawn.failed), ..."s".repeat(box.drawn.skipped),
      ..."?".repeat(box.drawn.other), ...".".repeat(box.drawn.passed)]
    ;[...box.id].forEach((letter, at) => { if (x0 + 1 + at < x1) grid[y0 + 1]![x0 + 1 + at] = letter })
    // A cell stands where its pixels do: 7px of padding and border, and the 20px header above the first row.
    const put = (mark: string, column: number, row: number) => {
      grid[Math.round((box.y + 27 + (row + 0.5) * (box.cellH + GAP)) / sy)]![Math.round((box.x + 7 + (column + 0.5) * (box.cellW + GAP)) / sx)] = mark
    }
    marks.forEach((mark, at) => put(mark, at % box.columns, Math.floor(at / box.columns)))
    if (box.more) put("+", box.more.column, box.more.row)
  }
  if (packing.more) {
    const [x0, y0] = frame(packing.more)
    ;[...`+${packing.more.count}`].forEach((letter, at) => { grid[y0 + 1]![x0 + 1 + at] = letter })
  }
  return grid.map(line => line.join("").trimEnd()).join("\n")
}

test("packing wastes less of its rectangle than flow-wrap does", () => {
  const report: string[] = []
  for (const [name, groups, width] of [["19 groups", small(), 600], ["250 groups", medium(), 1000], ["60 groups", failing(), 1000]] as const) {
    const packing = packTests(groups, { width }), wrapped = flow(groups, width)
    const packed = packedWaste(packing), flowed = waste(width, wrapped.height, wrapped.boxes)
    expect(packed).toBeLessThan(flowed)
    report.push(`${name} W=${width}: packed waste ${(packed * 100).toFixed(1)}% height ${packing.height} cells ${
      packing.boxes.reduce((sum, box) => sum + box.cells, 0)} | flow waste ${(flowed * 100).toFixed(1)}% height ${wrapped.height} cells ${
      wrapped.boxes.reduce((sum, box) => sum + box.filled, 0)}`)
  }
  if (process.env["TEST_PACKING_REPORT"]) console.log(`${report.join("\n")}\n${ascii(packTests(small(), { width: 600 }))}`)
})

test("two thousand groups pack in a few milliseconds", () => {
  const groups = fixture(4, 2000, 50000, 400, 120)
  packTests(groups, { width: 1200 })
  const runs = 20, start = performance.now()
  for (let run = 0; run < runs; run++) packTests(groups, { width: 1200 + run })
  const each = (performance.now() - start) / runs
  if (process.env["TEST_PACKING_REPORT"]) console.log(`2,000 groups: ${each.toFixed(2)}ms a packing; capped: ${(() => {
    const from = performance.now()
    packTests(groups, { width: 1200, maxHeight: 800 })
    return (performance.now() - from).toFixed(2)
  })()}ms`)
  expect(each).toBeLessThan(100)
})

const problemCells = (packing: TestPacking) => packing.boxes.reduce((sum, box) => sum + box.cells - box.drawn.passed, 0)
const shapes = (packing: TestPacking) => packing.boxes.map(box => `${box.id}:${box.row}:${box.columns}x${box.rows}`).join(" ")
const WIDTHS = [420, 560, 700, 840, 1000, 1200], HEIGHTS = [240, 320, 420, 520, 640]
const fixtures = [["19 groups", small], ["250 groups", medium], ["60 groups", failing]] as const

test("a given height is filled exactly, with the width, by cells within their bounds", () => {
  const seen: string[] = []
  for (const [name, make] of fixtures) {
    const groups = make(), order = testPackingOrder(groups).map(group => group.id)
    const tests = groups.reduce((sum, group) => sum + totalOf(group), 0)
    let worst = 1, exact = 0, collapsed = 0
    for (const width of WIDTHS) for (const height of HEIGHTS) {
      const packing = packTests(groups, { width, height })
      expect(packTests(groups, { width, height })).toEqual(packing)
      expect([packing.width, packing.height, packing.held]).toEqual([width, height, false])
      expect([...packing.boxes.map(box => box.id), ...packing.more?.ids ?? []]).toEqual(order)
      const all = rects(packing)
      for (let a = 0; a < all.length; a++) {
        const rect = all[a]!
        expect(Math.min(rect.x, rect.y)).toBeGreaterThanOrEqual(0)
        expect(rect.x + rect.w).toBeLessThanOrEqual(width + 1e-6)
        expect(rect.y + rect.h).toBeLessThanOrEqual(height + 1e-6)
        const inside = { x: rect.x + 1e-6, y: rect.y + 1e-6, w: rect.w - 2e-6, h: rect.h - 2e-6 }
        for (let b = a + 1; b < all.length; b++) expect(overlaps(inside, all[b]!)).toBe(false)
      }
      packing.rows.forEach((row, at) => {
        const boxes = packing.boxes.slice(row.first, row.first + row.count)
        const tile = packing.more && at === packing.rows.length - 1 ? [packing.more] : []
        // Every row spans the width, the last one too.
        expect(row.full).toBe(true)
        expect([...boxes, ...tile].reduce((sum, rect) => sum + rect.w + G, -G)).toBeCloseTo(width, 6)
        for (const rect of [...boxes, ...tile]) expect([rect.y, rect.h]).toEqual([row.y, row.h])
        for (const box of boxes) {
          expect(box.rows).toBe(row.cellRows)
          expect(box.h).toBeCloseTo(Y + box.rows * (box.cellH + GAP) - GAP, 6)
          expect(box.w).toBeGreaterThanOrEqual(X + box.columns * (box.cellW + GAP) - GAP - 1e-6)
          expect(Math.min(box.cellW, box.cellH)).toBeGreaterThanOrEqual(12)
          expect(Math.max(box.cellW, box.cellH)).toBeLessThanOrEqual(24)
          expect(box.cellW / box.cellH).toBeGreaterThanOrEqual(0.8 - 1e-9)
          expect(box.cellW / box.cellH).toBeLessThanOrEqual(1.25 + 1e-9)
          expect(box.cells + (box.more?.span ?? 0)).toBeLessThanOrEqual(box.columns * box.rows)
          expect(box.cells + (box.more?.count ?? 0)).toBe(totalOf(groups[box.index]!))
          worst = Math.max(worst, box.cellW / box.cellH, box.cellH / box.cellW)
        }
      })
      // The rows end on the height. A run too small to reach it at the largest cell is centred, the slack even around its rows.
      const last = packing.rows[packing.rows.length - 1]!
      expect(last.y + last.h + last.gap).toBeCloseTo(height, 6)
      expect(packing.rows[0]!.y).toBeCloseTo(last.gap, 6)
      const drawn = packing.boxes.reduce((sum, box) => sum + box.cells, 0)
      if (drawn < tests || packing.cell < 24) expect(last.gap).toBeLessThanOrEqual(0.5)
      if (last.gap === 0) exact++
      if (packing.more) collapsed++
      // Never fewer problems drawn than the packing that only stays within the height.
      expect(problemCells(packing)).toBeGreaterThanOrEqual(problemCells(packTests(groups, { width, maxHeight: height })))
      expect(drawn).toBeGreaterThanOrEqual(packTests(groups, { width, maxHeight: height }).boxes.reduce((sum, box) => sum + box.cells, 0))
    }
    seen.push(`${name}: worst aspect ${worst.toFixed(3)}, exact ${exact}/30, collapsed ${collapsed}/30`)
  }
  if (process.env["TEST_PACKING_REPORT"]) console.log(seen.join("\n"))
  expect(seen).toEqual([
    "19 groups: worst aspect 1.234, exact 24/30, collapsed 0/30",
    "250 groups: worst aspect 1.192, exact 18/30, collapsed 30/30",
    "60 groups: worst aspect 1.168, exact 24/30, collapsed 19/30",
  ])
})

test("with its previous packing, a resize keeps rows and shapes until cells leave the band", () => {
  const groups = small()
  const sweep = (sizes: (readonly [number, number])[]) => {
    let previous = packTests(groups, { width: sizes[0]![0], height: sizes[0]![1] }), held = 0, solved = 0
    for (const [width, height] of sizes.slice(1)) {
      const packing = packTests(groups, { width, height, previous })
      expect([packing.width, packing.height]).toEqual([width, height])
      if (packing.held) {
        // Only the interpolation changed: the same boxes in the same rows, at the same columns and cell rows.
        expect(shapes(packing)).toBe(shapes(previous))
        expect(packing.boxes.map(box => box.drawn)).toEqual(previous.boxes.map(box => box.drawn))
        for (const box of packing.boxes) {
          expect(Math.min(box.cellW, box.cellH)).toBeGreaterThanOrEqual(12)
          expect(Math.max(box.cellW, box.cellH)).toBeLessThanOrEqual(24)
          expect(Math.max(box.cellW / box.cellH, box.cellH / box.cellW)).toBeLessThanOrEqual(1.25 + 1e-9)
        }
        const last = packing.rows[packing.rows.length - 1]!
        expect(last.y + last.h).toBeCloseTo(height, 6)
        expect(packing.boxes.slice(last.first).reduce((sum, box) => sum + box.w + G, -G)).toBeCloseTo(width, 6)
        held++
      } else solved++
      previous = packing
    }
    return [held, solved]
  }
  const wider = Array.from({ length: 121 }, (_, at) => [640 + at, 420] as const)
  const taller = Array.from({ length: 121 }, (_, at) => [700, 380 + at] as const)
  // Steps of one pixel that kept the solution, and those that solved it afresh: wider, narrower, taller, shorter.
  expect([sweep(wider), sweep([...wider].reverse()), sweep(taller), sweep([...taller].reverse())]).toEqual([[119, 1], [120, 0], [119, 1], [118, 2]])
  // At a boundary the solution does not flip back: a pixel back from where it was solved afresh, it is held.
  let previous = packTests(groups, { width: 640, height: 420 })
  for (let width = 641; width <= 760; width++) {
    const packing = packTests(groups, { width, height: 420, previous })
    if (!packing.held && shapes(packing) !== shapes(previous)) {
      const back = packTests(groups, { width: width - 1, height: 420, previous: packing })
      expect([width, back.held, shapes(back) === shapes(packing)]).toEqual([width, true, true])
    }
    previous = packing
  }
  // Counts that changed are packed afresh.
  const grown = groups.map((group, at) => at ? group : { ...group, passed: group.passed + 1 })
  expect(packTests(grown, { width: 700, height: 420, previous }).held).toBe(false)
})

test("filling reports its numbers", () => {
  if (!process.env["TEST_PACKING_REPORT"]) return
  const used = (packing: TestPacking, width: number, height: number) => (packing.boxes.reduce((sum, box) =>
    sum + box.w * box.h - (box.columns * box.rows - box.cells - (box.more?.span ?? 0)) * (box.cellW + GAP) * (box.cellH + GAP), 0)
    + (packing.more ? packing.more.w * packing.more.h : 0)) / (width * height)
  for (const height of [420, 600]) {
    const before = packTests(small(), { width: 700, maxHeight: height }), after = packTests(small(), { width: 700, height })
    console.log(`700x${height}: fill ratio ${(used(before, 700, height) * 100).toFixed(1)}% (height ${before.height}, cells ${
      before.boxes.reduce((sum, box) => sum + box.cells, 0)}) -> ${(used(after, 700, height) * 100).toFixed(1)}% (cell ${after.cell}, ${
      after.boxes[0]!.cellW.toFixed(2)}x${after.boxes[0]!.cellH.toFixed(2)}, aspect ${after.aspect.toFixed(3)}, cells ${
      after.boxes.reduce((sum, box) => sum + box.cells, 0)}, slack ${after.rows[0]!.gap.toFixed(1)})`)
  }
  const packing = packTests(small(), { width: 700, height: 420 })
  console.log(ascii(packing))
  console.log(packing.boxes.map(box => `${box.id} row ${box.row} x ${box.x.toFixed(1)} y ${box.y.toFixed(1)} w ${box.w.toFixed(1)} h ${
    box.h.toFixed(1)} ${box.columns}x${box.rows} cell ${box.cellW.toFixed(2)}x${box.cellH.toFixed(2)} cells ${box.cells}${
    box.more ? ` +${box.more.count}` : ""}`).join("\n"))
  const groups = fixture(4, 2000, 50000, 400, 120)
  const time = (run: () => unknown) => {
    run()
    const start = performance.now()
    for (let at = 0; at < 10; at++) run()
    return ((performance.now() - start) / 10).toFixed(2)
  }
  const previous = packTests(groups, { width: 1200, height: 800 })
  console.log(`2,000 groups filled: ${time(() => packTests(groups, { width: 1200, height: 800 }))}ms afresh (${previous.boxes.length
    } boxes, ${previous.more?.count} collapsed), ${time(() => packTests(groups, { width: 1200, height: 20000 }))}ms at 1200x20000, ${
    time(() => packTests(groups, { width: 1201, height: 801, previous }))}ms held`)
})

test("packs in the one outcome order, unreported and unfinished results as other", () => {
  expect([...testPackingOutcomes]).toEqual(outcomes.map(outcome => outcome === "unreported" ? "other" : outcome));
  expect(caseStates.map(state => caseRank[state])).toEqual([...caseStates.map(state => caseRank[state])].sort((a, b) => a - b));
});
