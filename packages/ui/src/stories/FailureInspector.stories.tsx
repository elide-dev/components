import type { Meta, StoryObj } from "@storybook/react-vite";
import { ArrowUpRight, GitCommitHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { FailureInspector, type TestObservation } from "../components/failure-inspector";
import { TestGrid, type TestResult } from "../components/test-grid";
import { releaseFocus } from "./fixtures/focus";
import { build, digest, labels, observe, report, results, suite } from "./fixtures/test262";

function Test262({ rows, withRetry }: { rows: TestResult[]; withRetry?: boolean }) {
  const [open, setOpen] = useState<TestObservation | null>(null);
  const grouped = useMemo(() => {
    // Stable grouping for the four failures. The other 103k observations keep report order.
    const failures = rows.filter(row => row.outcome === "failed");
    return [...failures.sort((a, b) => (a.group ?? "").localeCompare(b.group ?? "")),
      ...rows.filter(row => row.outcome !== "failed")];
  }, [rows]);
  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card text-sm shadow-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-4 sm:px-6">
        <h1 className="font-display text-xl font-semibold tracking-tight">Test262</h1>
        <span className="font-mono text-xs">{build}</span>
        <a href={report} className="ms-auto inline-flex items-center gap-1 text-xs font-medium hover:underline">
          Run report <ArrowUpRight aria-hidden size={14} />
        </a>
        <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Linux x64</span>
          <span className="inline-flex items-center gap-1"><GitCommitHorizontal aria-hidden size={15} />Suite {suite.slice(0, 8)}</span>
          <span>Image {digest.slice(0, 12)}</span>
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {withRetry && <p className="mb-3 text-xs text-muted-foreground">Illustrative retry added to the recorded result</p>}
        <FailureInspector observation={open} onBack={() => setOpen(null)} labels={labels}>
          <TestGrid label="Test262 results" results={grouped} initialFilter="failed" onSelect={id => {
            const observation = observe(grouped.find(row => row.id === id)!);
            if (withRetry && observation.result.outcome === "failed") {
              observation.retries = [{ id: "demo", label: "Sample retry", outcome: "passed", log: "Assertion passed on retry." }];
            }
            setOpen(observation);
          }} />
        </FailureInspector>
      </div>
    </div>
  );
}

const meta = {
  title: "Software Engineering/Testing/Failure inspector",
  component: FailureInspector,
  args: { observation: null, labels, onBack: () => {} },
  loaders: [async () => ({ rows: await results() })],
  render: (_, { loaded }) => <Test262 rows={loaded["rows"]} />,
} satisfies Meta<typeof FailureInspector>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FullRun: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of ["All 103,361", "Passed 96,235", "Failed 4", "Error 90", "Skipped 7,032"]) {
      await expect(canvas.getByRole("button", { name })).toBeVisible();
    }
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    const strict = canvas.getByRole("button", { name: "Failed default-property-not-set-own.js strict mode" });
    strict.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("link", { name: "Line 31" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: labels.back }));
    await expect(strict).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Failed default-property-not-set-own.js default" })).toBeVisible();
    releaseFocus();
  },
};

export const Retry: Story = {
  render: (_, { loaded }) => <Test262 rows={loaded["rows"]} withRetry />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failed default-property-not-set-own.js strict mode" }));
    await userEvent.click(canvas.getByRole("button", { name: /Sample retry/ }));
    await expect(canvas.getByText("Assertion passed on retry.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Original Failed" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Original Failed" }));
    releaseFocus();
  },
};
