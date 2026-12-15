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
