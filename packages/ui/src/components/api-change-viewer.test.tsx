import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { apiChanges, numeric } from "../stories/fixtures/navigation";
import { ApiChangeViewer } from "./api-change-viewer";

it("keeps the filter and both versioned targets when the baseline changes", async () => {
  const user = userEvent.setup();
  render(<ApiChangeViewer {...roundTrip("ApiChangeViewer", apiChanges)} />);
  for (const name of ["Added", "Removed", "Deprecated", "Changed"]) expect(screen.getAllByText(name)).toHaveLength(2);
  const changed = screen.getByRole("button", { name: "Changed" });
  await user.click(changed);
  const row = screen.getByRole("button", { name: /find\(long\)/ });
  await user.click(row);
  expect(row).toHaveFocus();
  expect(screen.getByRole("link", { name: "find(int)" })).toHaveAttribute("href", numeric.href);
  await user.selectOptions(screen.getByRole("combobox", { name: "Baseline" }), "v1.1");
  expect(changed).toHaveAttribute("aria-pressed", "true");
  expect(row).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("link", { name: "find(int)" })).toHaveAttribute("href", "./examples/runtime-kit.html#1.1-find(int)");
  expect(screen.getByRole("link", { name: "find(long)" })).toHaveAttribute("href", "./examples/runtime-kit.html#2.0-find(long)");
});

it("never pairs same-name overloads without a confirmed identity", async () => {
  const user = userEvent.setup();
  render(<ApiChangeViewer {...apiChanges} />);
  await user.click(screen.getByRole("button", { name: /find\(String\)/ }));
  await user.selectOptions(screen.getByRole("combobox", { name: "Baseline" }), "v1.1");
  expect(screen.getByText(apiChanges.labels.missing)).toBeVisible();
  expect(screen.queryByRole("link", { name: "find(int)" })).toBeNull();
});

it("defaults to the first and last available versions when the catalog arrives asynchronously", () => {
  const { rerender } = render(<ApiChangeViewer {...apiChanges} versions={[]} />);
  expect(screen.getByRole("status")).toHaveTextContent(apiChanges.labels.missing);
  rerender(<ApiChangeViewer {...apiChanges} />);
  expect(screen.getByRole("combobox", { name: "Baseline" })).toHaveValue("v1");
  expect(screen.getByRole("combobox", { name: "Candidate" })).toHaveValue("v2");
  expect(screen.getByRole("button", { name: /find\(long\)/ })).toBeVisible();
});
