import { compilerCases as cases, modeCases } from "@elide-dev/code-core/fixtures/reports";
import { useReportSource } from "./software-engineering/use-report-source";
import { FlaskConical } from "../lib/icons";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { SourceInspector } from "../components/source-inspector";
import { TestGrid, type TestGridProps } from "../components/test-grid";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

function TestRun(props: TestGridProps & { prefix?: string }) {
  const sources = new Map(props.results.flatMap(({ id, label, detail, outcome }) => {
    if (outcome !== "failed" || !["local", "local:strict", "local:default"].includes(id)) return [];
    return [[id, {
      path: "resolve.test.ts", lang: "ts", startLine: 30, revision: "fixture-v1",
      code: 'const path = resolve("./math")\nexpect(path).toBe("./math.ts")',
      origin: <>
        <strong>Failed · {label}{id === "local" ? "" : ` · ${detail}`}</strong>
        <pre className="mt-2 text-xs whitespace-pre-wrap">{'Expected "./math.ts"\nReceived "./math.js"'}</pre>
      </>,
      marks: [{ id: "assertion", start: 31, end: 31, label: "Unexpected extension", severity: "error" }],
    }] as const];
  }));
  const { inspector, open } = useReportSource(props.prefix ?? "compiler-tests-v1", sources);
  return (
    <Report icon={FlaskConical} title="Test results" subtitle="Compiler · resolve.test.ts">
      <SourceInspector {...inspector} backLabel="Back to results" id={props.prefix ?? "compiler"}>
        <TestGrid {...props} onSelect={open} />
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

/** A run of `count` results over files of about `perFile`, with problems at the given indexes. */
function run(count: number, perFile: number, problems: (i: number) => TestGridProps["results"][number]["outcome"]) {
  return Array.from({ length: count }, (_, i) => ({
    id: `t${i}`, label: `case ${i + 1}`, outcome: problems(i),
    group: `src/suite/part-${String(Math.floor(i / perFile) + 1).padStart(2, "0")}.test.ts`,
  }));
}

export const Overview: Story = {
  args: {
    layout: "overview",
    label: "Every test",
    results: run(369, 27, i => i === 40 ? "errored" : i % 61 === 7 ? "failed" : i % 47 === 3 ? "skipped" : "passed"),
  },
  play: async ({ canvasElement }) => {
    const groups = within(canvasElement).getAllByRole("group");
    await expect(groups).toHaveLength(14);
    await expect(groups[0]).toHaveAccessibleName("src/suite/part-02.test.ts");
  },
};

/** A large run held to a card's height: passes are counted first, then the groups that do not fit form one tile. */
export const LargeOverview: Story = {
  args: {
    layout: "overview",
    label: "Every test",
    maxHeight: 260,
    results: run(5000, 100, i => i % 125 === 60 ? "failed" : "passed"),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const drawn = canvas.getAllByRole("group").length;
    await expect(drawn).toBeLessThan(50);
    // A narrow tile says the count alone; a wide one in words.
    const rest = 50 - drawn;
    await expect(canvas.getByText(text => text === `… ${rest} more groups` || text === `+${rest}`)).toBeVisible();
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
    const row = canvas.getAllByText("prefers local modules")[0]!.closest("button")!;
    await userEvent.click(row);
    await expect(canvasElement.querySelector("#first-L31")).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    await userEvent.click(canvas.getByRole("button", { name: "Back to results" }));
    await expect(row).toHaveFocus();
    releaseFocus();
  },
};

export const DistinctModes: Story = {
  render: args => <TestRun {...args} />,
  args: { results: modeCases },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failed 2" }));
    const toolbar = within(canvas.getByRole("toolbar"));
    const strict = toolbar.getByRole("button", { name: /strict/ });
    const normal = toolbar.getByRole("button", { name: /default/ });
    await userEvent.click(normal);
    await expect(canvas.getByText("Failed · prefers local modules · default")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Back to results" }));
    await expect(normal).toHaveFocus();
    await expect(normal).toHaveAttribute("aria-pressed", "true");
    await expect(strict).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(canvas.getByRole("button", { name: "Passed 1" }));
    await userEvent.click(canvas.getByRole("button", { name: /Reveal selection.*default/ }));
    await expect(within(canvas.getByRole("toolbar")).getByRole("button", { name: /default/ }))
      .toHaveAttribute("aria-pressed", "true");
    releaseFocus();
  },
};
