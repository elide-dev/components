import { useState } from "react";
import { FlaskConical } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { SourceInspector, type SourceInspection } from "../components/source-inspector";
import { TestGrid, type TestGridProps, type TestResult } from "../components/test-grid";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const cases: TestResult[] = [
  { id: "relative", label: "resolves relative imports", outcome: "passed", detail: "14 ms" },
  { id: "local", label: "prefers local modules", outcome: "failed", detail: "28 ms" },
  { id: "comments", label: "ignores comments", outcome: "passed", detail: "6 ms" },
  { id: "cached", label: "reuses cached results", outcome: "passed", detail: "9 ms" },
];

function TestRun(props: TestGridProps & { prefix?: string }) {
  const [inspection, setInspection] = useState<SourceInspection | null>(null);
  return (
    <Report icon={FlaskConical} title="Test results" subtitle="Compiler · resolve.test.ts">
      <SourceInspector inspection={inspection} backLabel="Back to results" id={props.prefix ?? "compiler"}
        onSelect={activeId => setInspection(current => current && { ...current, activeId })}
        onBack={() => setInspection(null)}>
        <TestGrid {...props} onSelect={id => {
          if (id === "local") setInspection({
            path: "resolve.test.ts", lang: "ts", startLine: 30, revision: "fixture-v1",
            code: 'const path = resolve("./math");\nexpect(path).toBe("./math.ts");',
            origin: <>
              <strong>Failed · prefers local modules</strong>
              <pre className="mt-2 text-xs whitespace-pre-wrap">{'Expected "./math.ts"\nReceived "./math.js"'}</pre>
            </>,
            marks: [{ id: "assertion", start: 31, end: 31, label: "Unexpected extension", severity: "error" }],
            activeId: "assertion",
          });
        }} />
      </SourceInspector>
    </Report>
  );
}

const meta = {
  title: "Software Engineering/Testing/Test run",
  component: TestGrid,
  args: { label: "Compiler results", results: cases },
} satisfies Meta<typeof TestGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MixedResults: Story = {
  render: args => <TestRun {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failed 1" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    const cell = within(canvas.getByRole("toolbar")).getByRole("button");
    cell.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText(/Expected/)).toBeVisible();
    await expect(canvasElement.querySelector("#compiler-L31")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Back to results" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(cell).toHaveFocus();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "All 4" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    releaseFocus();
  },
};

export const AllOutcomes: Story = {
  args: { results: [
    ...cases,
    { id: "network", label: "fetches remote metadata", outcome: "errored" },
    { id: "offline", label: "retries offline", outcome: "skipped" },
    { id: "timeout", label: "times out", outcome: "unreported" },
  ] },
};

export const DenseRun: Story = {
  args: {
    label: "Synthetic suite",
    results: Array.from({ length: 10000 }, (_, i) => ({
      id: String(i), label: `Case ${i + 1}`, outcome: i === 9876 ? "failed" : "passed",
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failed 1" }));
    await expect(canvas.getByText("Case 9877")).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "All 10,000" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(64);
    releaseFocus();
  },
};

export const IndependentReports: Story = {
  render: args => (
    <div className="grid gap-4 lg:grid-cols-2">
      <TestRun {...args} prefix="first" />
      <TestRun {...args} prefix="second" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const row = canvas.getAllByText("prefers local modules")[0].closest("button")!;
    await userEvent.click(row);
    await expect(canvasElement.querySelector("#first-L31")).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    await userEvent.click(canvas.getByRole("button", { name: "Back to results" }));
    await expect(row).toHaveFocus();
    releaseFocus();
  },
};
