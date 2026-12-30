import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { dependencies } from "../stories/fixtures/investigation";
import { DependencyPathViewer } from "./dependency-path-viewer";

it("reveals both paths to the root without following a cycle or inferring a decision", async () => {
  const user = userEvent.setup();
  render(<DependencyPathViewer {...roundTrip("DependencyPathViewer", dependencies)} />);
  expect(screen.getAllByText("Direct")).toHaveLength(2);
  expect(screen.getByText("Transitive")).toBeVisible();
  expect(screen.queryByText("Reason unknown")).toBeNull();
  await user.click(screen.getByRole("button", { name: /Dependents \+/ }));
  expect(screen.getByText("Cycle")).toBeVisible();
  expect(screen.getAllByText("console")).toHaveLength(3);
  expect(screen.getAllByRole("link", { name: "Lock entry" })[0]).toHaveAttribute("href", "./examples/review.html#gson-lock");
});

it("shows the selected version alone for a graph without requests or reasons", () => {
  const props = { ...dependencies, edges: [{ id: "codec-gson", from: "codec", to: "gson" }] };
  render(<DependencyPathViewer {...roundTrip("DependencyPathViewer", props)} />);
  expect(screen.getByText(/^Selected/)).toHaveTextContent(/^Selected 2\.13\.1$/);
  expect(screen.queryByText("Reason unknown")).toBeNull();
});

it("restores the selected PURL, query and focus after inspecting a parent", async () => {
  const user = userEvent.setup();
  render(<DependencyPathViewer {...dependencies} />);
  await user.type(screen.getByRole("searchbox"), "pkg:maven");
  await user.click(screen.getByRole("button", { name: "report-codec" }));
  expect(screen.queryByText(/pkg:maven/)).toBeNull();
  await user.click(screen.getByText("Back"));
  expect(screen.getByRole("button", { name: "report-codec" })).toHaveFocus();
  expect(screen.getByRole("searchbox")).toHaveValue("pkg:maven");
  expect(screen.getByText(/pkg:maven/)).toBeVisible();
  expect(screen.getAllByRole("link", { name: "Manifest" }).map(link => link.getAttribute("href"))).toContain("./examples/review.html#codec-L8");
});

it("opens a search result only once and returns to its row from a root", async () => {
  const user = userEvent.setup();
  render(<DependencyPathViewer {...dependencies} />);
  await user.type(screen.getByRole("searchbox"), "console");
  const root = screen.getByRole("button", { name: /console.*Root.*2\.0/ });
  await user.click(root);
  expect(root).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText("Reason unknown")).toBeNull();
  await user.click(root);
  await user.click(screen.getByRole("button", { name: "Back" }));
  expect(root).toHaveFocus();
  expect(screen.queryByText("Back")).toBeNull();
  expect(screen.getByText(/pkg:maven/)).toBeVisible();
});

it("keeps unresolved nodes identifiable when a partial graph has no route to a root", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<DependencyPathViewer {...dependencies} initialId={undefined} edges={[]} />);
  expect(screen.getByRole("button", { name: /gson.*2\.13\.1/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("No results")).toBeVisible();
  rerender(<DependencyPathViewer {...dependencies} initialId="pending" edges={[
    { id: "unresolved", from: "absent", to: "pending", requested: "1.x" },
  ]} />);
  expect(screen.getByText("pending · Reason unknown")).toBeVisible();
  expect(screen.getByRole("button", { name: "absent" })).toBeDisabled();
  expect(screen.getByText("→ pending")).toBeVisible();
  expect(screen.getByText("1.x").parentElement).toHaveTextContent("Selected Reason unknown");
  await user.type(screen.getByRole("searchbox"), "unlisted");
  expect(screen.getByText("No results")).toBeVisible();
  expect(screen.getByRole("button", { name: "absent" })).toBeDisabled();
});
