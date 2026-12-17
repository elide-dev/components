import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { history } from "../stories/fixtures/engineering";
import { TestHistoryMatrix } from "./test-history-matrix";

/** The innermost element whose text, spaces normalized, is `text`: a value and its unit span together. */
const composed = (text: string) => (_: string, element: Element | null) => !!element
  && element.textContent?.replace(/\s+/g, " ") === text
  && ![...element.children].some(child => child.textContent?.replace(/\s+/g, " ") === text);


it("retains mode, run and baseline through timing, retries and return", async () => {
  const user = userEvent.setup();
  render(<TestHistoryMatrix {...roundTrip("TestHistoryMatrix", history)} />);
  expect(screen.getByText("Flake rate 50% (1/2)")).toBeVisible();
  expect(screen.getByText("Flake rate 0% (0/2)")).toBeVisible();
  expect(screen.getByRole("button", { name: /strict.*#812.*Absent/ })).toBeDisabled();
  const baseline = screen.getByRole("combobox");
  await user.selectOptions(baseline, "812");
  const cell = screen.getByRole("button", { name: /strict.*#811/ });
  await user.click(cell);
  await user.click(screen.getByText("Duration"));
  expect(cell).toHaveTextContent("46 ms");
  expect(screen.getByText(composed("0 ms"))).toBeVisible();
  const inspect = screen.getByText("Inspect attempts");
  await user.click(inspect);
  expect(screen.getByRole("link", { name: "Original log" })).toHaveAttribute("href", "#strict-811-1");
  await user.click(screen.getByRole("button", { name: "Retry Passed" }));
  expect(screen.getByRole("link", { name: "Retry log" })).toHaveAttribute("href", "#strict-811-2");
  expect(screen.getByRole("button", { name: "First run Failed" })).toBeVisible();
  await user.click(screen.getByText("Back to history"));
  expect(inspect).toHaveFocus();
  expect(baseline).toHaveValue("812");
  expect(cell).toHaveAttribute("aria-pressed", "true");
});

it("bounds both dimensions independently for large sparse suites", async () => {
  const user = userEvent.setup();
  const cases = Array.from({ length: 10000 }, (_, i) => ({ id: String(i), label: "Case " + i, observations: [] }));
  const runs = Array.from({ length: 50 }, (_, i) => ({ id: String(i), label: "#" + i }));
  render(<TestHistoryMatrix {...history} cases={cases} runs={runs} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(8);
  expect(within(screen.getByRole("list")).getAllByRole("button")).toHaveLength(32);
  for (const name of ["Cases", "Runs"]) {
    await user.click(within(screen.getByRole("group", { name })).getByText("Next"));
  }
  expect(screen.getByRole("button", { name: /Case 8.*#4/ })).toBeDisabled();
});
