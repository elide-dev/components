import { within, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { incomplete, workflow } from "../stories/fixtures/operations";
import { WorkflowDiagram } from "./workflow-diagram";

it("expands only confirmed blockers and keeps the selected branch and coordinates stable", async () => {
  const user = userEvent.setup();
  const { container, rerender } = render(<WorkflowDiagram {...roundTrip("WorkflowDiagram", workflow)} />);
  const diagram = container.querySelector("div[dir=ltr]")!;
  const positions = () => Array.from(diagram.querySelectorAll("button"), button => button.style.cssText);
  const before = positions();
  expect(before).toHaveLength(5);
  const list = within(screen.getByRole("list", { name: "Run steps" }));
  const healthy = list.getByRole("button", { name: /Shard A/ });
  expect(healthy).toHaveAttribute("aria-expanded", "false");
  healthy.focus();
  await user.keyboard("{Enter}");
  expect(screen.queryByText("Same assertion failed on retry")).toBeNull();
  await user.click(screen.getByText("Blocking path"));
  expect(healthy).toHaveAttribute("aria-expanded", "true");
  expect(healthy).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("Same assertion failed on retry")).toBeVisible();
  expect(screen.getByText("Blocked by · Shard B")).toBeVisible();
  expect(screen.getByText("Blocked by · Join")).toBeVisible();
  expect(screen.getByRole("link", { name: "Retry result" })).toHaveAttribute("href", "./examples/build-813.html#b-2");
  expect(positions()).toEqual(before);
  rerender(<WorkflowDiagram {...incomplete} />);
  expect(positions().slice(0, 5)).toEqual(before);
  expect(healthy).toHaveAttribute("aria-pressed", "true");
  await user.click(within(diagram as HTMLElement).getByRole("button", { name: /Shard C/ }));
  expect(list.getByRole("button", { name: /Shard C/ })).toHaveAttribute("aria-pressed", "true");
  expect(list.getByRole("button", { name: /Shard C/ })).toHaveTextContent("No telemetry");
  expect(list.getByRole("button", { name: /Shard C/ })).not.toHaveAttribute("aria-expanded");
});

it("reconciles event counts, preserves orphan events and exposes only recorded flow rates", async () => {
  const user = userEvent.setup();
  const events = [...incomplete.events, { id: "8", edgeId: "lost", text: "Unattributed event" }];
  const { container } = render(<WorkflowDiagram {...incomplete} events={events} />);
  expect(screen.getByText("Events · 8")).toBeVisible();
  expect(screen.getByText(/lost · Unattributed event/)).toBeVisible();
  expect(screen.getAllByText(/MiB\/s/)).toHaveLength(1);
  expect(screen.getByText(/Flow \(0\)/)).not.toHaveTextContent("MiB/s");
  const summaries = container.querySelectorAll("summary");
  let count = 0;
  for (const summary of summaries) {
    await user.click(summary);
    const rows = summary.parentElement!.querySelectorAll("p");
    expect(summary).toHaveTextContent("(" + rows.length + ")");
    count += rows.length;
  }
  expect(count).toBe(workflow.events.length);
  expect(screen.getByText("Retry failed")).toBeVisible();
});

it("never turns a dependency into a blocker, even with missing nodes and vertical edges", () => {
  const { rerender, container } = render(<WorkflowDiagram {...workflow} nodes={[]} />);
  expect(screen.getByText("No steps")).toBeVisible();
  const nodes = [workflow.nodes[0]!, { ...workflow.nodes[1]!, column: 0 }];
  rerender(<WorkflowDiagram {...workflow} nodes={nodes} />);
  expect(screen.getByText("Blocking path")).toBeDisabled();
  expect(container.querySelectorAll("path[marker-end]")).toHaveLength(1);
  expect(screen.getByText("b → join")).toBeVisible();
  rerender(<WorkflowDiagram {...workflow} nodes={[workflow.nodes[4]!]} />);
  expect(screen.getByText("Blocked by · join")).toBeVisible();
});
