import { failureInspectorClasses as css } from "../lib/styles/failure-inspector";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { FailureInspector, type TestObservation } from "./failure-inspector";
import { TestGrid } from "./test-grid";

const labels = { attempts: "Attempts", back: "Back", expected: "Expected", actual: "Actual" };
const observation: TestObservation = {
  runId: "a", runLabel: "Run A", result: { id: "strict", label: "Case · strict", outcome: "failed" },
  original: { id: "o", label: "First", expected: "false", actual: "true", log: "Error log" },
  retries: [{ id: "r", label: "Retry", outcome: "passed", log: "OK" }],
  source: { path: "assert.js", revision: "012", startLine: 31, code: "assert(ok);",
    marks: [{ id: "a", label: "Assertion", start: 31, end: 31 }], activeId: "a" },
};

it("keeps the original observation while changing attempts and resets on a new run", async () => {
  const user = userEvent.setup();
  const props = { labels, onBack: vi.fn() };
  const { rerender } = render(<FailureInspector {...props} observation={observation} />);
  expect(screen.getByText("false")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Retry Passed" }));
  expect(screen.getByText("OK")).toBeVisible();
  expect(screen.getByRole("button", { name: "First Failed" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Line 31" })).toBeVisible();
  rerender(<FailureInspector {...props} observation={{ ...observation, runId: "b", runLabel: "Run B" }} />);
  expect(screen.getByText("Run B")).toBeVisible();
  expect(screen.getByText("Error log")).toBeVisible();
});

it("retains the mode, focus and outcome filter across an inspector visit", async () => {
  function Host() {
    const [open, setOpen] = useState<TestObservation | null>(null);
    return (
      <FailureInspector labels={labels} observation={open} onBack={() => setOpen(null)}>
        <TestGrid results={[
          { id: "p", outcome: "passed", label: "Other" },
          { ...observation.result, group: "Assertion failed" },
          { ...observation.result, id: "default", label: "Case · default", group: "Assertion failed" },
        ]} label="Test" initialFilter="failed" onSelect={id => { if (id === "strict") setOpen(observation); }} />
      </FailureInspector>
    );
  }
  const user = userEvent.setup();
  render(<Host />);
  expect(screen.getAllByText("Assertion failed")).toHaveLength(1);
  const strict = screen.getByText("Case · strict").closest("button")!;
  await user.click(strict);
  expect(screen.getByText("Case · strict", { selector: `.${css.bdi}` })).toBeVisible();
  await user.click(screen.getByText("Back"));
  expect(strict).toHaveFocus();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});
