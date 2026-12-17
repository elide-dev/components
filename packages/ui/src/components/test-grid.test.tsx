import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { testGridClasses as css } from "../lib/styles/test-grid";
import { HintLayer } from "./hint-layer";
import { TestGrid, type TestResult } from "./test-grid";

const results: TestResult[] = [
  { id: "1:strict", label: "import.js · strict", outcome: "failed" },
  { id: "1:default", label: "import.js · default", outcome: "failed" },
  { id: "2", label: "exports.js", outcome: "passed" },
];

it("previews by keyboard and commits one exact ID from either view", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  const { rerender } = render(<TestGrid label="Run" results={results} selectedId={null} onSelect={select} />);
  const cells = within(screen.getByRole("toolbar")).getAllByRole("button");
  cells[0]!.focus();
  await user.keyboard("{ArrowRight}");
  expect(cells[1]).toHaveFocus();
  expect(select).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(select).toHaveBeenCalledExactlyOnceWith("1:default");
  expect(cells[1]).toHaveAttribute("aria-pressed", "false");
  rerender(<TestGrid label="Run" results={results} selectedId="1:default" onSelect={select} />);
  expect(cells[1]).toHaveAttribute("aria-pressed", "true");
  expect(select).toHaveBeenCalledTimes(1);
  await user.click(screen.getByText("import.js · strict"));
  expect(select).toHaveBeenLastCalledWith("1:strict");
});

it("keeps hidden selections recoverable and reports independent", async () => {
  const user = userEvent.setup();
  const { container } = render(<>
    <TestGrid label="A" results={results} />
    <TestGrid label="B" results={results} />
  </>);
  const first = within(container.firstElementChild as HTMLElement);
  await user.click(first.getByText("exports.js"));
  await user.click(first.getByRole("button", { name: "Failed 2" }));
  expect(first.getAllByRole("listitem")).toHaveLength(2);
  expect(within(screen.getByRole("list", { name: "B" })).getAllByRole("listitem")).toHaveLength(3);
  await user.click(first.getByRole("button", { name: /Reveal selection/ }));
  expect(first.getByText("exports.js").closest("button")).toHaveAttribute("aria-pressed", "true");
});

it("bounds both views and filters the entire input, including off-page failures", async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 10000 }, (_, i) => ({ ...results[2]!, id: String(i) }));
  const { rerender } = render(<TestGrid label="Run" results={[...many, ...results]} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(64);
  await user.click(screen.getByText("Next"));
  expect(screen.getByText("65–128 / 10,003")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Failed 2" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(within(screen.getByRole("toolbar")).getAllByRole("button")).toHaveLength(2);
  rerender(<TestGrid label="Run" results={[]} />);
  expect(screen.queryByRole("toolbar")).toBeNull();
  expect(screen.getByRole("button", { name: "All 0" })).toBeVisible();
});

const cellsOf = (group: string) =>
  [...screen.getByRole("group", { name: group }).querySelectorAll<HTMLElement>("[data-id]")].map(node => node.dataset["id"])
const many = (count: number, outcome: TestResult["outcome"], group: string, prefix: string = outcome): TestResult[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${group}:${prefix}${i}`, label: `${prefix} ${i}`, outcome, group }))

it("packs every result as a cell, problems first then passes, and moves along them with the arrow keys", async () => {
  const user = userEvent.setup()
  const onSelect = vi.fn()
  const results: TestResult[] = [
    { id: "p1", label: "one", outcome: "passed", group: "src/a.test.ts" },
    { id: "u1", label: "two", outcome: "unreported", group: "src/a.test.ts" },
    { id: "s1", label: "three", outcome: "skipped", group: "src/a.test.ts" },
    { id: "f1", label: "four", outcome: "failed", group: "src/a.test.ts" },
    { id: "p2", label: "five", outcome: "passed", group: "src/a.test.ts" },
    { id: "e1", label: "six", outcome: "errored", group: "src/a.test.ts" },
  ]
  render(<TestGrid layout="overview" label="Every test" results={results} onSelect={onSelect} />)
  expect(cellsOf("src/a.test.ts")).toEqual(["e1", "f1", "s1", "u1", "p1", "p2"])
  const cells = within(screen.getByRole("toolbar", { name: "Every test" })).getAllByRole("button")
  expect(cells[0]).toHaveAccessibleName("src/a.test.ts · six · Error")
  cells[0]!.focus()
  await user.keyboard("{ArrowRight}{Enter}")
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("f1")
  expect(cells[1]).toHaveAttribute("aria-pressed", "true")
})

it("shows a box's failures and its passes together when both fit the default budget", () => {
  const group = "src/a.test.ts"
  render(<TestGrid layout="overview" label="Every test" results={[...many(40, "passed", group), ...many(2, "failed", group)]} />)
  const ids = cellsOf(group)
  expect(ids).toHaveLength(42)
  expect(ids.slice(0, 2)).toEqual([`${group}:failed0`, `${group}:failed1`])
  expect(ids.slice(2).every(id => id!.includes(":passed"))).toBe(true)
  expect(screen.queryByText(/more/)).toBeNull()
})

it("counts the cells past a box's budget in a link to the whole group, cutting passes before problems", () => {
  const a = "src/a.test.ts", b = "src/b.test.ts"
  render(<TestGrid layout="overview" label="Every test" groupCells={16} groupHref={group => `#group=${group}`}
    results={[...many(30, "passed", a), ...many(3, "failed", a), ...many(2, "skipped", a),
      ...many(5, "passed", b), ...many(20, "failed", b), ...many(4, "errored", b)]} />)
  // 35 results, 16 drawn: every problem, then passes; the rest are counted.
  expect(cellsOf(a)).toHaveLength(16)
  expect(cellsOf(a).slice(0, 5)).toEqual([`${a}:failed0`, `${a}:failed1`, `${a}:failed2`, `${a}:skipped0`, `${a}:skipped1`])
  expect(screen.getByRole("link", { name: "… 19 more" })).toHaveAttribute("href", `#group=${a}`)
  // 24 problems alone exceed the budget: errors lead, no pass is drawn, and the count names the failures.
  expect(cellsOf(b).slice(0, 4)).toEqual([0, 1, 2, 3].map(i => `${b}:errored${i}`))
  expect(cellsOf(b).some(id => id!.includes(":passed"))).toBe(false)
  expect(screen.getByRole("link", { name: "… 8 more failures, 5 more" })).toHaveAttribute("href", `#group=${b}`)
})

it("tones each box by its worst result and orders boxes worst first, then by name", async () => {
  const user = userEvent.setup()
  const onGroup = vi.fn()
  render(<TestGrid layout="overview" label="Every test" onGroup={onGroup} results={[
    ...many(2, "passed", "src/z-pass.test.ts"), ...many(1, "passed", "src/a-pass.test.ts"),
    ...many(1, "skipped", "src/skip.test.ts"), ...many(1, "passed", "src/skip.test.ts"),
    ...many(1, "failed", "src/fail.test.ts"), ...many(1, "skipped", "src/fail.test.ts"),
    ...many(1, "errored", "src/error.test.ts"), ...many(3, "failed", "src/error.test.ts"),
  ]} />)
  const boxes = screen.getAllByRole("group")
  expect(boxes.map(node => node.getAttribute("aria-label")))
    .toEqual(["src/error.test.ts", "src/fail.test.ts", "src/skip.test.ts", "src/a-pass.test.ts", "src/z-pass.test.ts"])
  expect(boxes.map(node => [css.boxErrored, css.boxFailed, css.boxQuiet, css.boxPassed].findIndex(tone => node.classList.contains(tone))))
    .toEqual([0, 1, 2, 3, 3])
  // The header repeats the tone without colour: the worst outcome's glyph and the count of problems.
  expect(boxes[0]!.firstElementChild).toHaveTextContent("!error.test.ts4")
  expect(boxes[1]!.firstElementChild).toHaveTextContent("✕fail.test.ts2")
  expect(boxes[4]!.firstElementChild).toHaveTextContent(/^z-pass\.test\.ts$/)
  await user.click(screen.getByRole("button", { name: "fail.test.ts" }))
  expect(onGroup).toHaveBeenCalledExactlyOnceWith("src/fail.test.ts")
})

it("caps the boxes of a large run and counts the rest", async () => {
  const user = userEvent.setup()
  const run = Array.from({ length: 5000 }, (_, i): TestResult => ({
    id: `t${i}`, label: `case ${i}`, group: `src/g${String(Math.floor(i / 100)).padStart(2, "0")}.test.ts`,
    outcome: i % 125 === 0 ? "failed" : "passed",
  }))
  const { rerender } = render(<TestGrid layout="overview" label="Every test" results={run} />)
  expect(screen.getAllByRole("group")).toHaveLength(12)
  expect(cellsOf("src/g00.test.ts")).toHaveLength(48)
  expect(within(screen.getByRole("group", { name: "src/g00.test.ts" })).getByText("… 52 more")).toBeVisible()
  await user.click(screen.getByRole("button", { name: "… 38 more groups" }))
  expect(screen.getAllByRole("group")).toHaveLength(50)
  rerender(<TestGrid layout="overview" label="Every test" results={run} maxGroups={0} />)
  expect(screen.getAllByRole("group")).toHaveLength(50)
  expect(screen.queryByRole("button", { name: /groups/ })).toBeNull()
})

it("opens a hover card for a cell, a box header and the count of the rest, on hover and on keyboard focus", () => {
  const group = "src/a.test.ts"
  render(<>
    <HintLayer />
    <TestGrid layout="overview" label="Every test" groupCells={16} groupHref={name => `#group=${name}`} results={[
      { id: "slow", label: "resolves", outcome: "failed", detail: "1.2 s", group },
      ...many(1, "errored", group), ...many(2, "skipped", group), ...many(30, "passed", group),
    ]} />
  </>)
  const card = screen.getByRole("tooltip", { hidden: true })
  const opens = (target: HTMLElement, text: string) => {
    fireEvent.pointerOver(target, { pointerType: "mouse" })
    expect(card).toBeVisible()
    expect(card.textContent).toBe(text)
    fireEvent.pointerOver(document.body, { pointerType: "mouse" })
    expect(card).not.toBeVisible()
    act(() => target.focus())
    expect(card).toBeVisible()
    expect(card.textContent).toBe(text)
    expect(target).toHaveAttribute("aria-describedby", card.id)
    act(() => target.blur())
    expect(card).not.toBeVisible()
  }
  opens(screen.getByRole("button", { name: /resolves/ }), "src/a.test.ts · resolves · 1.2 s · Failed")
  opens(screen.getByRole("link", { name: "a.test.ts" }), "src/a.test.ts\nError 1 · Failed 1 · Skipped 2 · Passed 30")
  // 34 results, 16 drawn: the 18 counted are all passes.
  opens(screen.getByRole("link", { name: "… 18 more" }), "Passed 18")
})
