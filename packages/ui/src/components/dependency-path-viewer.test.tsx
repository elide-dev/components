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
  expect(screen.getByText("Reason unknown")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /Dependents \+/ }));
  expect(screen.getByText("Cycle")).toBeVisible();
  expect(screen.getAllByText("console")).toHaveLength(3);
  expect(screen.getAllByRole("link", { name: "Lock entry" })[0]).toHaveAttribute("href", "./examples/review.html#gson-lock");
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
