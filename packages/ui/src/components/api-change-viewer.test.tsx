import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { apiChanges } from "../stories/fixtures/navigation";
import { declarationTokens } from "../lib/declaration";
import { declarationDiff, fitLine } from "../lib/declaration-diff";
import { ApiChangeViewer } from "./api-change-viewer";

it("keeps the filter and both versioned targets when the baseline changes", async () => {
  const user = userEvent.setup();
  render(<ApiChangeViewer {...roundTrip("ApiChangeViewer", apiChanges)} />);
  for (const name of ["Added", "Removed", "Deprecated", "Changed"]) expect(screen.getAllByText(name)).toHaveLength(2);
  const changed = screen.getByRole("button", { name: /^Changed/ });
  await user.click(changed);
  const row = screen.getByRole("button", { name: /find\(long\)/ });
  await user.click(row);
  expect(row).toHaveFocus();
  // An edit is one line: the old type struck, the new one inserted, and a link to the candidate's page.
  expect(row.closest("li")!.querySelector("del")).toHaveTextContent("int");
  expect(row.closest("li")!.querySelector("ins")).toHaveTextContent("long");
  await user.selectOptions(screen.getByRole("combobox", { name: /Baseline/ }), "v1.1");
  expect(changed).toHaveAttribute("aria-pressed", "true");
  expect(row).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("link", { name: "find(long)" })).toHaveAttribute("href", "./examples/runtime-kit.html#2.0-find(long)");
});

it("never pairs same-name overloads without a confirmed identity", async () => {
  const user = userEvent.setup();
  render(<ApiChangeViewer {...apiChanges} />);
  await user.selectOptions(screen.getByRole("combobox", { name: /Baseline/ }), "v1.1");
  // find(String) has no confirmed twin in 1.1, so its hunk is one added line and is not diffed against find(int).
  const hunk = screen.getByRole("button", { name: /find\(String\)/ }).closest("li")!;
  expect(hunk.querySelector("[data-side=added]")).not.toBeNull();
  expect(hunk.querySelector("del")).toBeNull();
  expect(within(hunk).queryByRole("link", { name: "find(int)" })).toBeNull();
});

it("defaults to the first and last available versions when the catalog arrives asynchronously", () => {
  const { rerender } = render(<ApiChangeViewer {...apiChanges} versions={[]} />);
  expect(screen.getByRole("status")).toHaveTextContent(apiChanges.labels.missing);
  rerender(<ApiChangeViewer {...apiChanges} />);
  expect(screen.getByRole("combobox", { name: /Baseline/ })).toHaveValue("v1");
  expect(screen.getByRole("combobox", { name: /Candidate/ })).toHaveValue("v2");
  expect(screen.getByRole("button", { name: /find\(long\)/ })).toBeVisible();
});

it("folds unchanged text before it gives up the name or a change", () => {
  const before = declarationTokens("@HotPath public @Nullable BuildPlan find(int id, String scope)");
  const after = declarationTokens("@HotPath public @Nullable BuildPlan find(long id, String scope)");
  const text = (budget: number) => fitLine(declarationDiff(before, after), budget).map(part => "folded" in part ? "[…]" : part.token.text).join("");
  expect(text(200)).toBe("@HotPath public @Nullable BuildPlan find(intlong id, String scope)");
  expect(text(40)).toBe("[…] find(intlong id, String scope)");
  expect(text(22)).toContain("find(intlong");
  expect(text(22)).not.toContain("scope");
});
