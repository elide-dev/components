import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { timeline } from "../stories/fixtures/operations";
import { RunTimeline } from "./run-timeline";

it("counts parallel work and retries once, excluding queues and approvals", () => {
  render(<RunTimeline {...roundTrip("RunTimeline", timeline)} />);
  expect(screen.getByText("Elapsed").parentElement).toHaveTextContent(/Elapsed 1\.40\s+s/);
  expect(screen.getByText("Worker time").parentElement).toHaveTextContent(/Worker time 2\.18\s+s/);
  expect(screen.getByText("Shard B · checks passed")).toBeVisible();
  expect(screen.getByRole("button", { name: /Compile/ })).toHaveTextContent(/Approval 300 ms – 400 ms/);
  expect(screen.getByText("Blocked by · Shard B")).toBeVisible();
  expect(screen.getByText("Blocked by · Join")).toBeVisible();
  expect(screen.getByText(/namespace.js · expected/)).toBeVisible();
});

it("pins the selected retry, cursor and keyboard focus while reading its own evidence", async () => {
  const user = userEvent.setup();
  render(<RunTimeline {...timeline} />);
  const retry = screen.getByRole("button", { name: /Retry 1/ });
  await user.click(retry);
  const slider = screen.getByRole("slider");
  expect(slider).toHaveValue("800");
  fireEvent.change(slider, { target: { value: "1010" } });
  const trigger = screen.getByText("Open log");
  await user.click(trigger);
  expect(screen.getByText(/RETRY namespace/)).toBeVisible();
  expect(screen.getByRole("link")).toHaveAttribute("href", "./examples/build-813.html#b-2");
  await user.click(screen.getByText("Back to attempt"));
  expect(trigger).toHaveFocus();
  expect(retry).toHaveAttribute("aria-pressed", "true");
  expect(slider).toHaveValue("1010");
  await user.click(screen.getByRole("button", { name: /Runtime tests/ }));
  expect(screen.getByRole("link")).toHaveAttribute("href", "./examples/build-813.html#b-1");
  expect(screen.queryByText(/RETRY namespace/)).toBeNull();
});

it("keeps absent attempts and unresolved blockers visible without inventing evidence", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<RunTimeline {...timeline} steps={[]} durationMs={0} metric={undefined} />);
  expect(screen.getByText("No recorded steps")).toBeVisible();
  const step = { ...timeline.steps[0]!, blockedBy: "upstream", attempts: [{ ...timeline.steps[0]!.attempts[0]!, intervals: [] }] };
  rerender(<RunTimeline {...timeline} steps={[step]} durationMs={0} />);
  await user.click(screen.getByRole("button", { name: /Compile/ }));
  expect(screen.getByText("Blocked by · upstream")).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByRole("slider")).toHaveValue("0");
  rerender(<RunTimeline {...timeline} steps={timeline.steps.slice(1)} />);
  expect(screen.queryByText("Open log")).toBeNull();
});

it("draws a step that ran once as one row", () => {
  const intervals = [{ phase: "work" as const, startMs: 0, endMs: 10 }];
  render(<RunTimeline {...timeline} durationMs={10} steps={[
    { id: "jar", label: "package jar", status: "passed", attempts: [{ id: "jar-1", label: "package jar", status: "passed", intervals }] },
  ]} />);
  expect(screen.getAllByText("package jar")).toHaveLength(1);
  expect(screen.getByRole("button", { name: /package jar/ })).toBeVisible();
});

it("opens and focuses an addressed step, and reports a picked attempt with its step", async () => {
  const props = roundTrip("RunTimeline", timeline);
  const select = vi.fn();
  const view = render(<RunTimeline {...props} selectedId="b" onSelect={select} />);
  await act(() => new Promise(resolve => requestAnimationFrame(resolve)));
  expect(view.container.querySelector('[data-task="b"] button[aria-pressed="true"]')).toHaveFocus();
  view.rerender(<RunTimeline {...props} selectedId="gate" onSelect={select} />);
  await act(() => new Promise(resolve => requestAnimationFrame(resolve)));
  expect(view.container.querySelector('[data-task="gate"]')).toHaveFocus();
  const first = props.steps[0]!;
  await userEvent.setup().click(view.container.querySelector<HTMLElement>(`[data-task="${first.id}"] button[aria-pressed]`)!);
  expect(select).toHaveBeenLastCalledWith(first.attempts[0]!.id, first.id);
});

it("in compact density leaves out the totals and opens no attempt until one is chosen or failed", () => {
  render(<RunTimeline {...timeline} density="compact" />);
  expect(screen.queryByText("Elapsed")).toBeNull();
  expect(screen.queryByText("Worker time")).toBeNull();
});
