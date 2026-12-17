import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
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

it("boxes each group's problems worst first, counts its passes and moves along the cells with the arrow keys", async () => {
  const user = userEvent.setup()
  const onSelect = vi.fn()
  const results = [
    { id: "a1", label: "one", outcome: "passed", group: "src/a.test.ts" },
    { id: "a2", label: "two", outcome: "failed", group: "src/a.test.ts" },
    { id: "b1", label: "three", outcome: "skipped", group: "src/b.test.ts" },
    { id: "c1", label: "four", outcome: "errored", group: "src/c.test.ts" },
    { id: "d1", label: "five", outcome: "passed", group: "src/d.test.ts" },
    { id: "e1", label: "six", outcome: "passed", group: "src/e.test.ts" },
  ] as const
  render(<TestGrid layout="overview" label="Every test" results={results} onSelect={onSelect}
    groupHref={group => `#group=${group}`} />)
  const toolbar = screen.getByRole("toolbar", { name: "Every test" })
  expect(within(toolbar).getAllByRole("group").map(node => node.getAttribute("aria-label")))
    .toEqual(["src/c.test.ts", "src/a.test.ts", "src/b.test.ts"])
  // Only problems are cells; a group's passes are a count linking to the whole group.
  expect(within(toolbar).getAllByRole("button").map(node => node.getAttribute("aria-label")))
    .toEqual(["src/c.test.ts · four · Error", "src/a.test.ts · two · Failed", "src/b.test.ts · three · Skipped"])
  expect(screen.getByRole("link", { name: "… 1 more" })).toHaveAttribute("href", "#group=src/a.test.ts")
  const passing = screen.getByRole("button", { name: /2 groups, all passed/ })
  expect(passing).toHaveAttribute("aria-expanded", "false")
  await user.click(passing)
  expect(screen.getByRole("group", { name: "src/d.test.ts" })).toHaveTextContent("d.test.ts1 passed")
  const first = within(toolbar).getAllByRole("button")[0]!
  first.focus()
  await user.keyboard("{ArrowRight}{Enter}")
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("a2")
  expect(screen.getByRole("button", { name: /two/ })).toHaveAttribute("aria-pressed", "true")
})

it("caps a large run: cells per group, groups before a disclosure", async () => {
  const user = userEvent.setup()
  const run = (count: number, failing: (i: number) => boolean) => Array.from({ length: count }, (_, i) => ({
    id: `t${i}`, label: `case ${i}`, group: `src/g${Math.floor(i / 100)}.test.ts`,
    outcome: failing(i) ? "failed" as const : "passed" as const,
  }))
  const { rerender } = render(<TestGrid layout="overview" label="Every test" results={run(5000, i => i % 125 === 0)} />)
  expect(within(screen.getByRole("toolbar")).getAllByRole("button")).toHaveLength(8)
  await user.click(screen.getByRole("button", { name: "Show all groups (40)" }))
  expect(within(screen.getByRole("toolbar")).getAllByRole("button")).toHaveLength(40)
  rerender(<TestGrid layout="overview" label="Every test" results={run(300, () => true)} />)
  // Three groups of 100 failures each show 40 cells and count the rest.
  expect(within(screen.getByRole("toolbar")).getAllByRole("button")).toHaveLength(120)
  expect(screen.getAllByText("… 60 more problems, 0 passed")).toHaveLength(3)
})
