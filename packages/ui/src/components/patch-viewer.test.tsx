import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { matching, patch, proposal } from "../stories/fixtures/investigation";
import { PatchViewer } from "./patch-viewer";

it("retains the renamed base anchor and range across layouts and keyboard navigation", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<PatchViewer {...roundTrip("PatchViewer", { ...patch, onSelect }, { onSelect })} />);
  expect(screen.getByText("Unverified")).toBeVisible();
  expect(screen.getByRole("link")).toHaveTextContent("head-82 / runtime/namespace.ts#L18–L19");
  await user.click(screen.getByText("Previous"));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({ repository: "elide-dev/elide", path: "runtime/exports.ts",
    revision: "base-81", start: 18, end: 18 });
  await user.click(screen.getByText("Split"));
  await user.click(screen.getByText("Context"));
  expect(screen.getAllByText(/return ns;/)).toHaveLength(2);
  expect(screen.getByRole("link")).toHaveAttribute("href", "./examples/review.html#base-81-L18");
  screen.getByRole("button", { name: /Base L18/ }).focus();
  await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(screen.getByRole("link")).toHaveAttribute("href", "./examples/review.html#base-81-L41");
  expect(onSelect).toHaveBeenCalledTimes(2);
});

it("never retargets an old head range or rerun to the same line in a later revision", () => {
  const { rerender } = render(<PatchViewer {...patch} observation={matching} />);
  expect(screen.getByText("Verified")).toBeVisible();
  rerender(<PatchViewer {...patch} observation={matching} proposal={{ ...proposal, candidate: { ...proposal.candidate, revision: "new" } }} />);
  expect(screen.getByRole("status")).toHaveTextContent("Range unavailable");
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText("Unverified")).toBeVisible();
});

it("steps forward to a deletion and stops at the last change", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<PatchViewer {...patch} onSelect={onSelect} />);
  const next = screen.getByRole("button", { name: "Next" });
  await user.click(next!);
  expect(screen.getByRole("button", { name: /Base L41/ })).toHaveFocus();
  expect(screen.getByRole("link")).toHaveAttribute("href", "./examples/review.html#base-81-L41");
  expect(next).toBeDisabled();
  await user.click(next!);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith({
    repository: proposal.candidate.repository, revision: proposal.base, path: "runtime/loader.ts", start: 41, end: 41,
  });
});

it("shows context once in unified mode and moves focus up without selecting", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const file = patch.files[0]!;
  const hunk = file.hunks[0]!;
  const rows = [...hunk.rows, { context: true, base: { start: 20, end: 20, text: "base-only context" } }];
  render(<PatchViewer {...patch} files={[{ ...file, hunks: [{ ...hunk, rows }] }]} onSelect={onSelect} />);
  await user.click(screen.getByText("Context"));
  expect(screen.getByText(/return ns;/)).toHaveTextContent("L20");
  expect(screen.getByText(/base-only context/)).toBeVisible();
  const head = screen.getByRole("button", { name: /Head L18/ });
  head.focus();
  await user.keyboard("{ArrowUp}{ArrowUp}");
  expect(screen.getByRole("button", { name: /Base L18/ })).toHaveFocus();
  expect(head).toHaveAttribute("aria-pressed", "true");
  expect(onSelect).not.toHaveBeenCalled();
});
